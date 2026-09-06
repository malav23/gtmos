import type { SignalInput } from '@gtmos/shared'
import type { ApolloJobPosting, ApolloNewsArticle, ApolloOrganization } from './types'

const SALES_TITLE = /\b(sales|account executive|\bae\b|sdr|bdr|business development|revenue)\b/i
const SDR_TITLE = /\b(sdr|bdr|sales development|business development rep)/i
const REVOPS_TITLE = /\b(rev ?ops|revenue operations|sales operations|sales ops|gtm ops)/i
const MARKETING_TITLE = /\b(marketing|demand gen|growth)\b/i
const ENGINEERING_TITLE = /\b(engineer|developer|data|platform|devops)\b/i

/** Turn job postings into hiring signals. Emits at most one signal per hiring category. */
export function jobPostingsToSignals(postings: ApolloJobPosting[], now = new Date()): SignalInput[] {
  const recent = postings.filter((p) => {
    const d = p.posted_at ? new Date(p.posted_at) : null
    return !d || now.getTime() - d.getTime() < 90 * 86_400_000
  })
  const groups: Record<string, ApolloJobPosting[]> = { sdr_hiring: [], revops_hiring: [], sales_hiring_spike: [], marketing_hiring: [], technical_hiring: [] }
  for (const p of recent) {
    if (SDR_TITLE.test(p.title)) groups.sdr_hiring!.push(p)
    else if (REVOPS_TITLE.test(p.title)) groups.revops_hiring!.push(p)
    else if (SALES_TITLE.test(p.title)) groups.sales_hiring_spike!.push(p)
    else if (MARKETING_TITLE.test(p.title)) groups.marketing_hiring!.push(p)
    else if (ENGINEERING_TITLE.test(p.title)) groups.technical_hiring!.push(p)
  }
  const out: SignalInput[] = []
  for (const [type, list] of Object.entries(groups)) {
    if (!list.length) continue
    const threshold = type === 'sales_hiring_spike' ? 3 : 1
    if (list.length < threshold) continue
    const latest = list.map((p) => (p.posted_at ? new Date(p.posted_at) : now)).sort((a, b) => b.getTime() - a.getTime())[0]!
    out.push({
      type,
      source: 'apollo:job_postings',
      title: `${list.length} open ${label(type)} role${list.length > 1 ? 's' : ''}`,
      description: list.slice(0, 5).map((p) => p.title).join(' · '),
      relevance: Math.min(1, 0.6 + list.length * 0.1),
      confidence: 0.9,
      detected_at: latest,
      metadata: { count: list.length, titles: list.slice(0, 10).map((p) => ({ title: p.title, url: p.url, posted_at: p.posted_at })) },
    })
  }
  return out
}

const LEADER_PATTERNS: { re: RegExp; type: string }[] = [
  { re: /chief revenue officer|\bcro\b/i, type: 'new_cro' },
  { re: /(vp|vice president|head) of (revenue|sales) operations|rev ?ops/i, type: 'new_vp_revops' },
  { re: /(vp|vice president|svp|evp|head) (of )?sales/i, type: 'new_vp_sales' },
  { re: /chief marketing officer|\bcmo\b/i, type: 'new_cmo' },
  { re: /(director|head).*(sales|revenue)/i, type: 'new_sales_leader' },
  { re: /(chief operating|coo|vp operations|head of operations)/i, type: 'new_ops_leader' },
]

/** Turn Apollo news articles (hires, investment, etc.) into signals. */
export function newsToSignals(articles: ApolloNewsArticle[]): SignalInput[] {
  const out: SignalInput[] = []
  for (const a of articles) {
    const cats = (a.event_categories ?? []).map((c) => c.toLowerCase())
    const text = `${a.title} ${a.snippet ?? ''}`
    const at = a.published_at ? new Date(a.published_at) : undefined
    const base = { source: 'apollo:news', detected_at: at, confidence: 0.75, metadata: { url: a.url, article_id: a.id, categories: cats } }
    if (cats.some((c) => c.includes('hire') || c.includes('leadership') || c.includes('appoint'))) {
      const match = LEADER_PATTERNS.find((p) => p.re.test(text))
      out.push({ ...base, type: match?.type ?? 'new_sales_leader', title: a.title, description: a.snippet ?? undefined, relevance: match ? 1 : 0.5 })
      continue
    }
    if (cats.some((c) => c.includes('invest') || c.includes('funding') || c.includes('raise'))) {
      out.push({ ...base, type: 'funding', title: a.title, description: a.snippet ?? undefined, relevance: 0.9 })
      continue
    }
    if (cats.some((c) => c.includes('acqui') || c.includes('merger'))) {
      out.push({ ...base, type: 'acquisition', title: a.title, description: a.snippet ?? undefined, relevance: 0.8 })
      continue
    }
    if (cats.some((c) => c.includes('layoff') || c.includes('downsiz'))) {
      out.push({ ...base, type: 'layoffs', title: a.title, description: a.snippet ?? undefined, relevance: 0.9 })
      continue
    }
    if (cats.some((c) => c.includes('expansion') || c.includes('office') || c.includes('launch'))) {
      out.push({ ...base, type: /launch/i.test(text) ? 'product_launch' : 'expansion', title: a.title, description: a.snippet ?? undefined, relevance: 0.6 })
    }
  }
  return out
}

/** Signals derived from enrichment payload itself (funding events, technologies, growth). */
export function organizationToSignals(o: ApolloOrganization, opts: { competitors?: string[]; now?: Date } = {}): SignalInput[] {
  const now = opts.now ?? new Date()
  const out: SignalInput[] = []
  const ev = (o.funding_events ?? []).map((e) => ({ ...e, d: new Date(e.date) })).filter((e) => !Number.isNaN(e.d.getTime()) && now.getTime() - e.d.getTime() < 365 * 86_400_000)
  const latest = ev.sort((a, b) => b.d.getTime() - a.d.getTime())[0]
  if (latest) {
    out.push({ type: 'funding', source: 'apollo:enrich', title: `${latest.type ?? 'Funding'} round${latest.amount ? ` — ${latest.amount}` : ''}`, description: latest.investors ?? undefined, relevance: 0.9, confidence: 0.95, detected_at: latest.d, metadata: { funding_event_id: latest.id, news_url: latest.news_url } })
  }
  const growth = o.organization_headcount_six_month_growth
  if (growth != null && growth > 0.15) {
    out.push({ type: 'expansion', source: 'apollo:enrich', title: `Headcount +${Math.round(growth * 100)}% in 6 months`, relevance: 0.7, confidence: 0.8, detected_at: now, metadata: { growth6m: growth } })
  }
  const techs = (o.technology_names ?? o.current_technologies?.map((t) => t.name) ?? []).map((t) => t.toLowerCase())
  for (const comp of opts.competitors ?? []) {
    if (techs.some((t) => t.includes(comp.toLowerCase())))
      out.push({ type: 'competitor_installed', source: 'apollo:enrich', title: `Uses ${comp}`, relevance: 0.8, confidence: 0.85, detected_at: now, metadata: { competitor: comp } })
  }
  return out
}

function label(type: string) {
  return { sdr_hiring: 'SDR/BDR', revops_hiring: 'RevOps', sales_hiring_spike: 'sales', marketing_hiring: 'marketing', technical_hiring: 'technical' }[type] ?? type
}
