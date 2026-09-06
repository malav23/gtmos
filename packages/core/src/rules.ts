import type { ActivationRule, RuleCondition } from '@gtmos/shared'

export interface RuleContext {
  fit_score: number
  intent_score: number
  timing_score: number
  engagement_score: number
  relationship_score: number
  opportunity_score: number
  signal_velocity: number
  pricing_page_visits: number
  employee_count: number | null
  signal_count: number
  state: string
  /** signal type → most recent detection */
  signals: Record<string, Date>
  now?: Date
}

export function evaluateCondition(c: RuleCondition, ctx: RuleContext): boolean {
  const now = ctx.now ?? new Date()
  let actual: unknown
  switch (c.field) {
    case 'has_signal':
      actual = c.signal_type ? c.signal_type in ctx.signals : ctx.signal_count > 0
      return compare(actual, c.op, c.value)
    case 'days_since_signal': {
      if (!c.signal_type || !ctx.signals[c.signal_type]) return false
      actual = (now.getTime() - ctx.signals[c.signal_type]!.getTime()) / 86_400_000
      return compare(actual, c.op, c.value)
    }
    default:
      actual = (ctx as unknown as Record<string, unknown>)[c.field]
      return compare(actual, c.op, c.value)
  }
}

function compare(actual: unknown, op: RuleCondition['op'], expected: RuleCondition['value']): boolean {
  if (actual == null) return false
  switch (op) {
    case 'gte':
      return Number(actual) >= Number(expected)
    case 'gt':
      return Number(actual) > Number(expected)
    case 'lte':
      return Number(actual) <= Number(expected)
    case 'lt':
      return Number(actual) < Number(expected)
    case 'eq':
      return actual === expected || String(actual) === String(expected)
    case 'neq':
      return actual !== expected && String(actual) !== String(expected)
    case 'in':
      return Array.isArray(expected) && expected.map(String).includes(String(actual))
    case 'contains':
      return String(actual).toLowerCase().includes(String(expected).toLowerCase())
  }
}

export function evaluateRule(rule: ActivationRule, ctx: RuleContext): boolean {
  return rule.all.every((c) => evaluateCondition(c, ctx))
}

/** Returns the first matching rule (rules are OR'd). */
export function findMatchingRule<T extends { conditions: ActivationRule }>(rules: T[], ctx: RuleContext): T | null {
  for (const r of rules) if (evaluateRule(r.conditions, ctx)) return r
  return null
}

export function describeRule(rule: ActivationRule): string {
  return rule.all
    .map((c) => {
      const f = c.field === 'has_signal' || c.field === 'days_since_signal' ? `${c.field}(${c.signal_type})` : c.field
      const op = { gte: '≥', gt: '>', lte: '≤', lt: '<', eq: '=', neq: '≠', in: 'in', contains: '∋' }[c.op]
      return `${f} ${op} ${Array.isArray(c.value) ? c.value.join('|') : String(c.value)}`
    })
    .join(' AND ')
}
