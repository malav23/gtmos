import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { getDb, schema, eq, and, desc } from '@gtmos/db'
import { MEETING_STATUSES, OPPORTUNITY_STAGES } from '@gtmos/shared'
import * as svc from '../services'
import { idParam, notFound } from './_util'

export const meetings = new Hono()
  .get('/', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    return c.json(await getDb().query.meetings.findMany({ where: eq(schema.meetings.workspaceId, ws), with: { account: { columns: { id: true, name: true, domain: true } }, contact: true, campaign: { columns: { id: true, name: true } }, opportunity: true }, orderBy: desc(schema.meetings.scheduledAt) }))
  })
  .post('/', zValidator('json', z.object({ accountId: z.string().uuid(), contactId: z.string().uuid().optional(), campaignId: z.string().uuid().optional(), title: z.string().min(1), scheduledAt: z.coerce.date(), notes: z.string().optional(), estimatedValue: z.number().optional(), replyId: z.string().uuid().optional() })), async (c) => {
    const b = c.req.valid('json')
    const { id: ws } = await svc.getWorkspace()
    const db = getDb()
    const topSignal = await db.query.signals.findFirst({ where: and(eq(schema.signals.accountId, b.accountId), eq(schema.signals.isNegative, false)), orderBy: desc(schema.signals.scoreImpact) })
    const enrollment = await db.query.enrollments.findFirst({ where: eq(schema.enrollments.accountId, b.accountId), orderBy: desc(schema.enrollments.createdAt) })
    const [m] = await db.insert(schema.meetings).values({ ...b, workspaceId: ws, campaignId: b.campaignId ?? enrollment?.campaignId ?? null, sourceSignalId: topSignal?.id ?? null, sourceSignalType: topSignal?.type ?? null }).returning()
    await svc.logActivity({ accountId: b.accountId, contactId: b.contactId ?? null, type: 'meeting_booked', title: `Meeting booked: ${b.title}`, metadata: { meetingId: m!.id } })
    await svc.addSignal(b.accountId, { type: 'meeting_booked', source: 'crm', title: `Meeting booked: ${b.title}`, relevance: 1, confidence: 1, metadata: { external_id: `meeting:${m!.id}` } }, { contactId: b.contactId ?? null })
    await svc.advanceAccount(b.accountId, 'meeting', 'meeting booked')
    await svc.emit('meeting.booked', 'meeting', m!.id, { accountId: b.accountId })
    if (b.replyId) await db.update(schema.replies).set({ status: 'handled', handledAt: new Date() }).where(eq(schema.replies.id, b.replyId))
    return c.json(m!, 201)
  })
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ title: z.string().optional(), scheduledAt: z.coerce.date().optional(), status: z.enum(MEETING_STATUSES).optional(), notes: z.string().nullable().optional(), nextStep: z.string().nullable().optional(), estimatedValue: z.number().nullable().optional() })), async (c) => {
    const [row] = await getDb().update(schema.meetings).set(c.req.valid('json')).where(eq(schema.meetings.id, c.req.valid('param').id)).returning()
    if (!row) throw notFound('meeting')
    return c.json(row)
  })
  .post('/:id/qualify', zValidator('param', idParam), zValidator('json', z.object({ qualified: z.boolean(), notes: z.string().optional(), nextStep: z.string().optional(), createOpportunity: z.boolean().default(true), value: z.number().optional(), opportunityName: z.string().optional() })), async (c) => {
    const { id } = c.req.valid('param')
    const b = c.req.valid('json')
    const db = getDb()
    const m = await db.query.meetings.findFirst({ where: eq(schema.meetings.id, id), with: { account: true } })
    if (!m) throw notFound('meeting')
    let opportunityId = m.opportunityId
    if (b.qualified && b.createOpportunity && !opportunityId) {
      const [o] = await db.insert(schema.opportunities).values({ workspaceId: m.workspaceId, accountId: m.accountId, name: b.opportunityName ?? `${m.account.name} — ${m.title}`, stage: 'qualified', value: b.value ?? m.estimatedValue ?? m.account.potentialValue ?? 0, sourceCampaignId: m.campaignId, sourceSignalId: m.sourceSignalId, sourceSignalType: m.sourceSignalType }).returning()
      opportunityId = o!.id
      await svc.logActivity({ accountId: m.accountId, type: 'opportunity_created', title: `Opportunity created: ${o!.name}`, metadata: { opportunityId, value: o!.value } })
      await svc.emit('opportunity.created', 'opportunity', opportunityId, { accountId: m.accountId })
      await svc.advanceAccount(m.accountId, 'opportunity', 'qualified meeting')
    }
    const [row] = await db.update(schema.meetings).set({ qualified: b.qualified, status: 'completed', notes: b.notes ?? m.notes, nextStep: b.nextStep ?? m.nextStep, opportunityId, estimatedValue: b.value ?? m.estimatedValue }).where(eq(schema.meetings.id, id)).returning()
    await svc.logActivity({ accountId: m.accountId, contactId: m.contactId, type: 'meeting_qualified', title: b.qualified ? `Meeting qualified: ${m.title}` : `Meeting not qualified: ${m.title}`, description: b.notes ?? null })
    await svc.emit('meeting.qualified', 'meeting', id, { qualified: b.qualified })
    if (!b.qualified) await svc.advanceAccount(m.accountId, 'qualified').catch(() => {})
    return c.json(row!)
  })
  .delete('/:id', zValidator('param', idParam), async (c) => {
    await getDb().delete(schema.meetings).where(eq(schema.meetings.id, c.req.valid('param').id))
    return c.json({ ok: true })
  })

export const opportunities = new Hono()
  .get('/', async (c) => {
    const { id: ws } = await svc.getWorkspace()
    return c.json(await getDb().query.opportunities.findMany({ where: eq(schema.opportunities.workspaceId, ws), with: { account: { columns: { id: true, name: true, domain: true }, with: { score: true } }, campaign: { columns: { id: true, name: true } } }, orderBy: desc(schema.opportunities.updatedAt) }))
  })
  .post('/', zValidator('json', z.object({ accountId: z.string().uuid(), name: z.string().min(1), stage: z.enum(OPPORTUNITY_STAGES).default('qualified'), value: z.number().default(0), probability: z.number().int().min(0).max(100).optional(), closeDate: z.coerce.date().optional(), notes: z.string().optional() })), async (c) => {
    const b = c.req.valid('json')
    const { id: ws } = await svc.getWorkspace()
    const [o] = await getDb().insert(schema.opportunities).values({ ...b, workspaceId: ws }).returning()
    await svc.logActivity({ accountId: b.accountId, type: 'opportunity_created', title: `Opportunity created: ${b.name}`, metadata: { opportunityId: o!.id, value: b.value } })
    await svc.advanceAccount(b.accountId, 'opportunity')
    return c.json(o!, 201)
  })
  .patch('/:id', zValidator('param', idParam), zValidator('json', z.object({ name: z.string().optional(), stage: z.enum(OPPORTUNITY_STAGES).optional(), value: z.number().optional(), probability: z.number().int().min(0).max(100).optional(), closeDate: z.coerce.date().nullable().optional(), notes: z.string().nullable().optional() })), async (c) => {
    const { id } = c.req.valid('param')
    const b = c.req.valid('json')
    const db = getDb()
    const before = await db.query.opportunities.findFirst({ where: eq(schema.opportunities.id, id) })
    if (!before) throw notFound('opportunity')
    const closed = b.stage === 'won' || b.stage === 'lost'
    const [row] = await db.update(schema.opportunities).set({ ...b, closedAt: closed ? new Date() : before.closedAt, probability: b.probability ?? (b.stage ? stageProb(b.stage) : before.probability) }).where(eq(schema.opportunities.id, id)).returning()
    if (b.stage && b.stage !== before.stage) {
      await svc.logActivity({ accountId: before.accountId, type: 'opportunity_stage_changed', title: `${before.name}: ${before.stage} → ${b.stage}`, metadata: { opportunityId: id } })
      await svc.emit('opportunity.stage_changed', 'opportunity', id, { from: before.stage, to: b.stage })
      if (b.stage === 'won') await svc.transitionAccount(before.accountId, 'customer', 'opportunity won').catch(() => {})
      if (b.stage === 'lost') await svc.transitionAccount(before.accountId, 'lost', 'opportunity lost').catch(() => {})
    }
    return c.json(row!)
  })
  .delete('/:id', zValidator('param', idParam), async (c) => {
    await getDb().delete(schema.opportunities).where(eq(schema.opportunities.id, c.req.valid('param').id))
    return c.json({ ok: true })
  })

function stageProb(stage: string) {
  return { qualified: 20, discovery: 35, solution: 50, proposal: 65, negotiation: 80, won: 100, lost: 0 }[stage] ?? 20
}
