import { getDb, schema, eq } from '@gtmos/db'
import { icpToApolloQuery } from '@gtmos/integrations'
import { JOBS } from '@gtmos/shared'
import { upsertAccountFromApollo } from './accounts'
import { getApollo } from './clients'
import { enqueue } from './jobs'
import { rescoreAccount } from './scoring'
import { getSettings } from './workspace'

export async function previewTam(icpId: string) {
  const icp = await getDb().query.icps.findFirst({ where: eq(schema.icps.id, icpId) })
  if (!icp) throw new Error('icp not found')
  const apollo = getApollo()
  if (!apollo.configured) throw new Error('Apollo not configured')
  const query = icpToApolloQuery(icp.definition)
  const res = await apollo.searchOrganizations({ ...query, per_page: 1, page: 1 })
  const total = res.pagination?.total_entries ?? 0
  await getDb().update(schema.icps).set({ estimatedTam: total, apolloQuery: query as Record<string, unknown> }).where(eq(schema.icps.id, icpId))
  return { total, query }
}

/** Source accounts from Apollo for an ICP. 1 credit per page (≤100 orgs/page). */
export async function sourceAccountsForIcp(icpId: string, opts: { pages?: number; perPage?: number; startPage?: number; autoEnrich?: boolean } = {}) {
  const db = getDb()
  const icp = await db.query.icps.findFirst({ where: eq(schema.icps.id, icpId) })
  if (!icp) throw new Error('icp not found')
  const apollo = getApollo()
  if (!apollo.configured) throw new Error('Apollo not configured')
  const settings = await getSettings()
  const query = icpToApolloQuery(icp.definition)
  const pages = Math.min(opts.pages ?? 1, 10)
  const perPage = Math.min(opts.perPage ?? 25, 100)
  let created = 0
  let updated = 0
  let total = 0
  const sourcedIds: { id: string; fit: number }[] = []
  for (let p = opts.startPage ?? 1; p < (opts.startPage ?? 1) + pages; p++) {
    const res = await apollo.searchOrganizations({ ...query, page: p, per_page: perPage })
    total = res.pagination?.total_entries ?? total
    const orgs = res.organizations ?? res.accounts ?? []
    for (const org of orgs) {
      const { account, created: isNew } = await upsertAccountFromApollo(org, icpId)
      isNew ? created++ : updated++
      const score = await rescoreAccount(account.id, { evaluateActivation: false })
      sourcedIds.push({ id: account.id, fit: score?.fit ?? 0 })
    }
    if (!orgs.length) break
  }
  await db.update(schema.icps).set({ estimatedTam: total, apolloQuery: query as Record<string, unknown> }).where(eq(schema.icps.id, icpId))
  if (opts.autoEnrich !== false) {
    const budget = Math.max(0, Math.floor(settings.apollo.dailyCreditBudget / 4))
    const top = sourcedIds.sort((a, b) => b.fit - a.fit).slice(0, budget)
    for (const t of top) await enqueue(JOBS.enrichAccount, { accountId: t.id }, { singletonKey: `enrich:${t.id}` }).catch(() => {})
  }
  return { created, updated, total, query }
}
