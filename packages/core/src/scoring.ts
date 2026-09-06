import { SCORE_WEIGHTS, type ComponentScores, type IcpDefinition } from '@gtmos/shared'
import { aggregateSignals, partitionSignals, type ScorableSignal } from './signals'

export interface AccountFacts {
  industry?: string | null
  keywords?: string[] | null
  employeeCount?: number | null
  revenue?: number | null
  country?: string | null
  state?: string | null
  technologies?: string[] | null
  fundingStage?: string | null
  salesTeamSize?: number | null
  domain?: string | null
}

export interface FitBreakdown {
  score: number
  reasons: { criterion: string; matched: boolean; weight: number; detail: string }[]
}

/**
 * Fit score 0..100 against an ICP. Each criterion the ICP actually specifies gets a weight;
 * unspecified criteria are ignored. Excluded domains/technologies hard-fail to 0.
 */
export function computeFitScore(icp: IcpDefinition, a: AccountFacts): FitBreakdown {
  const c = icp.company
  const reasons: FitBreakdown['reasons'] = []
  const push = (criterion: string, matched: boolean, weight: number, detail: string) =>
    reasons.push({ criterion, matched, weight, detail })

  if (a.domain && c.exclude_domains.some((d) => d.toLowerCase() === a.domain!.toLowerCase())) {
    return { score: 0, reasons: [{ criterion: 'excluded_domain', matched: false, weight: 1, detail: a.domain }] }
  }
  const techs = (a.technologies ?? []).map((t) => t.toLowerCase())
  if (c.technologies.exclude.some((t) => techs.includes(t.toLowerCase()))) {
    return { score: 0, reasons: [{ criterion: 'excluded_technology', matched: false, weight: 1, detail: 'uses excluded tech' }] }
  }

  if (c.industries.length || c.keywords.length) {
    const hay = [a.industry ?? '', ...(a.keywords ?? [])].join(' ').toLowerCase()
    const wanted = [...c.industries, ...c.keywords].map((s) => s.toLowerCase())
    const hit = wanted.some((w) => hay.includes(w) || w.split(/\s+/).every((tok) => hay.includes(tok)))
    push('industry', hit, 3, hit ? `matches ${a.industry ?? 'keywords'}` : `industry ${a.industry ?? 'unknown'} not in ICP`)
  }
  if (c.employees.min != null || c.employees.max != null) {
    const n = a.employeeCount
    let matched = false
    let detail = 'employee count unknown'
    if (n != null) {
      const min = c.employees.min ?? 0
      const max = c.employees.max ?? Number.POSITIVE_INFINITY
      matched = n >= min && n <= max
      // partial credit when within 25% of the band
      if (!matched && (n >= min * 0.75 && n <= max * 1.25)) {
        push('employees', true, 1.5, `${n} employees near band`)
        detail = ''
      }
      detail = detail || `${n} employees ${matched ? 'in' : 'outside'} ${min}-${isFinite(max) ? max : '∞'}`
    }
    if (detail) push('employees', matched, 3, detail)
  }
  if (c.geography.length) {
    const geo = [a.country ?? '', a.state ?? ''].join(' ').toLowerCase()
    const hit = c.geography.some((g) => geo.includes(g.toLowerCase()) || aliases(g).some((al) => geo.includes(al)))
    push('geography', hit, 2, hit ? `HQ in ${a.country}` : `HQ ${a.country ?? 'unknown'} not in ${c.geography.join('/')}`)
  }
  if (c.technologies.include.length) {
    const hits = c.technologies.include.filter((t) => techs.some((x) => x.includes(t.toLowerCase())))
    push('technologies', hits.length > 0, 2, hits.length ? `uses ${hits.join(', ')}` : 'required tech not detected')
  }
  if (c.revenue.min != null || c.revenue.max != null) {
    const r = a.revenue
    const matched = r != null && r >= (c.revenue.min ?? 0) && r <= (c.revenue.max ?? Number.POSITIVE_INFINITY)
    push('revenue', matched, 1.5, r != null ? `revenue ${r}` : 'revenue unknown')
  }
  if (c.funding_stages.length) {
    const matched = !!a.fundingStage && c.funding_stages.some((f) => f.toLowerCase() === a.fundingStage!.toLowerCase())
    push('funding_stage', matched, 1, a.fundingStage ?? 'funding stage unknown')
  }
  if (c.sales_team_size.min != null || c.sales_team_size.max != null) {
    const s = a.salesTeamSize
    const matched = s != null && s >= (c.sales_team_size.min ?? 0) && s <= (c.sales_team_size.max ?? Number.POSITIVE_INFINITY)
    push('sales_team_size', matched, 1.5, s != null ? `${s} sellers` : 'sales team size unknown')
  }

  const total = reasons.reduce((n, r) => n + r.weight, 0)
  if (total === 0) return { score: 50, reasons: [{ criterion: 'no_criteria', matched: true, weight: 0, detail: 'ICP has no company filters' }] }
  const got = reasons.reduce((n, r) => n + (r.matched ? r.weight : 0), 0)
  return { score: Math.round((got / total) * 100), reasons }
}

function aliases(geo: string): string[] {
  const g = geo.toLowerCase()
  if (g === 'united states' || g === 'usa' || g === 'us') return ['united states', 'usa', 'us']
  if (g === 'united kingdom' || g === 'uk') return ['united kingdom', 'uk', 'england']
  return [g]
}

export interface OpportunityResult extends ComponentScores {
  opportunity: number
  weights: typeof SCORE_WEIGHTS
}

/** Weighted opportunity score. Negative signals subtract up to 30 points. */
export function computeOpportunityScore(
  components: ComponentScores,
  negativePenalty = 0,
  weights: typeof SCORE_WEIGHTS = SCORE_WEIGHTS,
): OpportunityResult {
  const raw =
    components.fit * weights.fit +
    components.intent * weights.intent +
    components.timing * weights.timing +
    components.engagement * weights.engagement +
    components.relationship * weights.relationship
  const opportunity = Math.round(Math.max(0, Math.min(100, raw - negativePenalty)))
  return { ...components, opportunity, weights }
}

export interface ScoreInputs {
  fit: number
  relationship?: number
  signals: ScorableSignal[]
  now?: Date
}

/** Derive intent/timing/engagement from signals, combine with fit and relationship. */
export function scoreAccount(input: ScoreInputs): OpportunityResult & { negativePenalty: number } {
  const now = input.now ?? new Date()
  const parts = partitionSignals(input.signals)
  const components: ComponentScores = {
    fit: clamp100(input.fit),
    intent: aggregateSignals(parts.intent, now),
    timing: aggregateSignals(parts.timing, now),
    engagement: aggregateSignals(parts.engagement, now),
    relationship: clamp100(input.relationship ?? 0),
  }
  const negativePenalty = Math.round(aggregateSignals(parts.negative, now) * 0.3)
  return { ...computeOpportunityScore(components, negativePenalty), negativePenalty }
}

export function signalVelocity(current: number, previous: number | null | undefined): number {
  if (previous == null) return 0
  return Math.round(current - previous)
}

function clamp100(n: number) {
  return Math.max(0, Math.min(100, Math.round(n)))
}
