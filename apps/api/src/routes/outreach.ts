import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { getDb, schema, eq, and, desc, inArray } from '@gtmos/db'
import { CAMPAIGN_STATUSES, TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES, campaignHypothesisSchema, sequenceStepSchema } from '@gtmos/shared'
import * as svc from '../services'
import { idParam, notFound } from './_util'

const variantSchema = z.object({ key: z.string(), dimension: z.enum(['pain', 'angle', 'proof', 'cta', 'structure', 'channel_order']), value: z.string(), weight: z.number().default(50) })

export const campaigns = new Hono()
  .get('/', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const rows = await getDb().query.campaigns.findMany({ where: eq(schema.campaigns.workspaceId, ws), orderBy: desc(schema.campaigns.updatedAt), with: { sequence: true, icp: { columns: { id: true, name: true } }, enrollments: { columns: { id: true, status: true } } } })
    return c.json(rows.map((r) => ({ ...r, enrollmentCounts: r.enrollments.reduce<Record<string, number>>((m, e) => ((m[e.status] = (m[e.status] ?? 0) + 1), m), {}), enrollments: undefined })))
  })
  .get('/manyreach', async (c) => {
    const mr = svc.getManyreach()
    if (!mr.configured) return c.json({ configured: false, campaigns: [] })
    const list = await mr.listCampaigns({ includeArchived: false })
    return c.json({ configured: true, campaigns: list.map((m) => ({ id: m.campaignID, name: m.name, status: m.campStatus, prospects: m.prospects, sents: m.sents, replies: m.replies, opens: m.opens, bounces: m.bounces, from: m.from, subject: m.subject })) })
  })
  .post('/', zValidator('json', z.object({ name: z.string().min(1), hypothesis: campaignHypothesisSchema, icpId: z.string().uuid().nullable().optional(), sequenceId: z.string().uuid().nullable().optional(), manyreachCampaignId: z.number().int().nullable().optional(), manyreachListId: z.number().int().nullable().optional(), tier: z.enum(['A', 'B']).default('B'), variants: z.array(variantSchema).default([]), status: z.enum(CAMPAIGN_STATUSES).default('draft') })), async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const b = c.req.valid('json')
    const seq = b.sequenceId ?? (await getDb().query.sequences.findFirst({ where: eq(schema.sequences.workspaceId, ws) }))?.id ?? null
    const [row] = await getDb().insert(schema.campaigns).values({ ...b, sequenceId: seq, workspaceId: ws }).returning()
    return c.json(row!, 201)
  })
  .get('/:id', zValidator('param', idParam), async (c) => {
    const row = await getDb().query.campaigns.findFirst({ where: eq(schema.campaigns.id, c.req.valid('param').id), with: { sequence: true, icp: true, enrollments: { with: { account: { columns: { id: true, name: true, domain: true, state: true } }, contact: true, messages: true }, orderBy: desc(schema.enrollments.createdAt) } } })
    if (!row) throw notFound('campaign')
    return c.json(row)
  })
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ name: z.string().optional(), hypothesis: campaignHypothesisSchema.optional(), icpId: z.string().uuid().nullable().optional(), sequenceId: z.string().uuid().nullable().optional(), manyreachCampaignId: z.number().int().nullable().optional(), manyreachListId: z.number().int().nullable().optional(), tier: z.enum(['A', 'B']).optional(), variants: z.array(variantSchema).optional(), status: z.enum(CAMPAIGN_STATUSES).optional() })), async (c) => {
    const [row] = await getDb().update(schema.campaigns).set(c.req.valid('json')).where(eq(schema.campaigns.id, c.req.valid('param').id)).returning()
    if (!row) throw notFound('campaign')
    return c.json(row)
  })
  .delete('/:id', zValidator('param', idParam), async (c) => {
    await getDb().delete(schema.campaigns).where(eq(schema.campaigns.id, c.req.valid('param').id))
    return c.json({ ok: true })
  })
  .post('/sync', async (c) => c.json(await svc.syncManyreach()))

export const sequences = new Hono()
  .get('/', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    return c.json(await getDb().query.sequences.findMany({ where: eq(schema.sequences.workspaceId, ws), orderBy: desc(schema.sequences.updatedAt) }))
  })
  .post('/', zValidator('json', z.object({ name: z.string().min(1), description: z.string().optional(), steps: z.array(sequenceStepSchema), stopOnReply: z.boolean().default(true), stopOnLinkedinAccept: z.boolean().default(true) })), async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const [row] = await getDb().insert(schema.sequences).values({ ...c.req.valid('json'), workspaceId: ws }).returning()
    return c.json(row!, 201)
  })
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ name: z.string().optional(), description: z.string().nullable().optional(), steps: z.array(sequenceStepSchema).optional(), stopOnReply: z.boolean().optional(), stopOnLinkedinAccept: z.boolean().optional() })), async (c) => {
    const [row] = await getDb().update(schema.sequences).set(c.req.valid('json')).where(eq(schema.sequences.id, c.req.valid('param').id)).returning()
    if (!row) throw notFound('sequence')
    return c.json(row)
  })
  .delete('/:id', zValidator('param', idParam), async (c) => {
    await getDb().delete(schema.sequences).where(eq(schema.sequences.id, c.req.valid('param').id))
    return c.json({ ok: true })
  })

export const enrollments = new Hono()
  .get('/', zValidator('query', z.object({ status: z.string().optional(), campaignId: z.string().uuid().optional(), limit: z.coerce.number().int().max(500).default(100) })), async (c) => {
    const q = c.req.valid('query')
    const { id: ws } = await svc.getWorkspace()
    const where = [eq(schema.enrollments.workspaceId, ws)]
    if (q.status) where.push(inArray(schema.enrollments.status, q.status.split(',') as never))
    if (q.campaignId) where.push(eq(schema.enrollments.campaignId, q.campaignId))
    return c.json(await getDb().query.enrollments.findMany({ where: and(...where), with: { account: { columns: { id: true, name: true, domain: true } }, contact: true, campaign: { columns: { id: true, name: true } }, messages: true }, orderBy: desc(schema.enrollments.createdAt), limit: q.limit }))
  })
  .post('/:id/approve', zValidator('param', idParam), async (c) => {
    const { id } = c.req.valid('param')
    const db = getDb()
    await db.update(schema.messages).set({ status: 'approved', qaVerdict: 'approve' }).where(and(eq(schema.messages.enrollmentId, id), inArray(schema.messages.status, ['draft'])))
    await db.update(schema.tasks).set({ status: 'done', completedAt: new Date(), outcome: 'approved' }).where(and(eq(schema.tasks.enrollmentId, id), eq(schema.tasks.type, 'review_account'), eq(schema.tasks.status, 'open')))
    return c.json(await svc.pushEnrollment(id))
  })
  .post('/:id/reject', zValidator('param', idParam), zValidator('json', z.object({ reason: z.string().default('rejected by operator') })), async (c) => {
    const { id } = c.req.valid('param')
    const db = getDb()
    await db.update(schema.enrollments).set({ status: 'rejected', stopReason: c.req.valid('json').reason }).where(eq(schema.enrollments.id, id))
    await db.update(schema.messages).set({ status: 'rejected' }).where(eq(schema.messages.enrollmentId, id))
    await db.update(schema.tasks).set({ status: 'done', completedAt: new Date(), outcome: 'rejected' }).where(and(eq(schema.tasks.enrollmentId, id), eq(schema.tasks.status, 'open')))
    return c.json({ ok: true })
  })
  .post('/:id/stop', zValidator('param', idParam), zValidator('json', z.object({ reason: z.string().default('stopped by operator') })), async (c) => {
    const e = await getDb().query.enrollments.findFirst({ where: eq(schema.enrollments.id, c.req.valid('param').id) })
    if (!e) throw notFound('enrollment')
    await svc.stopEnrollmentsForContact(e.contactId, c.req.valid('json').reason)
    return c.json({ ok: true })
  })

export const messages = new Hono()
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ subject: z.string().nullable().optional(), body: z.string().optional() })), async (c) => {
    const [row] = await getDb().update(schema.messages).set(c.req.valid('json')).where(eq(schema.messages.id, c.req.valid('param').id)).returning()
    if (!row) throw notFound('message')
    return c.json(row)
  })

export const tasks = new Hono()
  .get('/', zValidator('query', z.object({ status: z.string().optional(), type: z.string().optional(), accountId: z.string().uuid().optional(), limit: z.coerce.number().int().max(500).default(200) })), async (c) => {
    const q = c.req.valid('query')
    const { id: ws } = await svc.getWorkspace()
    const where = [eq(schema.tasks.workspaceId, ws)]
    if (q.status) where.push(inArray(schema.tasks.status, q.status.split(',') as never))
    if (q.type) where.push(inArray(schema.tasks.type, q.type.split(',') as never))
    if (q.accountId) where.push(eq(schema.tasks.accountId, q.accountId))
    return c.json(await getDb().query.tasks.findMany({ where: and(...where), with: { account: { columns: { id: true, name: true, domain: true } }, contact: true }, orderBy: [schema.tasks.dueAt, desc(schema.tasks.createdAt)], limit: q.limit }))
  })
  .post('/', zValidator('json', z.object({ accountId: z.string().uuid().optional(), contactId: z.string().uuid().optional(), type: z.enum(TASK_TYPES), title: z.string().min(1), description: z.string().optional(), priority: z.enum(TASK_PRIORITIES).default('medium'), dueAt: z.coerce.date().optional(), suggestedCopy: z.string().optional() })), async (c) => {
    const { id: ws } = await svc.getWorkspace()
    const [row] = await getDb().insert(schema.tasks).values({ ...c.req.valid('json'), workspaceId: ws, sourceEvent: 'manual' }).returning()
    if (row?.accountId) await svc.logActivity({ accountId: row.accountId, contactId: row.contactId, type: 'task_created', title: row.title })
    return c.json(row!, 201)
  })
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ status: z.enum(TASK_STATUSES).optional(), outcome: z.string().nullable().optional(), priority: z.enum(TASK_PRIORITIES).optional(), dueAt: z.coerce.date().nullable().optional(), title: z.string().optional(), description: z.string().nullable().optional(), suggestedCopy: z.string().nullable().optional() })), async (c) => {
    const { id } = c.req.valid('param')
    const b = c.req.valid('json')
    const db = getDb()
    const before = await db.query.tasks.findFirst({ where: eq(schema.tasks.id, id) })
    if (!before) throw notFound('task')
    const [row] = await db.update(schema.tasks).set({ ...b, completedAt: b.status === 'done' ? new Date() : undefined }).where(eq(schema.tasks.id, id)).returning()
    if (b.status === 'done' && before.status !== 'done' && row?.accountId) {
      const liType = row.type === 'linkedin_connect' ? 'linkedin_connect_sent' : row.type === 'linkedin_message' ? 'linkedin_message_sent' : 'task_completed'
      await svc.logActivity({ accountId: row.accountId, contactId: row.contactId, type: liType, title: `${row.title}${b.outcome ? ` — ${b.outcome}` : ''}`, channel: row.type.startsWith('linkedin') ? 'linkedin' : null })
      if (row.contactId && row.type.startsWith('linkedin')) await db.update(schema.contacts).set({ lastContactedAt: new Date() }).where(eq(schema.contacts.id, row.contactId))
      if (b.outcome === 'replied' && row.contactId && row.accountId) {
        await svc.addSignal(row.accountId, { type: 'linkedin_replied', source: 'linkedin', title: 'LinkedIn reply', relevance: 1, confidence: 1, metadata: { external_id: `li-reply:${id}` } }, { contactId: row.contactId })
      }
    }
    return c.json(row!)
  })
  .post('/:id/draft', zValidator('param', idParam), async (c) => c.json(await svc.draftTaskCopy(c.req.valid('param').id)))
  .delete('/:id', zValidator('param', idParam), async (c) => {
    await getDb().delete(schema.tasks).where(eq(schema.tasks.id, c.req.valid('param').id))
    return c.json({ ok: true })
  })
