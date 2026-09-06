import { getDb, schema, eq, and, desc } from '@gtmos/db'
import { defaultExpiry, signalDefaults, signalScoreImpact } from '@gtmos/core'
import { jobPostingsToSignals, newsToSignals, organizationToSignals, IntegrationError } from '@gtmos/integrations'
import type { SignalInput } from '@gtmos/shared'
import { emit, logActivity } from './activity'
import { getApollo } from './clients'
import { rescoreAccount } from './scoring'
import { getSettings, getWorkspace } from './workspace'

export async function addSignal(accountId: string, input: SignalInput, opts: { contactId?: string | null; rescore?: boolean } = {}) {
  const { id: workspaceId } = await getWorkspace()
  const db = getDb()
  const def = signalDefaults(input.type)
  const detectedAt = input.detected_at ?? new Date()
  const strength = input.strength ?? def.strength
  const category = input.category ?? def.category
  const dedupeKey = `${accountId}:${input.type}:${input.source}:${(input.metadata?.article_id ?? input.metadata?.funding_event_id ?? input.metadata?.external_id ?? input.title).toString().slice(0, 120)}`
  const scoreImpact = signalScoreImpact({ type: input.type, category, strength, relevance: input.relevance, confidence: input.confidence, detectedAt }, new Date())
  const [row] = await db
    .insert(schema.signals)
    .values({
      workspaceId, accountId, contactId: opts.contactId ?? null, category, type: input.type, source: input.source, title: input.title, description: input.description ?? null,
      strength, relevance: input.relevance, confidence: input.confidence, scoreImpact, isNegative: category === 'negative', detectedAt, expiresAt: defaultExpiry(input.type, detectedAt), dedupeKey, metadata: input.metadata ?? {},
    })
    .onConflictDoNothing({ target: [schema.signals.workspaceId, schema.signals.dedupeKey] })
    .returning()
  if (!row) return null
  await logActivity({ accountId, contactId: opts.contactId ?? null, type: 'signal_detected', title: `${input.title}`, description: input.description ?? null, metadata: { signalId: row.id, type: input.type, impact: scoreImpact }, occurredAt: detectedAt })
  await emit('signal.detected', 'account', accountId, { signalId: row.id, type: input.type })
  if (opts.rescore !== false) await rescoreAccount(accountId)
  return row
}

/** Pull news + job postings from Apollo for one account and convert into signals. Costs ~2 credits. */
export async function pollAccountSignals(accountId: string) {
  const db = getDb()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) })
  if (!account) return { added: 0, error: 'not found' }
  const apollo = getApollo()
  if (!apollo.configured) return { added: 0, error: 'Apollo not configured' }
  const settings = await getSettings()
  const inputs: SignalInput[] = []
  let error: string | undefined
  try {
    if (account.apolloId) {
      const since = new Date(Date.now() - 120 * 86_400_000).toISOString().slice(0, 10)
      const [news, jobs] = await Promise.all([apollo.newsArticles([account.apolloId], { since }), apollo.jobPostings(account.apolloId, 1, 100)])
      inputs.push(...newsToSignals(news.news_articles ?? []))
      inputs.push(...jobPostingsToSignals(jobs.organization_job_postings ?? []))
    }
    if (account.raw && Object.keys(account.raw).length) {
      inputs.push(...organizationToSignals(account.raw as never, { competitors: settings.offer.competitors }))
    }
  } catch (e) {
    error = e instanceof IntegrationError ? e.message : String(e)
  }
  let added = 0
  for (const s of inputs) {
    const row = await addSignal(accountId, s, { rescore: false })
    if (row) added++
  }
  await db.update(schema.accounts).set({ lastSignalPollAt: new Date() }).where(eq(schema.accounts.id, accountId))
  await rescoreAccount(accountId)
  return { added, error }
}

export async function listSignals(opts: { accountId?: string; limit?: number; category?: string } = {}) {
  const { id: workspaceId } = await getWorkspace()
  const db = getDb()
  const where = [eq(schema.signals.workspaceId, workspaceId)]
  if (opts.accountId) where.push(eq(schema.signals.accountId, opts.accountId))
  if (opts.category) where.push(eq(schema.signals.category, opts.category as never))
  return db.query.signals.findMany({ where: and(...where), orderBy: desc(schema.signals.detectedAt), limit: opts.limit ?? 100, with: { account: { columns: { id: true, name: true, domain: true, state: true } } } })
}
