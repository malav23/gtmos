import { getDb, schema, eq, and, desc, inArray, gte, isNull } from '@gtmos/db'
import { replyAgent } from '@gtmos/agents'
import { campaignHealth, senderHealthScore, type MrMessage } from '@gtmos/integrations'
import { POSITIVE_REPLY_CLASSES, type ReplyClass } from '@gtmos/shared'
import { emit, logActivity } from './activity'
import { advanceAccount } from './accounts'
import { runAndLog } from './agent-runner'
import { getManyreach } from './clients'
import { addSignal } from './signals'
import { stopEnrollmentsForContact } from './outreach'
import { getSettings, getWorkspace } from './workspace'

export interface InboundReply {
  email: string | null
  fromEmail?: string | null
  manyreachCampaignId?: number | null
  subject: string | null
  body: string
  externalId: string | null
  receivedAt: Date
  channel?: 'email' | 'linkedin'
  raw?: Record<string, unknown>
  accountId?: string
  contactId?: string
}

export async function ingestReply(r: InboundReply, opts: { classify?: boolean } = {}) {
  const db = getDb()
  const { id: workspaceId } = await getWorkspace()
  const contact = r.contactId
    ? await db.query.contacts.findFirst({ where: eq(schema.contacts.id, r.contactId) })
    : r.email
      ? await db.query.contacts.findFirst({ where: and(eq(schema.contacts.workspaceId, workspaceId), eq(schema.contacts.email, r.email.toLowerCase())) })
      : null
  const accountId = r.accountId ?? contact?.accountId ?? null
  const campaign = r.manyreachCampaignId ? await db.query.campaigns.findFirst({ where: eq(schema.campaigns.manyreachCampaignId, r.manyreachCampaignId) }) : null
  const externalId = r.externalId ?? `${r.channel ?? 'email'}:${r.email ?? 'unknown'}:${r.receivedAt.toISOString()}`
  const [row] = await db
    .insert(schema.replies)
    .values({
      workspaceId, accountId, contactId: contact?.id ?? null, campaignId: campaign?.id ?? null, channel: r.channel ?? 'email', fromEmail: r.fromEmail ?? r.email, subject: r.subject, body: r.body, externalId,
      threadKey: contact ? `${contact.id}:${r.channel ?? 'email'}` : r.email ?? externalId, receivedAt: r.receivedAt, raw: r.raw ?? {},
    })
    .onConflictDoNothing({ target: [schema.replies.workspaceId, schema.replies.externalId] })
    .returning()
  if (!row) return null
  if (accountId) {
    await logActivity({ accountId, contactId: contact?.id ?? null, type: r.channel === 'linkedin' ? 'linkedin_replied' : 'email_replied', title: `Reply from ${[contact?.firstName, contact?.lastName].filter(Boolean).join(' ') || r.email}`, description: r.body.slice(0, 200), channel: r.channel ?? 'email', metadata: { replyId: row.id }, occurredAt: r.receivedAt })
    await emit('email.replied', 'reply', row.id, { accountId, contactId: contact?.id ?? null })
    await db.update(schema.messages).set({ status: 'replied' }).where(and(eq(schema.messages.accountId, accountId), contact ? eq(schema.messages.contactId, contact.id) : isNull(schema.messages.contactId), inArray(schema.messages.status, ['queued', 'sent', 'delivered'])))
  }
  if (opts.classify !== false) {
    try {
      await classifyReply(row.id)
    } catch (e) {
      console.error('classify failed', (e as Error).message)
    }
  }
  return db.query.replies.findFirst({ where: eq(schema.replies.id, row.id) })
}

export async function classifyReply(replyId: string) {
  const db = getDb()
  const settings = await getSettings()
  const reply = await db.query.replies.findFirst({ where: eq(schema.replies.id, replyId), with: { contact: true, account: true } })
  if (!reply) throw new Error('reply not found')
  const last = reply.contactId ? await db.query.messages.findFirst({ where: and(eq(schema.messages.contactId, reply.contactId), inArray(schema.messages.status, ['queued', 'sent', 'delivered', 'replied'])), orderBy: desc(schema.messages.createdAt) }) : null
  const result = await runAndLog(
    replyAgent,
    {
      reply: { subject: reply.subject, body: reply.body, from: reply.fromEmail, channel: reply.channel },
      contact: reply.contact ? { name: [reply.contact.firstName, reply.contact.lastName].filter(Boolean).join(' ') || null, title: reply.contact.title } : null,
      account: reply.account ? { name: reply.account.name } : null,
      lastMessage: last ? { subject: last.subject, body: last.body } : null,
      offer: { product: settings.offer.product, valueProposition: settings.offer.valueProposition, senderName: settings.offer.senderName },
    },
    { accountId: reply.accountId, contactId: reply.contactId, trigger: 'reply' },
  )
  await db.update(schema.replies).set({ classification: result.classification, classificationResult: result, confidence: result.confidence }).where(eq(schema.replies.id, replyId))
  await applyClassification(replyId, result.classification)
  await emit('reply.classified', 'reply', replyId, { classification: result.classification, accountId: reply.accountId })
  return result
}

async function applyClassification(replyId: string, cls: ReplyClass) {
  const db = getDb()
  const { id: workspaceId } = await getWorkspace()
  const reply = await db.query.replies.findFirst({ where: eq(schema.replies.id, replyId), with: { contact: true, account: true } })
  if (!reply) return
  const accountId = reply.accountId
  const contactId = reply.contactId
  const who = [reply.contact?.firstName, reply.contact?.lastName].filter(Boolean).join(' ') || reply.fromEmail || 'prospect'
  const summary = reply.classificationResult?.summary ?? ''
  if (accountId) await logActivity({ accountId, contactId, type: 'reply_classified', title: `Reply classified: ${cls}`, description: summary, metadata: { replyId, classification: cls } })

  const task = (type: (typeof schema.tasks.$inferInsert)['type'], title: string, priority: (typeof schema.tasks.$inferInsert)['priority'], dueHours: number, suggestedCopy?: string | null) =>
    db.insert(schema.tasks).values({ workspaceId, accountId, contactId, replyId, type, title, priority, dueAt: new Date(Date.now() + dueHours * 3_600_000), sourceEvent: `reply.${cls}`, suggestedCopy: suggestedCopy ?? null })

  if (POSITIVE_REPLY_CLASSES.includes(cls)) {
    if (contactId) await stopEnrollmentsForContact(contactId, `positive reply (${cls})`)
    if (accountId) {
      await addSignal(accountId, { type: cls === 'referral' ? 'referral' : 'positive_reply', source: 'inbox', title: `${cls.replace('_', ' ')} from ${who}`, relevance: 1, confidence: 0.95, metadata: { replyId, external_id: replyId } }, { contactId })
      await advanceAccount(accountId, 'engaged', `${cls} reply`)
    }
    await task('reply_to_prospect', `Reply to ${who} — ${cls.replace('_', ' ')}`, 'urgent', 4, reply.classificationResult?.suggested_reply)
    if (cls === 'meeting_request') await task('prepare_meeting', `Propose times to ${who}`, 'high', 8)
    return
  }
  switch (cls) {
    case 'question':
    case 'send_info':
    case 'not_now':
      if (contactId) await stopEnrollmentsForContact(contactId, `reply (${cls})`, { pauseOnly: true })
      if (accountId) await advanceAccount(accountId, 'engaged', `${cls} reply`)
      await task('reply_to_prospect', `Reply to ${who} — ${cls.replace('_', ' ')}`, 'high', 12, reply.classificationResult?.suggested_reply)
      if (cls === 'not_now') await task('follow_up', `Follow up with ${who} (asked for later)`, 'low', 24 * 45)
      break
    case 'wrong_person':
      if (contactId) await stopEnrollmentsForContact(contactId, 'wrong person')
      await task('research', `Find the right persona at ${reply.account?.name ?? 'account'}`, 'medium', 48, reply.classificationResult?.suggested_reply)
      break
    case 'not_interested':
    case 'already_solved':
      if (contactId) await stopEnrollmentsForContact(contactId, cls)
      if (accountId) {
        await addSignal(accountId, { type: 'negative_reply', source: 'inbox', title: `${cls.replace('_', ' ')} — ${who}`, relevance: 1, confidence: 0.9, metadata: { replyId, external_id: replyId } }, { contactId })
        const acc = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) })
        if (acc && ['contacted', 'engaged', 'ready'].includes(acc.state)) await db.update(schema.accounts).set({ state: 'nurture' }).where(eq(schema.accounts.id, accountId))
      }
      break
    case 'unsubscribe':
      if (contactId) {
        await stopEnrollmentsForContact(contactId, 'unsubscribed')
        await db.update(schema.contacts).set({ state: 'unsubscribed' }).where(eq(schema.contacts.id, contactId))
      }
      if (reply.contact?.email) await db.insert(schema.suppressions).values({ workspaceId, scope: 'email', value: reply.contact.email, reason: 'unsubscribe reply' }).onConflictDoNothing()
      if (accountId) await addSignal(accountId, { type: 'unsubscribe', source: 'inbox', title: `Unsubscribe — ${who}`, relevance: 1, confidence: 1, metadata: { replyId, external_id: replyId } }, { contactId })
      await db.update(schema.replies).set({ status: 'handled', handledAt: new Date() }).where(eq(schema.replies.id, replyId))
      break
    case 'bounce':
      if (contactId) {
        await stopEnrollmentsForContact(contactId, 'bounced')
        await db.update(schema.contacts).set({ state: 'bounced', emailStatus: 'invalid' }).where(eq(schema.contacts.id, contactId))
      }
      if (reply.contact?.email) await db.insert(schema.suppressions).values({ workspaceId, scope: 'email', value: reply.contact.email, reason: 'bounce' }).onConflictDoNothing()
      await db.update(schema.replies).set({ status: 'handled', handledAt: new Date() }).where(eq(schema.replies.id, replyId))
      break
    case 'ooo':
      if (contactId) await stopEnrollmentsForContact(contactId, 'out of office', { pauseOnly: true })
      await task('follow_up', `Resume outreach to ${who} (was OOO)`, 'low', 24 * 7)
      await db.update(schema.replies).set({ status: 'handled', handledAt: new Date() }).where(eq(schema.replies.id, replyId))
      break
    case 'auto_reply':
      await db.update(schema.replies).set({ status: 'archived', handledAt: new Date() }).where(eq(schema.replies.id, replyId))
      break
  }
}

/** Pull campaign stats, senders and prospect statuses from Manyreach. Detects new replies via message history. */
export async function syncManyreach() {
  const db = getDb()
  const { id: workspaceId } = await getWorkspace()
  const mr = getManyreach()
  if (!mr.configured) return { error: 'Manyreach not configured' }
  const out = { campaigns: 0, mailboxes: 0, prospectsChecked: 0, statusUpdates: 0, repliesIngested: 0, errors: [] as string[] }

  // 1) campaigns → stats
  const mrCampaigns = await mr.listCampaigns({ includeArchived: true }).catch((e) => {
    out.errors.push(`campaigns: ${(e as Error).message}`)
    return []
  })
  const local = await db.query.campaigns.findMany({ where: eq(schema.campaigns.workspaceId, workspaceId) })
  for (const c of local) {
    const m = mrCampaigns.find((x) => x.campaignID === c.manyreachCampaignId)
    if (!m) continue
    await db.update(schema.campaigns).set({ stats: { ...c.stats, sent: m.sents, opened: m.opens, clicked: m.clicks, replied: m.replies, bounced: m.bounces, syncedAt: new Date().toISOString() }, status: m.campStatus === 'running' ? 'active' : m.campStatus === 'paused' ? 'paused' : m.campStatus === 'completed' ? 'completed' : m.campStatus === 'archived' ? 'archived' : c.status }).where(eq(schema.campaigns.id, c.id))
    out.campaigns++
  }

  // 2) senders → mailboxes
  const senders = await mr.senders().catch((e) => {
    out.errors.push(`senders: ${(e as Error).message}`)
    return []
  })
  for (const s of senders) {
    const health = senderHealthScore(s)
    await db
      .insert(schema.mailboxes)
      .values({ workspaceId, email: s.email, displayName: s.getFullName ?? null, provider: s.defaultSendingService ?? null, manyreachSenderId: s.senderID, dailyCap: s.dailyLimit, healthScore: health, hasErrors: s.hasErrors, activeCampaigns: (s.getActiveCampaigns as number[]) ?? [], warning: s.hasErrors ? 'Sender reports errors in Manyreach' : null })
      .onConflictDoUpdate({ target: [schema.mailboxes.workspaceId, schema.mailboxes.email], set: { displayName: s.getFullName ?? null, provider: s.defaultSendingService ?? null, manyreachSenderId: s.senderID, dailyCap: s.dailyLimit, healthScore: health, hasErrors: s.hasErrors, activeCampaigns: (s.getActiveCampaigns as number[]) ?? [], warning: s.hasErrors ? 'Sender reports errors in Manyreach' : null } })
    out.mailboxes++
  }

  // 3) active enrollments → prospect statuses + replies
  const active = await db.query.enrollments.findMany({ where: and(eq(schema.enrollments.workspaceId, workspaceId), inArray(schema.enrollments.status, ['active', 'paused'])), with: { campaign: true, contact: true, messages: true } })
  const byCampaign = new Map<number, typeof active>()
  for (const e of active) if (e.campaign.manyreachCampaignId) byCampaign.set(e.campaign.manyreachCampaignId, [...(byCampaign.get(e.campaign.manyreachCampaignId) ?? []), e])
  for (const [mrId, enrollments] of byCampaign) {
    const prospects = await mr.campaignProspects(mrId).catch((e) => {
      out.errors.push(`prospects ${mrId}: ${(e as Error).message}`)
      return []
    })
    for (const e of enrollments) {
      const p = prospects.find((x) => x.email?.toLowerCase() === e.contact.email?.toLowerCase())
      if (!p) continue
      out.prospectsChecked++
      const msg = e.messages.find((m) => m.channel === 'email' && m.stepPosition === 1)
      const existingTypes = new Set((await db.query.activities.findMany({ where: and(eq(schema.activities.accountId, e.accountId), eq(schema.activities.contactId, e.contactId)), columns: { type: true } })).map((a) => a.type))
      const mark = async (type: string, title: string, at: string | null, status?: (typeof schema.messages.$inferInsert)['status'], signal?: string) => {
        if (existingTypes.has(type)) return
        await logActivity({ accountId: e.accountId, contactId: e.contactId, type, title, channel: 'email', occurredAt: at ? new Date(at) : new Date(), metadata: { manyreachEmailId: p.emailID } })
        if (msg && status) await db.update(schema.messages).set({ status, sentAt: status === 'sent' ? new Date(at ?? Date.now()) : undefined, externalId: String(p.emailID) }).where(eq(schema.messages.id, msg.id))
        if (signal) await addSignal(e.accountId, { type: signal, source: 'manyreach', title, relevance: 1, confidence: 1, metadata: { external_id: `${p.emailID}:${signal}` } }, { contactId: e.contactId, rescore: false })
        out.statusUpdates++
      }
      if (p.sent) await mark('email_sent', `Email 1 sent (${e.campaign.name})`, p.dateSentInitial, 'sent', 'email_delivered')
      if (p.opened) await mark('email_opened', 'Email opened', null, undefined, 'email_opened')
      if (p.clicked) await mark('email_clicked', 'Link clicked', null, undefined, 'email_clicked')
      if (p.bounced) {
        await mark('email_bounced', `Bounced: ${p.bounceDescription ?? ''}`, null, 'bounced')
        await ingestReply({ email: e.contact.email, subject: 'Bounce', body: `Delivery failed: ${p.bounceDescription ?? 'undeliverable'}`, externalId: `bounce:${p.emailID}`, receivedAt: new Date(), manyreachCampaignId: mrId, contactId: e.contactId, accountId: e.accountId })
        out.repliesIngested++
      }
      if (p.replied && e.contact.email) {
        const known = await db.query.replies.findFirst({ where: and(eq(schema.replies.contactId, e.contactId), gte(schema.replies.receivedAt, e.enrolledAt ?? e.createdAt)) })
        if (!known) {
          const hist = await mr.messageHistory(e.contact.email, { startTime: e.enrolledAt ?? e.createdAt }).catch(() => null)
          const list: MrMessage[] = Array.isArray(hist) ? hist : ((hist as { messages?: MrMessage[] } | null)?.messages ?? [])
          const received = list.filter((m) => String(m.direction ?? m.type ?? '').toLowerCase().includes('rec') || String(m.from ?? '').toLowerCase() === e.contact.email!.toLowerCase())
          for (const m of received) {
            await ingestReply({ email: e.contact.email, fromEmail: (m.from as string) ?? e.contact.email, subject: (m.subject as string) ?? null, body: (m.bodyText as string) ?? (m.body as string) ?? '(empty)', externalId: m.id != null ? String(m.id) : `hist:${p.emailID}:${m.dateReceived ?? m.date}`, receivedAt: new Date((m.dateReceived as string) ?? (m.date as string) ?? Date.now()), manyreachCampaignId: mrId, contactId: e.contactId, accountId: e.accountId, raw: m as Record<string, unknown> })
            out.repliesIngested++
          }
          if (!received.length) {
            await ingestReply({ email: e.contact.email, subject: '(reply detected by Manyreach)', body: p.autoReply ? `Auto reply: ${p.autoReply}` : 'Manyreach reports a reply for this prospect. Open Manyreach to read it.', externalId: `replied:${p.emailID}`, receivedAt: new Date(), manyreachCampaignId: mrId, contactId: e.contactId, accountId: e.accountId }, { classify: !!p.autoReply })
            out.repliesIngested++
          }
        }
      }
    }
  }
  return out
}

export { campaignHealth }
