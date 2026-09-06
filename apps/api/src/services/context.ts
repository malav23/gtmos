import { getDb, schema, eq, desc, and, inArray, gte } from '@gtmos/db'
import type { AccountContext } from '@gtmos/agents'
import { getSettings } from './workspace'

export async function buildAccountContext(accountId: string): Promise<AccountContext & { accountRow: typeof schema.accounts.$inferSelect; contactsRows: (typeof schema.contacts.$inferSelect)[] }> {
  const db = getDb()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId), with: { icp: true, score: true } })
  if (!account) throw new Error('account not found')
  const settings = await getSettings()
  const [signals, contacts, outreach] = await Promise.all([
    db.query.signals.findMany({ where: eq(schema.signals.accountId, accountId), orderBy: desc(schema.signals.detectedAt), limit: 15 }),
    db.query.contacts.findMany({ where: eq(schema.contacts.accountId, accountId), orderBy: desc(schema.contacts.priority) }),
    db.query.activities.findMany({ where: and(eq(schema.activities.accountId, accountId), inArray(schema.activities.type, ['email_sent', 'linkedin_connect_sent', 'linkedin_message_sent', 'email_replied', 'linkedin_replied', 'enrolled'])), orderBy: desc(schema.activities.occurredAt), limit: 10 }),
  ])
  const icp = account.icp ?? (await db.query.icps.findFirst({ where: eq(schema.icps.isActive, true) }))
  const sc = account.score
  return {
    accountRow: account,
    contactsRows: contacts,
    account: {
      name: account.name,
      domain: account.domain,
      industry: account.industry,
      description: account.description,
      employeeCount: account.employeeCount,
      hq: [account.hqCity, account.hqState, account.hqCountry].filter(Boolean).join(', ') || null,
      fundingStage: account.fundingStage,
      technologies: (account.technologies ?? []).slice(0, 40),
      salesTeamSize: account.salesTeamSize,
      growth: (account.growthIndicators as Record<string, unknown>) ?? null,
    },
    scores: { fit: sc?.fit ?? 0, intent: sc?.intent ?? 0, timing: sc?.timing ?? 0, engagement: sc?.engagement ?? 0, opportunity: sc?.opportunity ?? 0, velocity: sc?.velocity ?? 0 },
    signals: signals.map((s) => ({ type: s.type, title: s.title, description: s.description, detectedAt: s.detectedAt.toISOString().slice(0, 10), impact: s.scoreImpact })),
    contacts: contacts.map((c) => ({ id: c.id, name: [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || 'Unknown', title: c.title, persona: c.persona, committeeRole: c.committeeRole, hasEmail: !!c.email, linkedin: !!c.linkedinUrl })),
    icp: { personas: (icp?.definition.personas ?? []).map((p) => ({ title: p.title, committee_role: p.committee_role, priority: p.priority })) },
    offer: { product: settings.offer.product, valueProposition: settings.offer.valueProposition, proofPoints: settings.offer.proofPoints, competitors: settings.offer.competitors },
    priorOutreach: outreach.map((a) => ({ channel: a.channel ?? 'email', at: a.occurredAt.toISOString().slice(0, 10), summary: a.title })),
  }
}

export async function touchesForAccount(accountId: string, days = 14) {
  const db = getDb()
  const since = new Date(Date.now() - days * 86_400_000)
  const rows = await db.query.activities.findMany({ where: and(eq(schema.activities.accountId, accountId), inArray(schema.activities.type, ['email_sent', 'linkedin_connect_sent', 'linkedin_message_sent', 'enrolled']), gte(schema.activities.occurredAt, since)) })
  return rows.map((r) => ({ contactId: r.contactId ?? 'unknown', accountId, at: r.occurredAt }))
}
