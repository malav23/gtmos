import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { getDb, schema, eq, and, desc, inArray } from '@gtmos/db'
import { REPLY_CLASSES } from '@gtmos/shared'
import * as svc from '../services'
import { idParam, notFound } from './_util'

export const inbox = new Hono()
  .get('/', zValidator('query', z.object({ status: z.string().default('new'), classification: z.string().optional(), limit: z.coerce.number().int().max(500).default(100) })), async (c) => {
    const q = c.req.valid('query')
    const { id: ws } = await svc.getWorkspace()
    const where = [eq(schema.replies.workspaceId, ws)]
    if (q.status !== 'all') where.push(inArray(schema.replies.status, q.status.split(',') as never))
    if (q.classification) where.push(inArray(schema.replies.classification, q.classification.split(',') as never))
    const rows = await getDb().query.replies.findMany({ where: and(...where), with: { contact: true, account: { with: { score: true } }, campaign: { columns: { id: true, name: true } } }, orderBy: desc(schema.replies.receivedAt), limit: q.limit })
    return c.json(rows)
  })
  .get('/:id', zValidator('param', idParam), async (c) => {
    const { id } = c.req.valid('param')
    const db = getDb()
    const r = await db.query.replies.findFirst({ where: eq(schema.replies.id, id), with: { contact: true, account: { with: { score: true } }, campaign: true } })
    if (!r) throw notFound('reply')
    const thread = r.contactId ? await db.query.messages.findMany({ where: eq(schema.messages.contactId, r.contactId), orderBy: schema.messages.createdAt }) : []
    const otherReplies = r.contactId ? await db.query.replies.findMany({ where: eq(schema.replies.contactId, r.contactId), orderBy: schema.replies.receivedAt }) : [r]
    const tasks = await db.query.tasks.findMany({ where: eq(schema.tasks.replyId, id) })
    return c.json({ ...r, thread, otherReplies, tasks })
  })
  .post('/', zValidator('json', z.object({ contactId: z.string().uuid().optional(), accountId: z.string().uuid().optional(), email: z.string().email().optional(), channel: z.enum(['email', 'linkedin']).default('linkedin'), subject: z.string().nullable().default(null), body: z.string().min(1), receivedAt: z.coerce.date().optional() })), async (c) => {
    const b = c.req.valid('json')
    const row = await svc.ingestReply({ email: b.email ?? null, contactId: b.contactId, accountId: b.accountId, channel: b.channel, subject: b.subject, body: b.body, externalId: null, receivedAt: b.receivedAt ?? new Date() })
    return c.json(row, 201)
  })
  .post('/:id/classify', zValidator('param', idParam), async (c) => c.json(await svc.classifyReply(c.req.valid('param').id)))
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ status: z.enum(['new', 'handled', 'snoozed', 'archived']).optional(), classification: z.enum(REPLY_CLASSES).optional() })), async (c) => {
    const { id } = c.req.valid('param')
    const b = c.req.valid('json')
    const [row] = await getDb().update(schema.replies).set({ ...b, handledAt: b.status === 'handled' ? new Date() : undefined }).where(eq(schema.replies.id, id)).returning()
    if (!row) throw notFound('reply')
    return c.json(row)
  })
