import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { getDb, schema, eq, and, desc, ilike, or, inArray, count, sql } from '@gtmos/db'
import { icpAgent, toIcpDefinition } from '@gtmos/agents'
import { ACCOUNT_STATES, COMMITTEE_ROLES, JOBS, SIGNAL_CATEGORIES, SIGNAL_TYPE_LIST, activationRuleSchema, icpDefinitionSchema, signalInputSchema } from '@gtmos/shared'
import { describeRule } from '@gtmos/core'
import * as svc from '../services'
import { idParam, notFound, paging } from './_util'

const accountFilters = paging.extend({ state: z.string().optional(), icpId: z.string().uuid().optional(), minOpportunity: z.coerce.number().optional(), sort: z.enum(['opportunity', 'velocity', 'fit', 'recent', 'name']).default('opportunity') })

export const accounts = new Hono()
  .get('/', zValidator('query', accountFilters), async (c) => {
    const q = c.req.valid('query')
    const { id: ws } = await svc.getWorkspace()
    const db = getDb()
    const where = [eq(schema.accounts.workspaceId, ws)]
    if (q.state) where.push(inArray(schema.accounts.state, q.state.split(',') as never))
    if (q.icpId) where.push(eq(schema.accounts.icpId, q.icpId))
    if (q.q) where.push(or(ilike(schema.accounts.name, `%${q.q}%`), ilike(schema.accounts.domain, `%${q.q}%`))!)
    const rows = await db.query.accounts.findMany({ where: and(...where), with: { score: true, contacts: { columns: { id: true } } }, limit: q.limit, offset: q.offset, orderBy: q.sort === 'name' ? schema.accounts.name : desc(schema.accounts.updatedAt) })
    const key = q.sort
    const sorted = key === 'name' ? rows : [...rows].sort((a, b) => (key === 'recent' ? b.updatedAt.getTime() - a.updatedAt.getTime() : (b.score?.[key] ?? 0) - (a.score?.[key] ?? 0)))
    const filtered = q.minOpportunity != null ? sorted.filter((a) => (a.score?.opportunity ?? 0) >= q.minOpportunity!) : sorted
    const [total] = await db.select({ n: count() }).from(schema.accounts).where(and(...where))
    return c.json({ items: filtered.map((a) => ({ ...a, contactCount: a.contacts.length, contacts: undefined })), total: Number(total?.n ?? 0), counts: await svc.accountCounts() })
  })
  .post('/', zValidator('json', z.object({ name: z.string().min(1), domain: z.string().optional(), icpId: z.string().uuid().optional(), industry: z.string().optional(), employeeCount: z.number().int().optional(), hqCountry: z.string().optional() })), async (c) => {
    const b = c.req.valid('json')
    const { id: ws } = await svc.getWorkspace()
    const [a] = await getDb().insert(schema.accounts).values({ ...b, domain: b.domain?.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0], workspaceId: ws, state: 'discovered' }).returning()
    await svc.logActivity({ accountId: a!.id, type: 'account_sourced', title: 'Account added manually' })
    await svc.rescoreAccount(a!.id)
    return c.json(a!, 201)
  })
  .get('/:id', zValidator('param', idParam), async (c) => {
    const { id } = c.req.valid('param')
    const db = getDb()
    const a = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, id), with: { score: true, icp: true, contacts: { orderBy: desc(schema.contacts.priority) }, signals: { orderBy: desc(schema.signals.detectedAt), limit: 50 }, enrollments: { with: { campaign: true, contact: true, messages: true }, orderBy: desc(schema.enrollments.createdAt) }, tasks: { orderBy: schema.tasks.dueAt }, meetings: { orderBy: desc(schema.meetings.scheduledAt) }, opportunities: { orderBy: desc(schema.opportunities.createdAt) }, notes: { orderBy: desc(schema.notes.createdAt) }, replies: { orderBy: desc(schema.replies.receivedAt), limit: 20 } } })
    if (!a) throw notFound('account')
    const history = await db.query.scoreHistory.findMany({ where: eq(schema.scoreHistory.accountId, id), orderBy: schema.scoreHistory.snapshotDate, limit: 60 })
    return c.json({ ...a, scoreHistory: history })
  })
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ name: z.string().optional(), domain: z.string().optional(), potentialValue: z.number().nullable().optional(), tier: z.enum(['A', 'B']).nullable().optional(), whyNow: z.string().nullable().optional(), ownerId: z.string().uuid().nullable().optional(), industry: z.string().nullable().optional(), employeeCount: z.number().nullable().optional() })), async (c) => {
    const { id } = c.req.valid('param')
    const [a] = await getDb().update(schema.accounts).set(c.req.valid('json')).where(eq(schema.accounts.id, id)).returning()
    if (!a) throw notFound('account')
    return c.json(a)
  })
  .get('/:id/timeline', zValidator('param', idParam), async (c) => {
    const { id } = c.req.valid('param')
    const rows = await getDb().query.activities.findMany({ where: eq(schema.activities.accountId, id), orderBy: desc(schema.activities.occurredAt), limit: 200, with: { contact: { columns: { id: true, firstName: true, lastName: true } } } })
    return c.json(rows)
  })
  .post('/:id/state', zValidator('param', idParam), zValidator('json', z.object({ state: z.enum(ACCOUNT_STATES), reason: z.string().optional() })), async (c) => {
    const { id } = c.req.valid('param')
    const { state, reason } = c.req.valid('json')
    return c.json(await svc.transitionAccount(id, state, reason))
  })
  .post('/:id/activate', zValidator('param', idParam), zValidator('json', z.object({ tier: z.enum(['A', 'B']).default('B') }).optional()), async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    return c.json(await svc.activateAccount(id, 'manual', body?.tier ?? 'B'))
  })
  .post('/:id/enrich', zValidator('param', idParam), async (c) => c.json(await svc.enrichAccount(c.req.valid('param').id)))
  .post('/:id/rescore', zValidator('param', idParam), async (c) => c.json(await svc.rescoreAccount(c.req.valid('param').id)))
  .post('/:id/poll-signals', zValidator('param', idParam), async (c) => c.json(await svc.pollAccountSignals(c.req.valid('param').id)))
  .post('/:id/discover-contacts', zValidator('param', idParam), zValidator('json', z.object({ maxReveal: z.number().int().min(1).max(10).default(4) }).optional()), async (c) => c.json(await svc.discoverContacts(c.req.valid('param').id, { maxReveal: c.req.valid('json')?.maxReveal })))
  .post('/:id/research', zValidator('param', idParam), zValidator('json', z.object({ persona: z.string().optional() }).optional()), async (c) => c.json(await svc.researchAccount(c.req.valid('param').id, c.req.valid('json')?.persona)))
  .post('/:id/strategy', zValidator('param', idParam), async (c) => c.json(await svc.strategizeAccount(c.req.valid('param').id)))
  .post('/:id/nba', zValidator('param', idParam), async (c) => c.json(await svc.computeNba(c.req.valid('param').id)))
  .post('/:id/pipeline', zValidator('param', idParam), zValidator('json', z.object({ sync: z.boolean().default(false) }).optional()), async (c) => {
    const { id } = c.req.valid('param')
    if (c.req.valid('json')?.sync) return c.json({ queued: false, ...(await svc.runActivationPipeline(id)) })
    try {
      const jobId = await svc.enqueue(JOBS.activationPipeline, { accountId: id }, { singletonKey: `activate:${id}` })
      return c.json({ queued: true, jobId })
    } catch {
      return c.json({ queued: false, ...(await svc.runActivationPipeline(id)) })
    }
  })
  .post('/:id/enroll', zValidator('param', idParam), zValidator('json', z.object({ campaignId: z.string().uuid(), contactId: z.string().uuid().optional(), sync: z.boolean().default(false) })), async (c) => {
    const { id } = c.req.valid('param')
    const b = c.req.valid('json')
    if (b.sync) return c.json({ queued: false, ...(await svc.enrollAccount({ accountId: id, campaignId: b.campaignId, contactId: b.contactId })) })
    try {
      const jobId = await svc.enqueue(JOBS.enroll, { accountId: id, campaignId: b.campaignId, contactId: b.contactId }, { singletonKey: `enroll:${id}:${b.campaignId}:${b.contactId ?? 'primary'}` })
      return c.json({ queued: true, jobId })
    } catch {
      return c.json({ queued: false, ...(await svc.enrollAccount({ accountId: id, campaignId: b.campaignId, contactId: b.contactId })) })
    }
  })
  .post('/:id/suppress', zValidator('param', idParam), zValidator('json', z.object({ reason: z.string().default('manual') })), async (c) => {
    await svc.suppressAccount(c.req.valid('param').id, c.req.valid('json').reason)
    return c.json({ ok: true })
  })
  .post('/:id/notes', zValidator('param', idParam), zValidator('json', z.object({ body: z.string().min(1), contactId: z.string().uuid().optional() })), async (c) => {
    const { id } = c.req.valid('param')
    const { id: ws, userId } = await svc.getWorkspace()
    const b = c.req.valid('json')
    const [n] = await getDb().insert(schema.notes).values({ workspaceId: ws, accountId: id, contactId: b.contactId ?? null, authorId: userId, body: b.body }).returning()
    await svc.logActivity({ accountId: id, contactId: b.contactId ?? null, type: 'note_added', title: 'Note added', description: b.body.slice(0, 200) })
    return c.json(n!, 201)
  })
  .post('/:id/signals', zValidator('param', idParam), zValidator('json', signalInputSchema.extend({ contactId: z.string().uuid().optional() })), async (c) => {
    const { id } = c.req.valid('param')
    const { contactId, ...input } = c.req.valid('json')
    const row = await svc.addSignal(id, { ...input, source: input.source || 'manual' }, { contactId })
    return c.json(row ?? { duplicate: true }, row ? 201 : 200)
  })
  .delete('/:id', zValidator('param', idParam), async (c) => {
    await getDb().delete(schema.accounts).where(eq(schema.accounts.id, c.req.valid('param').id))
    return c.json({ ok: true })
  })

export const contacts = new Hono()
  .get('/', zValidator('query', paging.extend({ accountId: z.string().uuid().optional(), role: z.string().optional() })), async (c) => {
    const q = c.req.valid('query')
    const { id: ws } = await svc.getWorkspace()
    const where = [eq(schema.contacts.workspaceId, ws)]
    if (q.accountId) where.push(eq(schema.contacts.accountId, q.accountId))
    if (q.role) where.push(eq(schema.contacts.committeeRole, q.role as never))
    if (q.q) where.push(or(ilike(schema.contacts.firstName, `%${q.q}%`), ilike(schema.contacts.lastName, `%${q.q}%`), ilike(schema.contacts.email, `%${q.q}%`), ilike(schema.contacts.title, `%${q.q}%`))!)
    const rows = await getDb().query.contacts.findMany({ where: and(...where), with: { account: { columns: { id: true, name: true, domain: true, state: true } } }, orderBy: [desc(schema.contacts.priority), desc(schema.contacts.createdAt)], limit: q.limit, offset: q.offset })
    return c.json({ items: rows })
  })
  .post('/', zValidator('json', z.object({ accountId: z.string().uuid(), firstName: z.string().optional(), lastName: z.string().optional(), title: z.string().optional(), email: z.string().email().optional(), linkedinUrl: z.string().url().optional(), persona: z.string().optional(), committeeRole: z.enum(COMMITTEE_ROLES).optional() })), async (c) => {
    const b = c.req.valid('json')
    const { id: ws } = await svc.getWorkspace()
    const [row] = await getDb().insert(schema.contacts).values({ ...b, email: b.email?.toLowerCase(), workspaceId: ws }).returning()
    await svc.logActivity({ accountId: b.accountId, contactId: row!.id, type: 'contact_discovered', title: `${[b.firstName, b.lastName].filter(Boolean).join(' ')} added manually` })
    return c.json(row!, 201)
  })
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ firstName: z.string().optional(), lastName: z.string().optional(), title: z.string().optional(), email: z.string().email().nullable().optional(), linkedinUrl: z.string().nullable().optional(), persona: z.string().nullable().optional(), committeeRole: z.enum(COMMITTEE_ROLES).nullable().optional(), isPrimary: z.boolean().optional(), priority: z.number().int().optional(), linkedinConnected: z.boolean().optional(), state: z.enum(['active', 'paused', 'suppressed', 'unsubscribed', 'bounced']).optional() })), async (c) => {
    const { id } = c.req.valid('param')
    const b = c.req.valid('json')
    const db = getDb()
    if (b.isPrimary) {
      const cur = await db.query.contacts.findFirst({ where: eq(schema.contacts.id, id) })
      if (cur) await db.update(schema.contacts).set({ isPrimary: false }).where(eq(schema.contacts.accountId, cur.accountId))
    }
    const [row] = await db.update(schema.contacts).set(b).where(eq(schema.contacts.id, id)).returning()
    if (!row) throw notFound('contact')
    if (b.linkedinConnected) {
      await svc.logActivity({ accountId: row.accountId, contactId: id, type: 'linkedin_connected', title: 'LinkedIn connection accepted', channel: 'linkedin' })
      await svc.addSignal(row.accountId, { type: 'linkedin_connected', source: 'linkedin', title: `${row.firstName ?? ''} accepted LinkedIn connection`, relevance: 1, confidence: 1, metadata: { external_id: `li:${id}` } }, { contactId: id })
    }
    return c.json(row)
  })
  .post('/:id/suppress', zValidator('param', idParam), zValidator('json', z.object({ reason: z.string().default('manual') })), async (c) => {
    const { id } = c.req.valid('param')
    const { id: ws } = await svc.getWorkspace()
    const db = getDb()
    const row = await db.query.contacts.findFirst({ where: eq(schema.contacts.id, id) })
    if (!row) throw notFound('contact')
    if (row.email) await db.insert(schema.suppressions).values({ workspaceId: ws, scope: 'email', value: row.email, reason: c.req.valid('json').reason }).onConflictDoNothing()
    await db.update(schema.contacts).set({ state: 'suppressed' }).where(eq(schema.contacts.id, id))
    await svc.stopEnrollmentsForContact(id, 'suppressed')
    return c.json({ ok: true })
  })
  .delete('/:id', zValidator('param', idParam), async (c) => {
    await getDb().delete(schema.contacts).where(eq(schema.contacts.id, c.req.valid('param').id))
    return c.json({ ok: true })
  })

export const icps = new Hono()
  .get('/', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const rows = await getDb().query.icps.findMany({ where: eq(schema.icps.workspaceId, ws), orderBy: desc(schema.icps.updatedAt), with: { accounts: { columns: { id: true } } } })
    return c.json(rows.map((r) => ({ ...r, accountCount: r.accounts.length, accounts: undefined })))
  })
  .post('/parse', zValidator('json', z.object({ text: z.string().min(3), existing: icpDefinitionSchema.optional() })), async (c) => {
    const out = await svc.runAndLog(icpAgent, c.req.valid('json'), { trigger: 'icp_parse' })
    return c.json({ name: out.name, summary: out.summary, assumptions: out.assumptions, definition: toIcpDefinition(out) })
  })
  .post('/', zValidator('json', z.object({ name: z.string().min(1), description: z.string().optional(), definition: icpDefinitionSchema })), async (c) => {
    const b = c.req.valid('json')
    const { id: ws } = await svc.getWorkspace()
    const db = getDb()
    const [row] = await db.insert(schema.icps).values({ ...b, workspaceId: ws }).returning()
    await db.insert(schema.icpVersions).values({ icpId: row!.id, version: 1, definition: b.definition, note: 'created' })
    return c.json(row!, 201)
  })
  .get('/:id', zValidator('param', idParam), async (c) => {
    const row = await getDb().query.icps.findFirst({ where: eq(schema.icps.id, c.req.valid('param').id), with: { versions: { orderBy: desc(schema.icpVersions.version) } } })
    if (!row) throw notFound('icp')
    return c.json(row)
  })
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ name: z.string().optional(), description: z.string().nullable().optional(), definition: icpDefinitionSchema.optional(), isActive: z.boolean().optional(), note: z.string().optional() })), async (c) => {
    const { id } = c.req.valid('param')
    const { note, ...b } = c.req.valid('json')
    const db = getDb()
    const cur = await db.query.icps.findFirst({ where: eq(schema.icps.id, id) })
    if (!cur) throw notFound('icp')
    const bump = !!b.definition && JSON.stringify(b.definition) !== JSON.stringify(cur.definition)
    const [row] = await db.update(schema.icps).set({ ...b, version: bump ? cur.version + 1 : cur.version }).where(eq(schema.icps.id, id)).returning()
    if (bump) await db.insert(schema.icpVersions).values({ icpId: id, version: cur.version + 1, definition: b.definition!, note: note ?? 'updated' })
    return c.json(row!)
  })
  .post('/:id/clone', zValidator('param', idParam), async (c) => {
    const db = getDb()
    const cur = await db.query.icps.findFirst({ where: eq(schema.icps.id, c.req.valid('param').id) })
    if (!cur) throw notFound('icp')
    const [row] = await db.insert(schema.icps).values({ workspaceId: cur.workspaceId, name: `${cur.name} (copy)`, description: cur.description, definition: cur.definition, isActive: false }).returning()
    await db.insert(schema.icpVersions).values({ icpId: row!.id, version: 1, definition: cur.definition, note: `cloned from ${cur.name}` })
    return c.json(row!, 201)
  })
  .post('/:id/preview', zValidator('param', idParam), async (c) => c.json(await svc.previewTam(c.req.valid('param').id)))
  .post('/:id/source', zValidator('param', idParam), zValidator('json', z.object({ pages: z.number().int().min(1).max(10).default(1), perPage: z.number().int().min(1).max(100).default(25), startPage: z.number().int().min(1).default(1), autoEnrich: z.boolean().default(true) }).optional()), async (c) => {
    const b = c.req.valid('json') ?? {}
    return c.json(await svc.sourceAccountsForIcp(c.req.valid('param').id, b))
  })
  .post('/:id/rescore', zValidator('param', idParam), async (c) => {
    const { id } = c.req.valid('param')
    const rows = await getDb().query.accounts.findMany({ where: eq(schema.accounts.icpId, id), columns: { id: true } })
    await svc.rescoreMany(rows.map((r) => r.id))
    return c.json({ rescored: rows.length })
  })
  .delete('/:id', zValidator('param', idParam), async (c) => {
    await getDb().delete(schema.icps).where(eq(schema.icps.id, c.req.valid('param').id))
    return c.json({ ok: true })
  })

export const signals = new Hono()
  .get('/', zValidator('query', z.object({ accountId: z.string().uuid().optional(), category: z.enum(SIGNAL_CATEGORIES).optional(), limit: z.coerce.number().int().max(500).default(100) })), async (c) => {
    const q = c.req.valid('query')
    return c.json(await svc.listSignals(q))
  })
  .get('/taxonomy', (c) => c.json(SIGNAL_TYPE_LIST))
  .get('/stats', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const rows = await getDb().select({ type: schema.signals.type, category: schema.signals.category, n: count(), last: sql<string>`max(${schema.signals.detectedAt})` }).from(schema.signals).where(eq(schema.signals.workspaceId, ws)).groupBy(schema.signals.type, schema.signals.category).orderBy(desc(count()))
    return c.json(rows.map((r) => ({ ...r, n: Number(r.n) })))
  })
  .delete('/:id', zValidator('param', idParam), async (c) => {
    const db = getDb()
    const s = await db.query.signals.findFirst({ where: eq(schema.signals.id, c.req.valid('param').id) })
    if (!s) throw notFound('signal')
    await db.delete(schema.signals).where(eq(schema.signals.id, s.id))
    await svc.rescoreAccount(s.accountId)
    return c.json({ ok: true })
  })

export const rules = new Hono()
  .get('/', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const rows = await getDb().query.signalRules.findMany({ where: eq(schema.signalRules.workspaceId, ws), orderBy: schema.signalRules.priority })
    return c.json(rows.map((r) => ({ ...r, summary: describeRule(r.conditions) })))
  })
  .post('/', zValidator('json', z.object({ name: z.string().min(1), description: z.string().optional(), conditions: activationRuleSchema, priority: z.number().int().default(100), tier: z.enum(['A', 'B']).default('B'), isActive: z.boolean().default(true) })), async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const [row] = await getDb().insert(schema.signalRules).values({ ...c.req.valid('json'), workspaceId: ws }).returning()
    return c.json(row!, 201)
  })
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ name: z.string().optional(), description: z.string().nullable().optional(), conditions: activationRuleSchema.optional(), priority: z.number().int().optional(), tier: z.enum(['A', 'B']).optional(), isActive: z.boolean().optional() })), async (c) => {
    const [row] = await getDb().update(schema.signalRules).set(c.req.valid('json')).where(eq(schema.signalRules.id, c.req.valid('param').id)).returning()
    if (!row) throw notFound('rule')
    return c.json(row)
  })
  .delete('/:id', zValidator('param', idParam), async (c) => {
    await getDb().delete(schema.signalRules).where(eq(schema.signalRules.id, c.req.valid('param').id))
    return c.json({ ok: true })
  })
  .post('/evaluate', async (c) => {
    const ids = await svc.accountsNeedingRescore(500)
    let activated = 0
    for (const id of ids) if (await svc.evaluateActivation(id)) activated++
    return c.json({ evaluated: ids.length, activated })
  })
