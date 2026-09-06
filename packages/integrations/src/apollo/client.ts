import type { IcpDefinition } from '@gtmos/shared'
import { request, type Logger } from '../http'
import type {
  ApolloJobPosting,
  ApolloNewsArticle,
  ApolloOrgSearchParams,
  ApolloOrgSearchResponse,
  ApolloOrganization,
  ApolloPeopleSearchParams,
  ApolloPeopleSearchResponse,
  ApolloPerson,
} from './types'

const BASE = 'https://api.apollo.io/api/v1'

export interface ApolloClientOptions {
  apiKey: string
  log?: Logger
  fetch?: typeof fetch
}

export class ApolloClient {
  private key: string
  private log?: Logger
  private fetchImpl?: typeof fetch
  constructor(o: ApolloClientOptions) {
    this.key = o.apiKey
    this.log = o.log
    this.fetchImpl = o.fetch
  }
  get configured() {
    return !!this.key
  }
  private headers() {
    return { 'x-api-key': this.key, 'Cache-Control': 'no-cache' }
  }
  private call<T>(path: string, opts: Parameters<typeof request>[3]) {
    return request<T>('apollo', BASE, path, { ...opts, headers: { ...this.headers(), ...opts.headers } }, this.log, this.fetchImpl)
  }

  /** Cheap connectivity check. Note: `is_logged_in` reflects whether the key is accepted. */
  health() {
    return this.call<{ healthy: boolean; is_logged_in: boolean }>('auth/health', { operation: 'health' })
  }

  /** POST /mixed_companies/search — 1 credit per page, up to 100/page. */
  searchOrganizations(params: ApolloOrgSearchParams) {
    return this.call<ApolloOrgSearchResponse>('mixed_companies/search', {
      method: 'POST',
      body: { per_page: 25, page: 1, ...params },
      operation: 'org_search',
      creditsEstimate: 1,
    })
  }

  /** GET /organizations/enrich — 1 credit per org. */
  enrichOrganization(q: { domain?: string; name?: string; linkedin_url?: string }) {
    return this.call<{ organization: ApolloOrganization | null }>('organizations/enrich', {
      query: q,
      operation: 'org_enrich',
      creditsEstimate: 1,
    })
  }

  /** POST /mixed_people/api_search — 0 credits; returns obfuscated hits. */
  searchPeople(params: ApolloPeopleSearchParams) {
    return this.call<ApolloPeopleSearchResponse>('mixed_people/api_search', {
      method: 'POST',
      body: { per_page: 25, page: 1, ...params },
      operation: 'people_search',
      creditsEstimate: 0,
    })
  }

  /** POST /people/match — 1 credit (+8 if phone). Reveals email. */
  matchPerson(q: { id?: string; first_name?: string; last_name?: string; domain?: string; linkedin_url?: string; organization_name?: string; reveal_personal_emails?: boolean }) {
    return this.call<{ person: ApolloPerson | null }>('people/match', {
      method: 'POST',
      body: { reveal_personal_emails: false, ...q },
      operation: 'people_match',
      creditsEstimate: 1,
    })
  }

  /** GET /organizations/{id}/job_postings — 1 credit per page. */
  jobPostings(organizationId: string, page = 1, perPage = 100) {
    return this.call<{ organization_job_postings: ApolloJobPosting[] }>(`organizations/${organizationId}/job_postings`, {
      query: { page, per_page: perPage },
      operation: 'job_postings',
      creditsEstimate: 1,
    })
  }

  /** POST /news_articles/search — 1 credit per page (max 25/page). */
  newsArticles(organizationIds: string[], opts: { categories?: string[]; since?: string; until?: string; page?: number } = {}) {
    return this.call<{ news_articles: ApolloNewsArticle[]; pagination?: { total_entries: number } }>('news_articles/search', {
      method: 'POST',
      body: {
        organization_ids: organizationIds,
        categories: opts.categories,
        published_at: opts.since || opts.until ? { min: opts.since, max: opts.until } : undefined,
        page: opts.page ?? 1,
        per_page: 25,
      },
      operation: 'news_search',
      creditsEstimate: 1,
    })
  }
}

/** Convert an ICP into Apollo organization-search filters. */
export function icpToApolloQuery(icp: IcpDefinition): ApolloOrgSearchParams {
  const c = icp.company
  const q: ApolloOrgSearchParams = {}
  const tags = [...c.industries, ...c.keywords, ...c.business_models].filter(Boolean)
  if (tags.length) q.q_organization_keyword_tags = tags
  if (c.employees.min != null || c.employees.max != null) q.organization_num_employees_ranges = employeeRanges(c.employees.min, c.employees.max)
  if (c.geography.length) q.organization_locations = c.geography
  if (c.technologies.include.length) q.currently_using_any_of_technology_uids = c.technologies.include.map(techUid)
  if (c.technologies.exclude.length) q.currently_not_using_any_of_technology_uids = c.technologies.exclude.map(techUid)
  if (c.revenue.min != null || c.revenue.max != null) q.revenue_range = { min: c.revenue.min, max: c.revenue.max }
  if (c.funding_stages.length) q.organization_latest_funding_stage_cd = c.funding_stages.map(fundingStageCode)
  return q
}

/** Apollo accepts ranges as "min,max" strings; split large bands into its canonical buckets. */
export function employeeRanges(min?: number, max?: number): string[] {
  const buckets: [number, number][] = [[1, 10], [11, 20], [21, 50], [51, 100], [101, 200], [201, 500], [501, 1000], [1001, 2000], [2001, 5000], [5001, 10000], [10001, 1_000_000]]
  const lo = min ?? 1
  const hi = max ?? 1_000_000
  const out = buckets.filter(([a, b]) => b >= lo && a <= hi).map(([a, b]) => `${a},${b >= 1_000_000 ? '' : b}`.replace(/,$/, ',1000000'))
  return out.length ? out : [`${lo},${hi}`]
}

export function techUid(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}

export function fundingStageCode(stage: string): string {
  const s = stage.toLowerCase().replace(/[\s-]+/g, '_')
  const map: Record<string, string> = { seed: '0', angel: '1', series_a: '2', series_b: '3', series_c: '4', series_d: '5', series_e: '6', series_f: '7', private_equity: '13', venture_unknown: '10', other: '11', ipo: '12', debt_financing: '8' }
  return map[s] ?? stage
}

/** Normalise an Apollo organization into account fields. */
export function organizationToAccount(o: ApolloOrganization) {
  const stage = o.latest_funding_stage ?? o.funding_events?.[0]?.type ?? null
  return {
    apolloId: o.id,
    name: o.name,
    domain: o.primary_domain ?? domainFromUrl(o.website_url) ?? null,
    website: o.website_url ?? null,
    linkedinUrl: o.linkedin_url ?? null,
    description: o.short_description ?? null,
    industry: o.industry ?? null,
    keywords: o.keywords ?? [],
    employeeCount: o.estimated_num_employees ?? null,
    revenue: o.annual_revenue ?? null,
    revenueRange: o.annual_revenue_printed ?? null,
    hqCity: o.city ?? null,
    hqState: o.state ?? null,
    hqCountry: o.country ?? null,
    fundingStage: stage,
    totalFunding: o.total_funding ?? null,
    lastFundingAt: o.latest_funding_round_date ? new Date(o.latest_funding_round_date) : null,
    technologies: o.technology_names ?? o.current_technologies?.map((t) => t.name) ?? [],
    salesTeamSize: o.departmental_head_count?.sales ?? null,
    growthIndicators: {
      headcount6m: o.organization_headcount_six_month_growth ?? null,
      headcount12m: o.organization_headcount_twelve_month_growth ?? null,
      headcount24m: o.organization_headcount_twenty_four_month_growth ?? null,
      departments: o.departmental_head_count ?? null,
    },
    raw: o as unknown as Record<string, unknown>,
  }
}

export function personToContact(p: ApolloPerson) {
  return {
    apolloId: p.id,
    firstName: p.first_name ?? null,
    lastName: p.last_name ?? null,
    title: p.title ?? null,
    seniority: p.seniority ?? null,
    email: p.email ?? null,
    emailStatus: p.email_status ?? null,
    phone: p.phone_numbers?.[0]?.sanitized_number ?? null,
    linkedinUrl: p.linkedin_url ?? null,
    city: p.city ?? null,
    country: p.country ?? null,
    raw: p as unknown as Record<string, unknown>,
  }
}

function domainFromUrl(u?: string | null): string | null {
  if (!u) return null
  try {
    return new URL(u.startsWith('http') ? u : `https://${u}`).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}
