import { getDb, schema, eq, and, desc, inArray } from '@gtmos/db'
import { nbaAgent, researchAgent, strategyAgent } from '@gtmos/agents'
import { JOBS } from '@gtmos/shared'
import { logActivity } from './activity'
import { advanceAccount, discoverContacts, transitionAccount } from './accounts'
import { runAndLog } from './agent-runner'
import { getApollo } from './clients'
import { buildAccountContext, touchesForAccount } from './context'
import { enqueue } from './jobs'
import { getSettings, getWorkspace } from './workspace'
import { enrollAccount } from './outreach'

export async function researchAccount(accountId: string, targetPersona?: string) {
  const ctx = await buildAccountContext(accountId)
  const { accountRow: _a, contactsRows: _c, ...input } = ctx
  const persona = targetPersona ?? ctx.contactsRows.find((c) => c.isPrimary)?.persona ?? ctx.icp.personas[0]?.title
  const hypothesis = await runAndLog(researchAgent, { ...input, targetPersona: persona ?? undefined }, { accountId, trigger: 'research' })
  await getDb().update(schema.accounts).set({ salesHypothesis: hypothesis, whyNow: hypothesis.why_now }).where(eq(schema.accounts.id, accountId))
  await logActivity({ accountId, type: 'research_completed', title: `Research: ${hypothesis.best_angle}`, description: hypothesis.problem_hypothesis, metadata: { confidence: hypothesis.confidence } })
  await advanceAccount(accountId, 'researched')
  return hypothesis
}

export async function strategizeAccount(accountId: string) {
  const db = getDb()
  const { id: workspaceId } = await getWorkspace()
  let ctx = await buildAccountContext(accountId)
  if (!ctx.accountRow.salesHypothesis) {
    await researchAccount(accountId)
    ctx = await buildAccountContext(accountId)
  }
  const campaigns = await db.query.campaigns.findMany({ where: and(eq(schema.campaigns.workspaceId, workspaceId), inArray(schema.campaigns.status, ['active', 'draft'])) })
  const { accountRow, contactsRows: _c, ...input } = ctx
  const strategy = await runAndLog(
    strategyAgent,
    { ...input, hypothesis: accountRow.salesHypothesis!, campaigns: campaigns.map((c) => ({ id: c.id, name: c.name, persona: c.hypothesis.persona, angle: c.hypothesis.angle, trigger: c.hypothesis.trigger, cta: c.hypothesis.cta })) },
    { accountId, trigger: 'strategy' },
  )
  await db.update(schema.accounts).set({ strategy, tier: strategy.tier }).where(eq(schema.accounts.id, accountId))
  if (strategy.primary_contact_id) {
    await db.update(schema.contacts).set({ isPrimary: false }).where(eq(schema.contacts.accountId, accountId))
    await db.update(schema.contacts).set({ isPrimary: true }).where(eq(schema.contacts.id, strategy.primary_contact_id))
  }
  await logActivity({ accountId, type: 'strategy_completed', title: `Strategy: ${strategy.primary_persona} via ${strategy.channel_order.join(' → ')} · Tier ${strategy.tier}`, description: strategy.angle })
  await advanceAccount(accountId, 'ready')
  return strategy
}

export async function computeNba(accountId: string) {
  const db = getDb()
  const ctx = await buildAccountContext(accountId)
  const settings = await getSettings()
  const [tasks, replies, enrollments, touches] = await Promise.all([
    db.query.tasks.findMany({ where: and(eq(schema.tasks.accountId, accountId), eq(schema.tasks.status, 'open')) }),
    db.query.replies.findMany({ where: eq(schema.replies.accountId, accountId), orderBy: desc(schema.replies.receivedAt), limit: 5 }),
    db.query.enrollments.findMany({ where: eq(schema.enrollments.accountId, accountId), with: { campaign: true, contact: true } }),
    touchesForAccount(accountId),
  ])
  const { accountRow, contactsRows: _c, ...input } = ctx
  const nba = await runAndLog(
    nbaAgent,
    {
      ...input,
      state: accountRow.state,
      hypothesis: accountRow.salesHypothesis ?? null,
      strategy: accountRow.strategy ?? null,
      openTasks: tasks.map((t) => ({ type: t.type, title: t.title, dueAt: t.dueAt?.toISOString() ?? null })),
      recentReplies: replies.map((r) => ({ classification: r.classification, summary: r.classificationResult?.summary ?? null, at: r.receivedAt.toISOString() })),
      enrollments: enrollments.map((e) => ({ campaign: e.campaign.name, status: e.status, currentStep: e.currentStep, nextStepAt: e.nextStepAt?.toISOString() ?? null, contact: [e.contact.firstName, e.contact.lastName].filter(Boolean).join(' ') })),
      pressure: { accountTouches14d: touches.length, limit: settings.pressureLimits.perAccountTouches },
    },
    { accountId, trigger: 'nba' },
  )
  await db.update(schema.accounts).set({ nextBestAction: nba }).where(eq(schema.accounts.id, accountId))
  return nba
}

/** PRD §16/§52: after activation → contacts → research → hypothesis → strategy → (auto)enroll or human review task. */
export async function runActivationPipeline(accountId: string) {
  const db = getDb()
  const settings = await getSettings()
  const { id: workspaceId } = await getWorkspace()
  const steps: string[] = []
  const current = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) })
  if (current && ['discovered', 'enriched', 'monitoring', 'nurture'].includes(current.state)) {
    await transitionAccount(accountId, 'activated', 'pipeline run')
    await db.update(schema.accounts).set({ activatedBy: current.activatedBy ?? 'manual-pipeline', activatedAt: new Date() }).where(eq(schema.accounts.id, accountId))
    steps.push('activated')
  }
  const contacts = await db.query.contacts.findMany({ where: eq(schema.contacts.accountId, accountId) })
  if (!contacts.length && getApollo().configured) {
    try {
      const r = await discoverContacts(accountId)
      steps.push(`contacts:${r.created}`)
    } catch (e) {
      steps.push(`contacts:error:${(e as Error).message}`)
    }
  }
  await researchAccount(accountId)
  steps.push('research')
  const strategy = await strategizeAccount(accountId)
  steps.push('strategy')
  await computeNba(accountId)
  steps.push('nba')

  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) })
  const campaign = await pickCampaign(workspaceId, strategy.primary_persona, strategy.angle)
  if (settings.policies.autoEnroll && campaign && strategy.tier === 'B' && strategy.primary_contact_id) {
    await enqueue(JOBS.enroll, { accountId, campaignId: campaign.id, contactId: strategy.primary_contact_id }, { singletonKey: `enroll:${accountId}:${campaign.id}` })
    steps.push('enroll:queued')
  } else {
    await db.insert(schema.tasks).values({
      workspaceId, accountId, contactId: strategy.primary_contact_id ?? null, type: 'review_account', priority: strategy.tier === 'A' ? 'high' : 'medium',
      title: `Review ${account?.name ?? 'account'} — ${strategy.primary_persona} via ${strategy.channel_order[0]}`,
      description: `${strategy.rationale}\n\nAngle: ${strategy.angle}\nCTA: ${strategy.cta}${campaign ? `\nSuggested campaign: ${campaign.name}` : '\nNo matching campaign — create one or pick manually.'}`,
      sourceEvent: 'account.activated', dueAt: new Date(Date.now() + 24 * 3_600_000),
    })
    steps.push('task:review')
  }
  return { steps }
}

export async function pickCampaign(workspaceId: string, persona: string, angle: string) {
  const db = getDb()
  const active = await db.query.campaigns.findMany({ where: and(eq(schema.campaigns.workspaceId, workspaceId), eq(schema.campaigns.status, 'active')) })
  if (!active.length) return null
  const norm = (s: string) => s.toLowerCase()
  const scored = active
    .map((c) => ({ c, score: (norm(c.hypothesis.persona).includes(norm(persona)) || norm(persona).includes(norm(c.hypothesis.persona)) ? 2 : 0) + (norm(c.hypothesis.angle).split(/\W+/).some((w) => w.length > 3 && norm(angle).includes(w)) ? 1 : 0) + (c.manyreachCampaignId ? 0.5 : 0) }))
    .sort((a, b) => b.score - a.score)
  return scored[0]!.score > 0 ? scored[0]!.c : (active.find((c) => c.manyreachCampaignId) ?? active[0]!)
}
