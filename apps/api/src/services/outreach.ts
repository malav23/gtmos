import { getDb, schema, eq, and, desc, inArray, gte } from '@gtmos/db'
import { messagingAgent, qaAgent } from '@gtmos/agents'
import { checkContactPressure, isSuppressed } from '@gtmos/core'
import type { DraftedMessage, QaResult, SequenceStep } from '@gtmos/shared'
import { emit, logActivity } from './activity'
import { advanceAccount } from './accounts'
import { runAndLog } from './agent-runner'
import { getManyreach } from './clients'
import { buildAccountContext, touchesForAccount } from './context'
import { getSettings, getWorkspace } from './workspace'

interface DraftResult { message: DraftedMessage; qa: QaResult }

async function deterministicChecks(accountId: string, contactId: string) {
  const db = getDb()
  const { id: workspaceId } = await getWorkspace()
  const settings = await getSettings()
  const [contact, account, supp, touches, recent] = await Promise.all([
    db.query.contacts.findFirst({ where: eq(schema.contacts.id, contactId) }),
    db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) }),
    db.query.suppressions.findMany({ where: eq(schema.suppressions.workspaceId, workspaceId) }),
    touchesForAccount(accountId, Math.max(settings.pressureLimits.perAccountWindowDays, settings.pressureLimits.perContactWindowDays)),
    db.query.messages.findMany({ where: and(eq(schema.messages.accountId, accountId), gte(schema.messages.createdAt, new Date(Date.now() - 30 * 86_400_000))), orderBy: desc(schema.messages.createdAt), limit: 10 }),
  ])
  if (!contact || !account) throw new Error('contact/account not found')
  const s = isSuppressed({ email: contact.email, domain: account.domain, contactId, accountId }, supp.map((x) => ({ scope: x.scope, value: x.value, expiresAt: x.expiresAt })))
  const pressure = checkContactPressure(contactId, accountId, touches, settings.pressureLimits)
  return { contact, account, settings, suppressed: s.suppressed, suppressionReason: s.match?.value ?? null, pressure, recent }
}

function similar(a: string, b: string) {
  const ta = new Set(a.toLowerCase().split(/\W+/).filter((w) => w.length > 3))
  const tb = new Set(b.toLowerCase().split(/\W+/).filter((w) => w.length > 3))
  if (!ta.size || !tb.size) return 0
  let inter = 0
  for (const w of ta) if (tb.has(w)) inter++
  return inter / (ta.size + tb.size - inter)
}

/** Draft + QA one step. Rewrites once if QA asks for it. */
export async function draftAndQa(opts: { accountId: string; contactId: string; step: SequenceStep; previous: DraftedMessage[]; tier: 'A' | 'B'; requiresEmail?: boolean }): Promise<DraftResult> {
  const chk = await deterministicChecks(opts.accountId, opts.contactId)
  const ctx = await buildAccountContext(opts.accountId)
  const { accountRow, contactsRows: _c } = ctx
  if (!accountRow.salesHypothesis || !accountRow.strategy) throw new Error('account needs research + strategy before messaging')
  const channel = opts.step.channel
  const messagingInput = {
    channel,
    stepPosition: opts.step.position,
    stepLabel: opts.step.label,
    contact: { firstName: chk.contact.firstName, title: chk.contact.title, persona: chk.contact.persona },
    account: { name: accountRow.name, industry: accountRow.industry, employeeCount: accountRow.employeeCount },
    hypothesis: accountRow.salesHypothesis,
    strategy: accountRow.strategy,
    signals: ctx.signals.slice(0, 6).map((s) => ({ type: s.type, title: s.description ? `${s.title} — ${s.description}` : s.title, detectedAt: s.detectedAt })),
    offer: { product: chk.settings.offer.product, valueProposition: chk.settings.offer.valueProposition, proofPoints: chk.settings.offer.proofPoints, senderName: chk.settings.offer.senderName, senderTitle: chk.settings.offer.senderTitle, company: chk.settings.offer.company },
    previousMessages: opts.previous.map((p) => ({ channel: p.channel, subject: p.subject, body: p.body })),
    limits: { maxEmailWords: chk.settings.policies.maxEmailWords, maxLinkedInChars: chk.settings.policies.maxLinkedInChars },
  }
  const qaFor = (message: DraftedMessage) => ({
    message,
    channel,
    tier: opts.tier,
    contact: { firstName: chk.contact.firstName, lastName: chk.contact.lastName, title: chk.contact.title, email: chk.contact.email, emailStatus: chk.contact.emailStatus, state: chk.contact.state },
    account: { name: accountRow.name, domain: accountRow.domain, state: accountRow.state },
    facts: { signals: ctx.signals.map((s) => `${s.title} (${s.detectedAt})${s.description ? ` — ${s.description}` : ''}`), proofPoints: chk.settings.offer.proofPoints, technologies: ctx.account.technologies },
    checks: {
      suppressed: chk.suppressed, suppressionReason: chk.suppressionReason, pressureAllowed: chk.pressure.allowed, pressureReasons: chk.pressure.reasons,
      duplicateOfRecent: chk.recent.some((m) => similar(m.body, message.body) > 0.8),
      requireHumanReviewTierA: chk.settings.policies.requireHumanReviewTierA, requiresEmail: opts.requiresEmail ?? true, maxEmailWords: chk.settings.policies.maxEmailWords, maxLinkedInChars: chk.settings.policies.maxLinkedInChars,
    },
  })
  let message = await runAndLog(messagingAgent, { ...messagingInput, rewriteInstructions: null }, { accountId: opts.accountId, contactId: opts.contactId, trigger: `step:${opts.step.position}` })
  let qa = await runAndLog(qaAgent, qaFor(message), { accountId: opts.accountId, contactId: opts.contactId, trigger: `qa:${opts.step.position}` })
  if (qa.verdict === 'rewrite') {
    message = await runAndLog(messagingAgent, { ...messagingInput, rewriteInstructions: qa.rewrite_instructions ?? qa.issues.map((i) => i.detail).join('; ') }, { accountId: opts.accountId, contactId: opts.contactId, trigger: `rewrite:${opts.step.position}` })
    qa = await runAndLog(qaAgent, qaFor(message), { accountId: opts.accountId, contactId: opts.contactId, trigger: `qa2:${opts.step.position}` })
    if (qa.verdict === 'rewrite') qa = { ...qa, verdict: 'human_review' }
  }
  return { message, qa }
}

/**
 * Enroll a contact into a campaign: strategy → per-step draft + QA → Manyreach add-prospect with merge fields
 * (ICEBREAKER/Remarks + EMAILn_SUBJECT/EMAILn_BODY) → LinkedIn steps become scheduled tasks.
 */
export async function enrollAccount(opts: { accountId: string; campaignId: string; contactId?: string }) {
  const db = getDb()
  const { id: workspaceId } = await getWorkspace()
  const settings = await getSettings()
  const campaign = await db.query.campaigns.findFirst({ where: eq(schema.campaigns.id, opts.campaignId), with: { sequence: true } })
  if (!campaign) throw new Error('campaign not found')
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, opts.accountId) })
  if (!account) throw new Error('account not found')
  const contact = opts.contactId
    ? await db.query.contacts.findFirst({ where: eq(schema.contacts.id, opts.contactId) })
    : await db.query.contacts.findFirst({ where: and(eq(schema.contacts.accountId, opts.accountId), eq(schema.contacts.isPrimary, true)) }) ?? (await db.query.contacts.findFirst({ where: eq(schema.contacts.accountId, opts.accountId), orderBy: desc(schema.contacts.priority) }))
  if (!contact) throw new Error('no contact to enroll')
  const tier = account.tier ?? campaign.tier
  const steps = (campaign.sequence?.steps ?? []) as SequenceStep[]
  const emailSteps = steps.filter((s) => s.type === 'email')
  const liSteps = steps.filter((s) => s.type.startsWith('linkedin'))

  const existing = await db.query.enrollments.findFirst({ where: and(eq(schema.enrollments.campaignId, campaign.id), eq(schema.enrollments.contactId, contact.id)), with: { messages: true } })
  if (existing && !['rejected', 'stopped', 'pending', 'qa'].includes(existing.status)) return { enrollmentId: existing.id, status: existing.status, reused: true }

  const [enrollment] = existing
    ? await db.update(schema.enrollments).set({ status: 'qa', tier, stoppedAt: null, stopReason: null }).where(eq(schema.enrollments.id, existing.id)).returning()
    : await db.insert(schema.enrollments).values({ workspaceId, campaignId: campaign.id, accountId: account.id, contactId: contact.id, sequenceId: campaign.sequenceId, status: 'qa', tier, strategy: account.strategy ?? null }).returning()

  // Resumable: reuse drafts that already exist for this enrollment (e.g. after a crash or retry).
  const prior = existing && ['pending', 'qa'].includes(existing.status) ? existing.messages.filter((m) => m.channel === 'email' && m.status !== 'rejected') : []
  if (existing && !prior.length) await db.delete(schema.messages).where(eq(schema.messages.enrollmentId, existing.id))
  const drafts: { step: SequenceStep; message: DraftedMessage; qa: QaResult; messageId: string }[] = prior
    .sort((a, b) => a.stepPosition - b.stepPosition)
    .map((m) => ({ step: { position: m.stepPosition, day_offset: 0, type: 'email', channel: 'email', label: `Email step ${m.stepPosition}`, template: null, stop_on_reply: true } as SequenceStep, message: { channel: 'email', subject: m.subject, body: m.body, observation: '', problem_hypothesis: '', value: '', cta: m.variant?.cta ?? '', word_count: 0 }, qa: m.qaResult ?? { verdict: (m.qaVerdict ?? 'approve') as QaResult['verdict'], issues: [], rewrite_instructions: null, confidence: 1 }, messageId: m.id }))
  const previous: DraftedMessage[] = drafts.map((d) => d.message)
  const toDraft = emailSteps.length ? emailSteps : [{ position: 1, day_offset: 0, type: 'email', channel: 'email', label: 'Email 1', template: null, stop_on_reply: true } as SequenceStep]
  const generateAll = settings.policies.generateFollowUps !== false
  const done = new Set(drafts.map((d) => d.step.position))
  for (const step of (generateAll ? toDraft : toDraft.slice(0, 1)).filter((st) => !done.has(st.position))) {
    const r = await draftAndQa({ accountId: account.id, contactId: contact.id, step, previous, tier, requiresEmail: !!campaign.manyreachCampaignId })
    previous.push(r.message)
    const [m] = await db
      .insert(schema.messages)
      .values({
        workspaceId, enrollmentId: enrollment!.id, campaignId: campaign.id, accountId: account.id, contactId: contact.id, channel: 'email', stepPosition: step.position, subject: r.message.subject, body: r.message.body,
        variant: { angle: account.strategy?.angle, pain: account.strategy?.pain, proof: account.strategy?.proof, cta: r.message.cta, observation: r.message.observation },
        qaVerdict: r.qa.verdict, qaResult: r.qa, status: r.qa.verdict === 'approve' ? 'approved' : r.qa.verdict === 'human_review' ? 'draft' : 'rejected',
      })
      .returning()
    drafts.push({ step, message: r.message, qa: r.qa, messageId: m!.id })
    await logActivity({ accountId: account.id, contactId: contact.id, type: 'message_qa', title: `Email step ${step.position} drafted — QA: ${r.qa.verdict}`, description: r.message.subject, channel: 'email', metadata: { messageId: m!.id, verdict: r.qa.verdict, issues: r.qa.issues } })
    if (['suppress', 'research_more'].includes(r.qa.verdict)) {
      await db.update(schema.enrollments).set({ status: 'rejected', stopReason: `${r.qa.verdict}: ${r.qa.issues.map((i) => i.detail).join('; ')}` }).where(eq(schema.enrollments.id, enrollment!.id))
      return { enrollmentId: enrollment!.id, status: 'rejected', verdict: r.qa.verdict, issues: r.qa.issues }
    }
  }

  const needsHuman = drafts.some((d) => d.qa.verdict === 'human_review')
  if (needsHuman) {
    await db.insert(schema.tasks).values({
      workspaceId, accountId: account.id, contactId: contact.id, enrollmentId: enrollment!.id, type: 'review_account', priority: tier === 'A' ? 'high' : 'medium',
      title: `Approve outreach to ${[contact.firstName, contact.lastName].filter(Boolean).join(' ')} (${campaign.name})`,
      description: drafts.map((d) => `Email ${d.step.position} — ${d.qa.verdict}: ${d.qa.issues.map((i) => i.detail).join('; ') || 'ok'}`).join('\n'),
      suggestedCopy: drafts.map((d) => `[Email ${d.step.position}] ${d.message.subject ?? ''}\n${d.message.body}`).join('\n\n---\n\n'),
      sourceEvent: 'qa.human_review', dueAt: new Date(Date.now() + 12 * 3_600_000),
    })
    return { enrollmentId: enrollment!.id, status: 'qa', needsHuman: true, drafts: drafts.map((d) => ({ step: d.step.position, verdict: d.qa.verdict })) }
  }
  return pushEnrollment(enrollment!.id)
}

/** Push approved drafts to Manyreach and schedule LinkedIn tasks. Used on auto-approve and on human approval. */
export async function pushEnrollment(enrollmentId: string) {
  const db = getDb()
  const { id: workspaceId } = await getWorkspace()
  const enrollment = await db.query.enrollments.findFirst({ where: eq(schema.enrollments.id, enrollmentId), with: { campaign: { with: { sequence: true } }, contact: true, account: true, messages: true } })
  if (!enrollment) throw new Error('enrollment not found')
  const { campaign, contact, account } = enrollment
  const msgs = enrollment.messages.filter((m) => m.channel === 'email').sort((a, b) => a.stepPosition - b.stepPosition)
  if (!msgs.length) throw new Error('no drafted messages')
  const mr = getManyreach()
  const now = new Date()
  let pushed = false
  let pushError: string | undefined
  if (campaign.manyreachCampaignId && contact.email && mr.configured) {
    const merge: Record<string, string> = {}
    for (const m of msgs) {
      merge[`EMAIL${m.stepPosition}_SUBJECT`] = m.subject ?? ''
      merge[`EMAIL${m.stepPosition}_BODY`] = m.body
    }
    merge.ICEBREAKER = msgs[0]!.subject ?? ''
    merge.Remarks = msgs[0]!.body
    try {
      await mr.addProspect(campaign.manyreachCampaignId, {
        email: contact.email, firstName: contact.firstName ?? '', lastName: contact.lastName ?? '', name: [contact.firstName, contact.lastName].filter(Boolean).join(' '),
        company: account.name, title: contact.title ?? '', website: account.domain ?? '', linkedin: contact.linkedinUrl ?? '', city: contact.city ?? '', country: contact.country ?? '', ...merge,
      }, { listId: campaign.manyreachListId ?? undefined, newListName: 'GTMOS', addOnlyIfNew: false, notInOtherCampaign: true })
      pushed = true
    } catch (e) {
      pushError = (e as Error).message
    }
  }
  await db.update(schema.messages).set({ status: pushed ? 'queued' : 'approved' }).where(inArray(schema.messages.id, msgs.map((m) => m.id)))
  await db.update(schema.enrollments).set({ status: 'active', enrolledAt: now, currentStep: 1, nextStepAt: now }).where(eq(schema.enrollments.id, enrollmentId))
  await db.update(schema.contacts).set({ lastContactedAt: now }).where(eq(schema.contacts.id, contact.id))
  await db.update(schema.campaigns).set({ stats: { ...campaign.stats, enrolled: (campaign.stats.enrolled ?? 0) + 1 } }).where(eq(schema.campaigns.id, campaign.id))
  await logActivity({ accountId: account.id, contactId: contact.id, type: 'enrolled', title: `Enrolled in ${campaign.name}${pushed ? ' (Manyreach)' : pushError ? ` — Manyreach push failed: ${pushError}` : ' (no Manyreach campaign linked)'}`, channel: 'email', metadata: { enrollmentId, pushed, pushError } })
  await emit('campaign.enrolled', 'enrollment', enrollmentId, { accountId: account.id, contactId: contact.id, campaignId: campaign.id, pushed })
  await advanceAccount(account.id, 'contacted', 'enrolled in campaign')

  // LinkedIn steps → tasks with due dates; copy is drafted when the task is opened (or now for the first one).
  const steps = (campaign.sequence?.steps ?? []) as SequenceStep[]
  for (const step of steps.filter((s) => s.type.startsWith('linkedin'))) {
    const type = step.type === 'linkedin_connect' ? 'linkedin_connect' : step.type === 'linkedin_message' ? 'linkedin_message' : 'linkedin_research'
    await db.insert(schema.tasks).values({
      workspaceId, accountId: account.id, contactId: contact.id, enrollmentId, type, priority: 'medium', title: `${step.label} — ${[contact.firstName, contact.lastName].filter(Boolean).join(' ')}`,
      description: contact.linkedinUrl ?? 'No LinkedIn URL on file — find the profile first.', dueAt: new Date(now.getTime() + step.day_offset * 86_400_000), sourceEvent: 'sequence.step', suggestedCopy: null,
    })
  }
  return { enrollmentId, status: 'active', pushed, pushError }
}

/** Draft LinkedIn copy for a task on demand. */
export async function draftTaskCopy(taskId: string) {
  const db = getDb()
  const task = await db.query.tasks.findFirst({ where: eq(schema.tasks.id, taskId), with: { account: true, contact: true } })
  if (!task || !task.accountId || !task.contactId) throw new Error('task has no account/contact')
  const account = task.account!
  if (!account.salesHypothesis || !account.strategy) throw new Error('account needs research first')
  const tier = account.tier ?? 'B'
  const step: SequenceStep = { position: task.type === 'linkedin_message' ? 5 : 3, day_offset: 0, type: task.type === 'linkedin_message' ? 'linkedin_message' : 'linkedin_connect', channel: 'linkedin', label: task.type === 'linkedin_message' ? 'LinkedIn message' : 'LinkedIn connection note', template: null, stop_on_reply: true }
  const prior = await db.query.messages.findMany({ where: eq(schema.messages.accountId, account.id), orderBy: desc(schema.messages.createdAt), limit: 4 })
  const r = await draftAndQa({ accountId: account.id, contactId: task.contactId, step, previous: prior.map((m) => ({ channel: m.channel, subject: m.subject, body: m.body, observation: '', problem_hypothesis: '', value: '', cta: '', word_count: 0 })), tier })
  await db.update(schema.tasks).set({ suggestedCopy: r.message.body }).where(eq(schema.tasks.id, taskId))
  await db.insert(schema.messages).values({ workspaceId: task.workspaceId, enrollmentId: task.enrollmentId, accountId: account.id, contactId: task.contactId, channel: 'linkedin', stepPosition: step.position, subject: null, body: r.message.body, qaVerdict: r.qa.verdict, qaResult: r.qa, status: r.qa.verdict === 'approve' ? 'approved' : 'draft', variant: { angle: account.strategy.angle, cta: r.message.cta } })
  return { copy: r.message.body, qa: r.qa }
}

/** Stop all automation for a contact (on reply, unsubscribe, etc.). */
export async function stopEnrollmentsForContact(contactId: string, reason: string, opts: { pauseOnly?: boolean } = {}) {
  const db = getDb()
  const rows = await db.query.enrollments.findMany({ where: and(eq(schema.enrollments.contactId, contactId), inArray(schema.enrollments.status, ['pending', 'qa', 'approved', 'active', 'paused'])), with: { campaign: true, contact: true } })
  const mr = getManyreach()
  for (const e of rows) {
    if (e.campaign.manyreachCampaignId && e.contact.email && mr.configured) await mr.stopProspect(e.campaign.manyreachCampaignId, e.contact.email).catch(() => {})
    await db.update(schema.enrollments).set(opts.pauseOnly ? { status: 'paused', stopReason: reason } : { status: 'stopped', stoppedAt: new Date(), stopReason: reason }).where(eq(schema.enrollments.id, e.id))
    await db.update(schema.tasks).set({ status: 'skipped', outcome: reason }).where(and(eq(schema.tasks.enrollmentId, e.id), eq(schema.tasks.status, 'open'), inArray(schema.tasks.type, ['linkedin_connect', 'linkedin_message', 'linkedin_research'])))
    await logActivity({ accountId: e.accountId, contactId, type: 'sequence_stopped', title: `${opts.pauseOnly ? 'Paused' : 'Stopped'} ${e.campaign.name}: ${reason}` })
  }
  return rows.length
}
