export interface ApolloOrganization {
  id: string
  name: string
  website_url?: string | null
  primary_domain?: string | null
  linkedin_url?: string | null
  industry?: string | null
  keywords?: string[]
  estimated_num_employees?: number | null
  annual_revenue?: number | null
  annual_revenue_printed?: string | null
  founded_year?: number | null
  city?: string | null
  state?: string | null
  country?: string | null
  short_description?: string | null
  latest_funding_stage?: string | null
  latest_funding_round_date?: string | null
  total_funding?: number | null
  total_funding_printed?: string | null
  funding_events?: { id: string; date: string; type: string; amount?: string | null; investors?: string | null; news_url?: string | null }[]
  technology_names?: string[]
  current_technologies?: { uid: string; name: string; category: string }[]
  departmental_head_count?: Record<string, number>
  organization_headcount_six_month_growth?: number | null
  organization_headcount_twelve_month_growth?: number | null
  organization_headcount_twenty_four_month_growth?: number | null
}

export interface ApolloOrgSearchParams {
  q_organization_keyword_tags?: string[]
  organization_num_employees_ranges?: string[]
  organization_locations?: string[]
  organization_not_locations?: string[]
  currently_using_any_of_technology_uids?: string[]
  currently_not_using_any_of_technology_uids?: string[]
  q_organization_domains_list?: string[]
  revenue_range?: { min?: number; max?: number }
  q_organization_job_titles?: string[]
  organization_latest_funding_stage_cd?: string[]
  page?: number
  per_page?: number
}

export interface ApolloPagination {
  page: number
  per_page: number
  total_entries: number
  total_pages: number
}

export interface ApolloOrgSearchResponse {
  pagination: ApolloPagination
  organizations?: ApolloOrganization[]
  accounts?: ApolloOrganization[]
}

export interface ApolloPersonSearchHit {
  id: string
  first_name?: string | null
  last_name?: string | null
  last_name_obfuscated?: string | null
  name?: string | null
  title?: string | null
  seniority?: string | null
  has_email?: boolean
  linkedin_url?: string | null
  organization_id?: string | null
  organization?: { id?: string; name?: string; primary_domain?: string } | null
}

export interface ApolloPeopleSearchParams {
  person_titles?: string[]
  person_seniorities?: string[]
  organization_ids?: string[]
  q_organization_domains_list?: string[]
  person_locations?: string[]
  page?: number
  per_page?: number
}

export interface ApolloPeopleSearchResponse {
  pagination: ApolloPagination
  people?: ApolloPersonSearchHit[]
  contacts?: ApolloPersonSearchHit[]
}

export interface ApolloPerson {
  id: string
  first_name?: string | null
  last_name?: string | null
  name?: string | null
  title?: string | null
  seniority?: string | null
  email?: string | null
  email_status?: string | null
  linkedin_url?: string | null
  city?: string | null
  state?: string | null
  country?: string | null
  phone_numbers?: { raw_number?: string; sanitized_number?: string; type?: string }[]
  organization?: ApolloOrganization | null
}

export interface ApolloJobPosting {
  id: string
  title: string
  url?: string | null
  city?: string | null
  state?: string | null
  country?: string | null
  posted_at?: string | null
  last_seen_at?: string | null
}

export interface ApolloNewsArticle {
  id: string
  title: string
  url?: string | null
  snippet?: string | null
  published_at?: string | null
  event_categories?: string[]
  organization_ids?: string[]
  domain?: string | null
}
