import { getDb, schema, eq, and, desc, inArray, gte, lte, sql, isNull } from '@gtmos/db'
import { POSITIVE_REPLY_CLASSES } from '@gtmos/shared'
import { summary } from './analytics'
import { getWorkspace } from './workspace'

export async function homePayload() {
  const { id: ws } = await getWorkspace()
  const db = getDb()
  const now = new Date()
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const endOfDay = new Date(startOfDay.getTime() + 86_400_000)
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000)
  const [month, week, positiveReplies, inboxNew, highIntent, newlyActivated, linkedinTasks, followUps, meetingsToday, mailboxes, recommendations, reviewTasks, recentActivity] = await Promise.all([
    summary('mtd'),
    summary('7d'),
    db.query.replies.findMany({ where: and(eq(schema.replies.workspaceId, ws), eq(schema.replies.status, 'new'), inArray(schema.replies.classification, POSITIVE_REPLY_CLASSES)), orderBy: desc(schema.replies.receivedAt), limit: 8, with: { contact: true, account: true } }),
    db.select({ n: sql<number>`count(*)` }).from(schema.replies).where(and(eq(schema.replies.workspaceId, ws), eq(schema.replies.status, 'new'))),
    db.query.accounts.findMany({ where: and(eq(schema.accounts.workspaceId, ws), inArray(schema.accounts.state, ['monitoring', 'activated', 'researched', 'ready', 'contacted', 'engaged', 'enriched'])), with: { score: true }, limit: 200 }),
    db.query.accounts.findMany({ where: and(eq(schema.accounts.workspaceId, ws), gte(schema.accounts.activatedAt, weekAgo)), orderBy: desc(schema.accounts.activatedAt), limit: 8, with: { score: true } }),
    db.query.tasks.findMany({ where: and(eq(schema.tasks.workspaceId, ws), eq(schema.tasks.status, 'open'), inArray(schema.tasks.type, ['linkedin_connect', 'linkedin_message', 'linkedin_research']), lte(schema.tasks.dueAt, endOfDay)), orderBy: schema.tasks.dueAt, limit: 50, with: { account: true, contact: true } }),
    db.query.tasks.findMany({ where: and(eq(schema.tasks.workspaceId, ws), eq(schema.tasks.status, 'open'), inArray(schema.tasks.type, ['follow_up', 'reply_to_prospect', 'call']), lte(schema.tasks.dueAt, endOfDay)), orderBy: schema.tasks.dueAt, limit: 20, with: { account: true, contact: true } }),
    db.query.meetings.findMany({ where: and(eq(schema.meetings.workspaceId, ws), gte(schema.meetings.scheduledAt, startOfDay), lte(schema.meetings.scheduledAt, endOfDay)), orderBy: schema.meetings.scheduledAt, with: { account: true, contact: true } }),
    db.query.mailboxes.findMany({ where: eq(schema.mailboxes.workspaceId, ws) }),
    db.query.recommendations.findMany({ where: and(eq(schema.recommendations.workspaceId, ws), eq(schema.recommendations.status, 'pending')), orderBy: desc(schema.recommendations.createdAt), limit: 5 }),
    db.query.tasks.findMany({ where: and(eq(schema.tasks.workspaceId, ws), eq(schema.tasks.status, 'open'), eq(schema.tasks.type, 'review_account')), orderBy: schema.tasks.dueAt, limit: 10, with: { account: true, contact: true } }),
    db.query.activities.findMany({ where: eq(schema.activities.workspaceId, ws), orderBy: desc(schema.activities.occurredAt), limit: 12, with: { account: { columns: { id: true, name: true } } } }),
  ])
  const hi = highIntent
    .filter((a) => (a.score?.opportunity ?? 0) >= 60 || (a.score?.velocity ?? 0) >= 10)
    .sort((a, b) => (b.score?.velocity ?? 0) * 2 + (b.score?.opportunity ?? 0) - ((a.score?.velocity ?? 0) * 2 + (a.score?.opportunity ?? 0)))
    .slice(0, 8)
  const warnings = mailboxes.filter((m) => m.healthScore < 70 || m.hasErrors || m.paused)
  return {
    kpis: {
      qualifiedMeetingsMonth: month.qualifiedMeetings, meetingsMonth: month.meetings, pipelineMonth: month.pipeline, pipelineWeek: week.pipeline, positiveRepliesMonth: month.positiveReplies,
      positiveRepliesWeek: week.positiveReplies, accountsActivatedWeek: week.accountsActivated, emailsSentWeek: week.emailsSent, totalAccounts: month.totalAccounts, highIntentCount: hi.length,
      linkedinTasks: linkedinTasks.length, followUpsDue: followUps.length, meetingsToday: meetingsToday.length, inboxNew: Number(inboxNew[0]?.n ?? 0), deliverabilityWarnings: warnings.length, recommendations: recommendations.length,
    },
    positiveReplies: positiveReplies.map((r) => ({ id: r.id, classification: r.classification, subject: r.subject, snippet: r.body.slice(0, 140), receivedAt: r.receivedAt, contact: r.contact ? `${r.contact.firstName ?? ''} ${r.contact.lastName ?? ''}`.trim() : r.fromEmail, account: r.account?.name ?? null, accountId: r.accountId })),
    highIntent: hi.map((a) => ({ id: a.id, name: a.name, domain: a.domain, state: a.state, opportunity: a.score?.opportunity ?? 0, velocity: a.score?.velocity ?? 0, fit: a.score?.fit ?? 0, whyNow: a.whyNow })),
    newlyActivated: newlyActivated.map((a) => ({ id: a.id, name: a.name, domain: a.domain, activatedAt: a.activatedAt, activatedBy: a.activatedBy, tier: a.tier, opportunity: a.score?.opportunity ?? 0, state: a.state })),
    linkedinTasks: linkedinTasks.map(taskDto),
    followUps: followUps.map(taskDto),
    reviewTasks: reviewTasks.map(taskDto),
    meetingsToday: meetingsToday.map((m) => ({ id: m.id, title: m.title, scheduledAt: m.scheduledAt, account: m.account.name, accountId: m.accountId, contact: m.contact ? `${m.contact.firstName ?? ''} ${m.contact.lastName ?? ''}`.trim() : null })),
    deliverability: warnings.map((m) => ({ id: m.id, email: m.email, healthScore: m.healthScore, warning: m.warning ?? (m.paused ? 'Paused' : 'Health below 70') })),
    recommendations: recommendations.map((r) => ({ id: r.id, title: r.title, observation: r.observation, recommendation: r.recommendation, impact: r.impact, kind: r.kind })),
    recentActivity: recentActivity.map((a) => ({ id: a.id, type: a.type, title: a.title, occurredAt: a.occurredAt, account: a.account?.name ?? null, accountId: a.accountId })),
  }
}

function taskDto(t: typeof schema.tasks.$inferSelect & { account: typeof schema.accounts.$inferSelect | null; contact: typeof schema.contacts.$inferSelect | null }) {
  return { id: t.id, type: t.type, title: t.title, priority: t.priority, dueAt: t.dueAt, account: t.account?.name ?? null, accountId: t.accountId, contact: t.contact ? `${t.contact.firstName ?? ''} ${t.contact.lastName ?? ''}`.trim() : null, contactId: t.contactId, linkedinUrl: t.contact?.linkedinUrl ?? null, suggestedCopy: t.suggestedCopy }
}

export const _unused = { isNull }
