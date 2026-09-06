import { Hono } from 'hono'
import type { QueueStats } from 'pg-boss'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { getDb, schema, eq, and, desc } from '@gtmos/db'
import { ALL_AGENTS, SYSTEM_AGENTS, describeContract, optimizationAgent } from '@gtmos/agents'
import { normalizeWebhook, verifyWebhookSignature } from '@gtmos/integrations'
import { JOBS } from '@gtmos/shared'
import * as svc from '../services'
import { idParam, notFound } from './_util'

export const home = new Hono().get('/', async (c) => c.json(await svc.homePayload()))

const period = z.object({ period: z.enum(['7d', '30d', '90d', 'mtd', 'all']).default('30d') })
export const analytics = new Hono()
  .get('/summary', zValidator('query', period), async (c) => c.json(await svc.analytics.summary(c.req.valid('query').period)))
  .get('/funnel', zValidator('query', period), async (c) => c.json(await svc.analytics.funnel(c.req.valid('query').period)))
  .get('/segments', async (c) => c.json(await svc.analytics.bySegment()))
  .get('/signals', async (c) => c.json(await svc.analytics.bySignal()))
  .get('/angles', async (c) => c.json(await svc.analytics.byAngle()))
  .get('/personas', async (c) => c.json(await svc.analytics.byPersona()))
  .get('/channels', async (c) => c.json(await svc.analytics.byChannel()))
  .get('/deliverability', async (c) => c.json(await svc.analytics.deliverability()))

export const agents = new Hono()
  .get('/', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const runs = await getDb().query.agentRuns.findMany({ where: eq(schema.agentRuns.workspaceId, ws), orderBy: desc(schema.agentRuns.createdAt), limit: 500, columns: { agent: true, status: true, tokensIn: true, tokensOut: true, durationMs: true, createdAt: true } })
    const stats: Record<string, { runs: number; failed: number; tokens: number; avgMs: number; last: Date | null }> = {}
    for (const r of runs) {
      const s = (stats[r.agent] ??= { runs: 0, failed: 0, tokens: 0, avgMs: 0, last: null })
      s.runs++
      if (r.status === 'failed') s.failed++
      s.tokens += r.tokensIn + r.tokensOut
      s.avgMs += r.durationMs
      if (!s.last || r.createdAt > s.last) s.last = r.createdAt
    }
    for (const s of Object.values(stats)) s.avgMs = s.runs ? Math.round(s.avgMs / s.runs) : 0
    return c.json({ llm: ALL_AGENTS.map((a) => ({ ...describeContract(a), kind: 'llm' as const, stats: stats[a.name] ?? null })), system: SYSTEM_AGENTS.map((a) => ({ ...a, kind: 'system' as const, stats: stats[a.name] ?? null })) })
  })
  .get('/runs', zValidator('query', z.object({ agent: z.string().optional(), accountId: z.string().uuid().optional(), limit: z.coerce.number().int().max(200).default(50) })), async (c) => {
    const q = c.req.valid('query')
    const { id: ws } = await svc.getWorkspace()
    const where = [eq(schema.agentRuns.workspaceId, ws)]
    if (q.agent) where.push(eq(schema.agentRuns.agent, q.agent as never))
    if (q.accountId) where.push(eq(schema.agentRuns.accountId, q.accountId))
    return c.json(await getDb().query.agentRuns.findMany({ where: and(...where), orderBy: desc(schema.agentRuns.createdAt), limit: q.limit, with: { account: { columns: { id: true, name: true } } } }))
  })
  .get('/recommendations', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    return c.json(await getDb().query.recommendations.findMany({ where: eq(schema.recommendations.workspaceId, ws), orderBy: desc(schema.recommendations.createdAt), limit: 100 }))
  })
  .post('/recommendations/:id', zValidator('param', idParam), zValidator('json', z.object({ status: z.enum(['approved', 'rejected', 'applied']) })), async (c) => {
    const [row] = await getDb().update(schema.recommendations).set({ status: c.req.valid('json').status, decidedAt: new Date() }).where(eq(schema.recommendations.id, c.req.valid('param').id)).returning()
    if (!row) throw notFound('recommendation')
    return c.json(row)
  })
  .post('/optimize', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const [funnel, segments, signals, angles, personas, channels, mailboxes] = await Promise.all([svc.analytics.funnel('90d'), svc.analytics.bySegment(), svc.analytics.bySignal(), svc.analytics.byAngle(), svc.analytics.byPersona(), svc.analytics.byChannel(), svc.analytics.deliverability()])
    const out = await svc.runAndLog(optimizationAgent, {
      period: 'last 90 days', funnel: Object.fromEntries(funnel.map((f) => [f.key, f.value])), bySegment: segments as never, bySignal: signals as never, byAngle: angles as never, byPersona: personas as never, byChannel: channels as never,
      mailboxes: mailboxes.map((m) => ({ email: m.email, health: m.healthScore, paused: m.paused, errors: m.hasErrors, dailyCap: m.dailyCap })) as never,
    }, { trigger: 'optimize' })
    const rows = out.recommendations.length ? await getDb().insert(schema.recommendations).values(out.recommendations.map((r) => ({ workspaceId: ws, agent: 'optimization' as const, kind: r.kind, title: r.title, observation: r.observation, recommendation: r.recommendation, impact: r.impact, evidence: { ...r.evidence, confidence: r.confidence } }))).returning() : []
    return c.json(rows)
  })
  .get('/jobs', async (c) => {
    try {
      const boss = await svc.getBoss()
      const stats = await Promise.all(Object.values(JOBS).map(async (q) => {
        const rows: QueueStats[] = await boss.getQueueStats(q).catch(() => [])
        const t = rows.reduce<{ queued: number; active: number; failed: number; total: number }>((acc, x) => ({ queued: acc.queued + x.queuedCount, active: acc.active + x.activeCount, failed: acc.failed + x.failedCount, total: acc.total + x.totalCount }), { queued: 0, active: 0, failed: 0, total: 0 })
        return { name: q, ...t }
      }))
      return c.json({ ok: true, queues: stats })
    } catch (e) {
      return c.json({ ok: false, error: (e as Error).message, queues: [] })
    }
  })
  .post('/jobs/:name', zValidator('param', z.object({ name: z.enum(Object.values(JOBS) as [string, ...string[]]) })), zValidator('json', z.record(z.string(), z.unknown()).default({})), async (c) => {
    const id = await svc.enqueue(c.req.valid('param').name as never, c.req.valid('json'))
    return c.json({ jobId: id })
  })

export const settings = new Hono()
  .get('/', async (c) => c.json({ settings: await svc.getSettings(), integrations: await svc.integrationStatus() }))
  .patch('/', zValidator('json', z.object({
    pressureLimits: z.object({ perContactTouches: z.number().int(), perContactWindowDays: z.number().int(), perAccountTouches: z.number().int(), perAccountWindowDays: z.number().int() }).partial().optional(),
    scoreWeights: z.object({ fit: z.number(), intent: z.number(), timing: z.number(), engagement: z.number(), relationship: z.number() }).partial().optional(),
    offer: z.object({ product: z.string(), valueProposition: z.string(), proofPoints: z.array(z.string()), competitors: z.array(z.string()), senderName: z.string(), senderTitle: z.string(), company: z.string() }).partial().optional(),
    policies: z.object({ maxEmailWords: z.number().int(), maxLinkedInChars: z.number().int(), requireHumanReviewTierA: z.boolean(), autoEnroll: z.boolean(), generateFollowUps: z.boolean() }).partial().optional(),
    apollo: z.object({ dailyCreditBudget: z.number().int(), signalPollEnabled: z.boolean() }).partial().optional(),
  })), async (c) => c.json(await svc.updateSettings(c.req.valid('json') as never)))
  .get('/mailboxes', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    return c.json(await getDb().query.mailboxes.findMany({ where: eq(schema.mailboxes.workspaceId, ws) }))
  })
  .patch('/mailboxes/:id', zValidator('param', idParam), zValidator('json', z.object({ paused: z.boolean().optional(), dailyCap: z.number().int().optional() })), async (c) => {
    const [row] = await getDb().update(schema.mailboxes).set(c.req.valid('json')).where(eq(schema.mailboxes.id, c.req.valid('param').id)).returning()
    if (!row) throw notFound('mailbox')
    return c.json(row)
  })
  .get('/suppressions', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    return c.json(await getDb().query.suppressions.findMany({ where: eq(schema.suppressions.workspaceId, ws), orderBy: desc(schema.suppressions.createdAt) }))
  })
  .post('/suppressions', zValidator('json', z.object({ scope: z.enum(['email', 'domain', 'contact', 'account']), value: z.string().min(1), reason: z.string().default('manual') })), async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const [row] = await getDb().insert(schema.suppressions).values({ ...c.req.valid('json'), value: c.req.valid('json').value.toLowerCase(), workspaceId: ws }).onConflictDoNothing().returning()
    return c.json(row ?? { duplicate: true }, 201)
  })
  .delete('/suppressions/:id', zValidator('param', idParam), async (c) => {
    await getDb().delete(schema.suppressions).where(eq(schema.suppressions.id, c.req.valid('param').id))
    return c.json({ ok: true })
  })
  .get('/integration-logs', zValidator('query', z.object({ provider: z.string().optional(), limit: z.coerce.number().int().max(200).default(50) })), async (c) => {
    const q = c.req.valid('query')
    const { id: ws } = await svc.getWorkspace()
    const where = [eq(schema.integrationLogs.workspaceId, ws)]
    if (q.provider) where.push(eq(schema.integrationLogs.provider, q.provider))
    return c.json(await getDb().query.integrationLogs.findMany({ where: and(...where), orderBy: desc(schema.integrationLogs.createdAt), limit: q.limit }))
  })

export const webhooks = new Hono()
  .post('/manyreach', async (c) => {
    const raw = await c.req.text()
    const sig = c.req.header('x-signature') ?? c.req.header('x-manyreach-signature') ?? c.req.query('sig')
    if (!verifyWebhookSignature(raw, sig, process.env.MANYREACH_WEBHOOK_SECRET || undefined)) return c.json({ error: 'invalid signature' }, 401)
    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(raw)
    } catch {
      payload = Object.fromEntries(new URLSearchParams(raw))
    }
    const { id: ws } = await svc.getWorkspace()
    await getDb().insert(schema.integrationLogs).values({ workspaceId: ws, provider: 'manyreach', operation: 'webhook', request: payload, responseStatus: 200 })
    const ev = normalizeWebhook(payload)
    if (ev.kind === 'reply' && ev.email) {
      const row = await svc.ingestReply({ email: ev.email, fromEmail: ev.from ?? ev.email, manyreachCampaignId: ev.campaignId, subject: ev.subject, body: ev.body || '(empty reply)', externalId: ev.externalId ? `mr:${ev.externalId}` : null, receivedAt: ev.at, raw: payload })
      return c.json({ ok: true, kind: ev.kind, replyId: row?.id ?? null })
    }
    if (ev.email && (ev.kind === 'bounced' || ev.kind === 'unsubscribed')) {
      await svc.ingestReply({ email: ev.email, manyreachCampaignId: ev.campaignId, subject: ev.kind, body: ev.kind === 'bounced' ? 'Delivery failed (bounce webhook)' : 'Unsubscribe (webhook)', externalId: ev.externalId ? `mr:${ev.kind}:${ev.externalId}` : null, receivedAt: ev.at, raw: payload })
      return c.json({ ok: true, kind: ev.kind })
    }
    if (ev.email && ['sent', 'opened', 'clicked'].includes(ev.kind)) {
      const contact = await getDb().query.contacts.findFirst({ where: and(eq(schema.contacts.workspaceId, ws), eq(schema.contacts.email, ev.email.toLowerCase())) })
      if (contact) {
        const type = ev.kind === 'sent' ? 'email_sent' : ev.kind === 'opened' ? 'email_opened' : 'email_clicked'
        await svc.logActivity({ accountId: contact.accountId, contactId: contact.id, type, title: `Email ${ev.kind}`, channel: 'email', occurredAt: ev.at, metadata: { webhook: true } })
        if (ev.kind !== 'sent') await svc.addSignal(contact.accountId, { type: ev.kind === 'opened' ? 'email_opened' : 'email_clicked', source: 'manyreach', title: `Email ${ev.kind}`, relevance: 1, confidence: 1, metadata: { external_id: `wh:${ev.kind}:${ev.externalId ?? ev.at.toISOString()}` } }, { contactId: contact.id })
      }
    }
    return c.json({ ok: true, kind: ev.kind })
  })
  .post('/intent', zValidator('json', z.object({ domain: z.string().optional(), email: z.string().email().optional(), accountId: z.string().uuid().optional(), type: z.enum(['website_visit', 'pricing_page_visit', 'case_study_view', 'competitor_page_view', 'comparison_page_view', 'demo_request', 'content_download']), url: z.string().optional(), visitorKey: z.string().optional(), occurredAt: z.coerce.date().optional() })), async (c) => {
    const b = c.req.valid('json')
    const { id: ws } = await svc.getWorkspace()
    const db = getDb()
    let accountId = b.accountId ?? null
    let contactId: string | null = null
    if (!accountId && b.email) {
      const ct = await db.query.contacts.findFirst({ where: and(eq(schema.contacts.workspaceId, ws), eq(schema.contacts.email, b.email.toLowerCase())) })
      if (ct) (accountId = ct.accountId), (contactId = ct.id)
    }
    if (!accountId && b.domain) accountId = (await db.query.accounts.findFirst({ where: and(eq(schema.accounts.workspaceId, ws), eq(schema.accounts.domain, b.domain.toLowerCase())) }))?.id ?? null
    await db.insert(schema.intentEvents).values({ workspaceId: ws, accountId, contactId, type: b.type, url: b.url, visitorKey: b.visitorKey, occurredAt: b.occurredAt ?? new Date(), metadata: { domain: b.domain, email: b.email } })
    if (accountId) await svc.addSignal(accountId, { type: b.type, source: 'website', title: `${b.type.replace(/_/g, ' ')}${b.url ? ` — ${b.url}` : ''}`, relevance: 1, confidence: 0.9, detected_at: b.occurredAt, metadata: { url: b.url, external_id: `${b.type}:${b.visitorKey ?? ''}:${(b.occurredAt ?? new Date()).toISOString()}` } }, { contactId })
    return c.json({ ok: true, matched: !!accountId })
  })
