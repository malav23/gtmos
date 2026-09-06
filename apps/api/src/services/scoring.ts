import { getDb, schema, eq, and, desc, lte, gte, inArray } from '@gtmos/db'
import { computeFitScore, findMatchingRule, scoreAccount, signalVelocity, type RuleContext, type ScorableSignal } from '@gtmos/core'
import type { SignalCategory } from '@gtmos/shared'
import { JOBS } from '@gtmos/shared'
import { emit, logActivity } from './activity'
import { enqueue } from './jobs'
import { getWorkspace } from './workspace'

export async function rescoreAccount(accountId: string, opts: { evaluateActivation?: boolean } = {}) {
  const db = getDb()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId), with: { icp: true, score: true } })
  if (!account) return null
  const now = new Date()
  const sigs = await db.query.signals.findMany({ where: eq(schema.signals.accountId, accountId), orderBy: desc(schema.signals.detectedAt) })
  const scorable: ScorableSignal[] = sigs.map((s) => ({ type: s.type, category: s.category as SignalCategory, strength: s.strength, relevance: s.relevance, confidence: s.confidence, detectedAt: s.detectedAt, expiresAt: s.expiresAt }))

  let fit = account.score?.fit ?? 50
  let fitBreakdown: unknown = null
  const icp = account.icp ?? (await db.query.icps.findFirst({ where: eq(schema.icps.isActive, true) }))
  if (icp) {
    const fb = computeFitScore(icp.definition, {
      industry: account.industry, keywords: account.keywords ?? [], employeeCount: account.employeeCount, revenue: account.revenue, country: account.hqCountry, state: account.hqState,
      technologies: account.technologies ?? [], fundingStage: account.fundingStage, salesTeamSize: account.salesTeamSize, domain: account.domain,
    })
    fit = fb.score
    fitBreakdown = fb.reasons
  }
  const relationship = account.score?.relationship ?? 0
  const result = scoreAccount({ fit, relationship, signals: scorable, now })

  const weekAgo = new Date(now.getTime() - 7 * 86_400_000)
  const prev = await db.query.scoreHistory.findFirst({ where: and(eq(schema.scoreHistory.accountId, accountId), lte(schema.scoreHistory.snapshotDate, weekAgo)), orderBy: desc(schema.scoreHistory.snapshotDate) })
  const oldest = prev ?? (await db.query.scoreHistory.findFirst({ where: eq(schema.scoreHistory.accountId, accountId), orderBy: schema.scoreHistory.snapshotDate }))
  const velocity = signalVelocity(result.opportunity, oldest?.opportunity)

  const before = account.score?.opportunity ?? null
  await db
    .insert(schema.accountScores)
    .values({ accountId, fit: result.fit, intent: result.intent, timing: result.timing, engagement: result.engagement, relationship: result.relationship, opportunity: result.opportunity, velocity, negativePenalty: result.negativePenalty, breakdown: { fit: fitBreakdown, weights: result.weights, signals: sigs.length }, computedAt: now })
    .onConflictDoUpdate({ target: schema.accountScores.accountId, set: { fit: result.fit, intent: result.intent, timing: result.timing, engagement: result.engagement, relationship: result.relationship, opportunity: result.opportunity, velocity, negativePenalty: result.negativePenalty, breakdown: { fit: fitBreakdown, weights: result.weights, signals: sigs.length }, computedAt: now } })

  const lastSnap = await db.query.scoreHistory.findFirst({ where: eq(schema.scoreHistory.accountId, accountId), orderBy: desc(schema.scoreHistory.snapshotDate) })
  if (!lastSnap || now.getTime() - lastSnap.snapshotDate.getTime() > 20 * 3_600_000) {
    await db.insert(schema.scoreHistory).values({ accountId, fit: result.fit, intent: result.intent, timing: result.timing, engagement: result.engagement, relationship: result.relationship, opportunity: result.opportunity, snapshotDate: now })
  }
  if (before != null && Math.abs(before - result.opportunity) >= 5) {
    await logActivity({ accountId, type: 'score_changed', title: `Opportunity score ${before} → ${result.opportunity}`, metadata: { before, after: result.opportunity, velocity } })
    await emit('account.score_changed', 'account', accountId, { before, after: result.opportunity })
  }
  if (opts.evaluateActivation !== false) await evaluateActivation(accountId)
  return { ...result, velocity }
}

export async function buildRuleContext(accountId: string): Promise<RuleContext | null> {
  const db = getDb()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId), with: { score: true } })
  if (!account) return null
  const sigs = await db.query.signals.findMany({ where: eq(schema.signals.accountId, accountId) })
  const signalsMap: Record<string, Date> = {}
  for (const s of sigs) if (!signalsMap[s.type] || signalsMap[s.type]! < s.detectedAt) signalsMap[s.type] = s.detectedAt
  const pricing = sigs.filter((s) => s.type === 'pricing_page_visit').length
  const sc = account.score
  return {
    fit_score: sc?.fit ?? 0, intent_score: sc?.intent ?? 0, timing_score: sc?.timing ?? 0, engagement_score: sc?.engagement ?? 0, relationship_score: sc?.relationship ?? 0,
    opportunity_score: sc?.opportunity ?? 0, signal_velocity: sc?.velocity ?? 0, pricing_page_visits: pricing, employee_count: account.employeeCount, signal_count: sigs.length, state: account.state, signals: signalsMap,
  }
}

/** If the account is still pre-activation and a rule matches, activate it and kick off the pipeline. */
export async function evaluateActivation(accountId: string) {
  const db = getDb()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) })
  if (!account || !['discovered', 'enriched', 'monitoring'].includes(account.state)) return null
  const { id: workspaceId } = await getWorkspace()
  const rules = await db.query.signalRules.findMany({ where: and(eq(schema.signalRules.workspaceId, workspaceId), eq(schema.signalRules.isActive, true)), orderBy: schema.signalRules.priority })
  const ctx = await buildRuleContext(accountId)
  if (!ctx) return null
  const match = findMatchingRule(rules, ctx)
  if (!match) return null
  await activateAccount(accountId, `rule:${match.name}`, match.tier ?? 'B')
  return match
}

export async function activateAccount(accountId: string, by: string, tier: 'A' | 'B' = 'B') {
  const db = getDb()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) })
  if (!account) throw new Error('account not found')
  if (!['discovered', 'enriched', 'monitoring', 'nurture'].includes(account.state)) return account
  const [updated] = await db.update(schema.accounts).set({ state: 'activated', activatedBy: by, activatedAt: new Date(), tier }).where(eq(schema.accounts.id, accountId)).returning()
  await logActivity({ accountId, type: 'account_activated', title: `Account activated (${by})`, metadata: { by, tier } })
  await emit('account.activated', 'account', accountId, { by, tier })
  await enqueue(JOBS.activationPipeline, { accountId }, { singletonKey: `activate:${accountId}` }).catch(() => {})
  return updated!
}

export async function rescoreMany(accountIds: string[]) {
  for (const id of accountIds) await rescoreAccount(id)
}

export async function accountsNeedingRescore(limit = 200) {
  const db = getDb()
  const rows = await db.query.accounts.findMany({ where: inArray(schema.accounts.state, ['discovered', 'enriched', 'monitoring', 'activated', 'researched', 'ready', 'contacted', 'engaged']), columns: { id: true }, limit })
  return rows.map((r) => r.id)
}

export { gte }
