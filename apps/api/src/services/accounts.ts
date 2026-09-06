import { getDb, schema, eq, and, desc, sql, inArray, count } from '@gtmos/db'
import { assertTransition, inferCommitteeRole, inferSeniority, rankContacts } from '@gtmos/core'
import { organizationToAccount, personToContact, type ApolloOrganization } from '@gtmos/integrations'
import type { AccountState } from '@gtmos/shared'
import { emit, logActivity } from './activity'
import { getApollo } from './clients'
import { rescoreAccount } from './scoring'
import { getWorkspace } from './workspace'

export async function transitionAccount(accountId: string, to: AccountState, reason?: string) {
  const db = getDb()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) })
  if (!account) throw new Error('account not found')
  if (account.state === to) return account
  assertTransition(account.state, to)
  const [updated] = await db.update(schema.accounts).set({ state: to }).where(eq(schema.accounts.id, accountId)).returning()
  await logActivity({ accountId, type: 'state_changed', title: `${account.state} → ${to}`, description: reason ?? null, metadata: { from: account.state, to } })
  await emit('account.state_changed', 'account', accountId, { from: account.state, to })
  return updated!
}

/** Advance lifecycle only forward along the happy path (no-op if already further). */
export async function advanceAccount(accountId: string, to: AccountState, reason?: string) {
  const db = getDb()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) })
  if (!account) return null
  const order: AccountState[] = ['discovered', 'enriched', 'monitoring', 'activated', 'researched', 'ready', 'contacted', 'engaged', 'qualified', 'meeting', 'opportunity', 'customer']
  const from = order.indexOf(account.state)
  const target = order.indexOf(to)
  if (from === -1 || target === -1 || target <= from) return account
  try {
    return await transitionAccount(accountId, to, reason)
  } catch {
    return account
  }
}

export async function upsertAccountFromApollo(org: ApolloOrganization, icpId: string | null, source = 'apollo') {
  const { id: workspaceId } = await getWorkspace()
  const db = getDb()
  const mapped = organizationToAccount(org)
  const existing = mapped.domain
    ? await db.query.accounts.findFirst({ where: and(eq(schema.accounts.workspaceId, workspaceId), eq(schema.accounts.domain, mapped.domain)) })
    : await db.query.accounts.findFirst({ where: and(eq(schema.accounts.workspaceId, workspaceId), eq(schema.accounts.apolloId, mapped.apolloId)) })
  if (existing) {
    const [u] = await db.update(schema.accounts).set({ ...mapped, icpId: existing.icpId ?? icpId, lastEnrichedAt: new Date() }).where(eq(schema.accounts.id, existing.id)).returning()
    return { account: u!, created: false }
  }
  const [a] = await db.insert(schema.accounts).values({ ...mapped, workspaceId, icpId, state: 'discovered' }).returning()
  await logActivity({ accountId: a!.id, type: 'account_sourced', title: `Account sourced from ${source}` })
  await emit('account.created', 'account', a!.id, { source })
  return { account: a!, created: true }
}

export async function enrichAccount(accountId: string) {
  const db = getDb()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) })
  if (!account) throw new Error('account not found')
  const apollo = getApollo()
  if (!apollo.configured) throw new Error('Apollo not configured')
  const res = await apollo.enrichOrganization({ domain: account.domain ?? undefined, name: account.domain ? undefined : account.name })
  if (!res.organization) return account
  const mapped = organizationToAccount(res.organization)
  const [u] = await db.update(schema.accounts).set({ ...mapped, domain: mapped.domain ?? account.domain, lastEnrichedAt: new Date() }).where(eq(schema.accounts.id, accountId)).returning()
  await logActivity({ accountId, type: 'account_enriched', title: 'Account enriched from Apollo', metadata: { employees: mapped.employeeCount, industry: mapped.industry } })
  await emit('account.enriched', 'account', accountId, {})
  if (u!.state === 'discovered') await transitionAccount(accountId, 'enriched')
  await rescoreAccount(accountId)
  if ((await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) }))?.state === 'enriched') await transitionAccount(accountId, 'monitoring', 'enriched; watching for signals')
  return u!
}

/** Find buying-committee contacts for an account via Apollo (0-credit search + 1-credit reveal per contact). */
export async function discoverContacts(accountId: string, opts: { maxReveal?: number } = {}) {
  const db = getDb()
  const { id: workspaceId } = await getWorkspace()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId), with: { icp: true } })
  if (!account) throw new Error('account not found')
  const apollo = getApollo()
  if (!apollo.configured) throw new Error('Apollo not configured')
  const icp = account.icp ?? (await db.query.icps.findFirst({ where: eq(schema.icps.isActive, true) }))
  const personas = icp?.definition.personas ?? []
  const titles = personas.flatMap((p) => [p.title, ...p.titles]).filter(Boolean)
  const search = await apollo.searchPeople({
    ...(account.apolloId ? { organization_ids: [account.apolloId] } : { q_organization_domains_list: account.domain ? [account.domain] : [] }),
    person_titles: titles.length ? titles : ['CRO', 'VP Sales', 'VP Revenue Operations', 'Head of Sales Development'],
    per_page: 25,
  })
  const hits = search.people ?? search.contacts ?? []
  const ranked = rankContacts(hits.map((h) => ({ ...h, title: h.title ?? null })))
  const maxReveal = opts.maxReveal ?? 4
  const created: string[] = []
  let revealed = 0
  for (const hit of ranked) {
    if (revealed >= maxReveal) break
    const match = await apollo.matchPerson({ id: hit.id }).catch(() => null)
    const person = match?.person
    if (!person) continue
    revealed++
    const mapped = personToContact(person)
    const role = inferCommitteeRole(mapped.title)
    const personaDef = personas.find((p) => [p.title, ...p.titles].some((t) => (mapped.title ?? '').toLowerCase().includes(t.toLowerCase())))
    const values = {
      ...mapped, workspaceId, accountId, seniority: mapped.seniority ?? inferSeniority(mapped.title), persona: personaDef?.title ?? role.persona,
      committeeRole: personaDef?.committee_role ?? role.role, priority: personaDef?.priority ?? role.priority, lastEnrichedAt: new Date(),
    }
    const existing = mapped.email ? await db.query.contacts.findFirst({ where: and(eq(schema.contacts.workspaceId, workspaceId), eq(schema.contacts.email, mapped.email)) }) : null
    if (existing) {
      await db.update(schema.contacts).set(values).where(eq(schema.contacts.id, existing.id))
      continue
    }
    const [c] = await db.insert(schema.contacts).values(values).returning()
    created.push(c!.id)
    await logActivity({ accountId, contactId: c!.id, type: 'contact_discovered', title: `${[mapped.firstName, mapped.lastName].filter(Boolean).join(' ')} — ${mapped.title ?? ''}`.trim(), metadata: { persona: values.persona, role: values.committeeRole } })
    await emit('contact.created', 'contact', c!.id, { accountId })
  }
  // mark the top-priority contact as primary
  const all = await db.query.contacts.findMany({ where: eq(schema.contacts.accountId, accountId), orderBy: desc(schema.contacts.priority) })
  if (all.length) {
    await db.update(schema.contacts).set({ isPrimary: false }).where(eq(schema.contacts.accountId, accountId))
    await db.update(schema.contacts).set({ isPrimary: true }).where(eq(schema.contacts.id, all[0]!.id))
  }
  return { created: created.length, total: all.length, searched: hits.length }
}

export async function accountCounts() {
  const { id: workspaceId } = await getWorkspace()
  const rows = await getDb().select({ state: schema.accounts.state, n: count() }).from(schema.accounts).where(eq(schema.accounts.workspaceId, workspaceId)).groupBy(schema.accounts.state)
  return Object.fromEntries(rows.map((r) => [r.state, Number(r.n)])) as Record<string, number>
}

export async function suppressAccount(accountId: string, reason: string) {
  const { id: workspaceId } = await getWorkspace()
  const db = getDb()
  const account = await db.query.accounts.findFirst({ where: eq(schema.accounts.id, accountId) })
  if (!account) return
  if (account.domain) await db.insert(schema.suppressions).values({ workspaceId, scope: 'domain', value: account.domain, reason }).onConflictDoNothing()
  await db.insert(schema.suppressions).values({ workspaceId, scope: 'account', value: accountId, reason }).onConflictDoNothing()
  await db.update(schema.accounts).set({ state: 'suppressed' }).where(eq(schema.accounts.id, accountId))
  await db.update(schema.enrollments).set({ status: 'stopped', stoppedAt: new Date(), stopReason: reason }).where(and(eq(schema.enrollments.accountId, accountId), inArray(schema.enrollments.status, ['pending', 'qa', 'approved', 'active', 'paused'])))
  await logActivity({ accountId, type: 'suppressed', title: `Account suppressed: ${reason}` })
}

export const rawSql = sql
