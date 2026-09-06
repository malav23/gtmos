import { describe, expect, it } from 'vitest'
import { recencyDecay } from './decay'
import { aggregateSignals, effectiveSignalScore, signalScoreImpact } from './signals'
import { computeFitScore, computeOpportunityScore, scoreAccount, signalVelocity } from './scoring'
import { evaluateRule, findMatchingRule, type RuleContext } from './rules'
import { canTransition, assertTransition } from './state-machine'
import { checkContactPressure, isSuppressed } from './pressure'
import { inferCommitteeRole, rankContacts } from './committee'

const now = new Date('2026-09-06T00:00:00Z')
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000)

describe('decay', () => {
  it('is 1 at detection and 0.5 after one half-life', () => {
    expect(recencyDecay(now, now, 30)).toBe(1)
    expect(recencyDecay(daysAgo(30), now, 30)).toBeCloseTo(0.5)
    expect(recencyDecay(daysAgo(60), now, 30)).toBeCloseTo(0.25)
  })
})

describe('signals', () => {
  const cro = { type: 'new_cro', category: 'leadership' as const, strength: 0.9, relevance: 0.95, confidence: 0.97, detectedAt: now }
  it('multiplies strength × relevance × confidence × decay', () => {
    expect(effectiveSignalScore(cro, now)).toBeCloseTo(0.9 * 0.95 * 0.97)
    expect(signalScoreImpact(cro, now)).toBe(17)
  })
  it('expired signals score 0', () => {
    expect(effectiveSignalScore({ ...cro, expiresAt: daysAgo(1) }, now)).toBe(0)
  })
  it('aggregates with saturation', () => {
    const one = aggregateSignals([cro], now)
    const two = aggregateSignals([cro, { ...cro, type: 'sdr_hiring', category: 'hiring', strength: 0.7 }], now)
    expect(one).toBeGreaterThan(80)
    expect(two).toBeGreaterThan(one)
    expect(two).toBeLessThanOrEqual(100)
  })
  it('negative signals produce negative impact', () => {
    expect(signalScoreImpact({ ...cro, type: 'layoffs', category: 'negative' }, now)).toBeLessThan(0)
  })
})

describe('fit scoring', () => {
  const icp = {
    company: {
      industries: ['B2B SaaS', 'Software'],
      keywords: [],
      employees: { min: 100, max: 500 },
      revenue: {},
      geography: ['United States'],
      technologies: { include: ['Salesforce'], exclude: ['HubSpot CRM'] },
      funding_stages: [],
      sales_team_size: { min: 20 },
      business_models: [],
      exclude_domains: ['competitor.com'],
    },
    personas: [],
    offer: { proof_points: [], competitors: [] },
  }
  it('scores a perfect match 100', () => {
    const r = computeFitScore(icp, {
      industry: 'Software', employeeCount: 250, country: 'United States', technologies: ['Salesforce', 'Gong'], salesTeamSize: 40,
    })
    expect(r.score).toBe(100)
  })
  it('penalises misses proportionally', () => {
    const r = computeFitScore(icp, { industry: 'Retail', employeeCount: 250, country: 'United States', technologies: ['Salesforce'], salesTeamSize: 40 })
    expect(r.score).toBeLessThan(100)
    expect(r.score).toBeGreaterThan(60)
  })
  it('hard-fails excluded domains and tech', () => {
    expect(computeFitScore(icp, { domain: 'competitor.com' }).score).toBe(0)
    expect(computeFitScore(icp, { technologies: ['HubSpot CRM'] }).score).toBe(0)
  })
})

describe('opportunity scoring', () => {
  it('applies PRD weights', () => {
    const r = computeOpportunityScore({ fit: 92, intent: 73, timing: 91, engagement: 42, relationship: 20 })
    expect(r.opportunity).toBe(Math.round(92 * 0.35 + 73 * 0.25 + 91 * 0.2 + 42 * 0.1 + 20 * 0.1))
  })
  it('derives components from signals', () => {
    const r = scoreAccount({
      fit: 90,
      signals: [
        { type: 'new_cro', category: 'leadership', strength: 0.9, relevance: 1, confidence: 1, detectedAt: now },
        { type: 'pricing_page_visit', category: 'first_party_intent', strength: 0.85, relevance: 1, confidence: 1, detectedAt: now },
      ],
      now,
    })
    expect(r.timing).toBe(90)
    expect(r.intent).toBe(85)
    expect(r.engagement).toBe(0)
    expect(r.opportunity).toBeGreaterThan(70)
  })
  it('velocity is the delta', () => {
    expect(signalVelocity(81, 54)).toBe(27)
    expect(signalVelocity(81, null)).toBe(0)
  })
})

describe('activation rules', () => {
  const ctx: RuleContext = {
    fit_score: 82, intent_score: 40, timing_score: 90, engagement_score: 0, relationship_score: 0, opportunity_score: 76,
    signal_velocity: 12, pricing_page_visits: 0, employee_count: 200, signal_count: 2, state: 'monitoring',
    signals: { new_cro: daysAgo(11), sdr_hiring: daysAgo(3) }, now,
  }
  it('evaluates AND conditions', () => {
    expect(evaluateRule({ all: [{ field: 'fit_score', op: 'gte', value: 80 }, { field: 'opportunity_score', op: 'gte', value: 75 }] }, ctx)).toBe(true)
    expect(evaluateRule({ all: [{ field: 'pricing_page_visits', op: 'gte', value: 2 }] }, ctx)).toBe(false)
  })
  it('supports signal conditions', () => {
    expect(evaluateRule({ all: [{ field: 'has_signal', op: 'eq', value: true, signal_type: 'new_cro' }, { field: 'days_since_signal', op: 'lte', value: 30, signal_type: 'new_cro' }] }, ctx)).toBe(true)
  })
  it('ORs rules and returns first match', () => {
    const rules = [
      { name: 'pricing', conditions: { all: [{ field: 'pricing_page_visits' as const, op: 'gte' as const, value: 2 }] } },
      { name: 'fit', conditions: { all: [{ field: 'fit_score' as const, op: 'gte' as const, value: 80 }] } },
    ]
    expect(findMatchingRule(rules, ctx)?.name).toBe('fit')
  })
})

describe('state machine', () => {
  it('allows the happy path and blocks skips', () => {
    expect(canTransition('monitoring', 'activated')).toBe(true)
    expect(canTransition('discovered', 'meeting')).toBe(false)
    expect(() => assertTransition('unsubscribed', 'monitoring')).toThrow()
  })
})

describe('pressure & suppression', () => {
  it('blocks after 4 touches per contact in 14 days', () => {
    const touches = [1, 2, 5, 9].map((d) => ({ contactId: 'c1', accountId: 'a1', at: daysAgo(d) }))
    expect(checkContactPressure('c1', 'a1', touches, undefined, now).allowed).toBe(false)
    expect(checkContactPressure('c2', 'a1', touches, undefined, now).allowed).toBe(true)
    expect(checkContactPressure('c1', 'a1', touches.map((t) => ({ ...t, at: daysAgo(20) })), undefined, now).allowed).toBe(true)
  })
  it('blocks after 8 touches per account', () => {
    const touches = Array.from({ length: 8 }, (_, i) => ({ contactId: `c${i}`, accountId: 'a1', at: daysAgo(1) }))
    expect(checkContactPressure('c99', 'a1', touches, undefined, now).allowed).toBe(false)
  })
  it('matches suppression by email/domain', () => {
    const list = [{ scope: 'domain' as const, value: 'bad.com' }, { scope: 'email' as const, value: 'x@y.com', expiresAt: daysAgo(1) }]
    expect(isSuppressed({ domain: 'bad.com' }, list, now).suppressed).toBe(true)
    expect(isSuppressed({ email: 'x@y.com' }, list, now).suppressed).toBe(false)
  })
})

describe('committee mapping', () => {
  it('maps titles to roles', () => {
    expect(inferCommitteeRole('Chief Revenue Officer').role).toBe('economic_buyer')
    expect(inferCommitteeRole('VP Revenue Operations').role).toBe('champion')
    expect(inferCommitteeRole('Head of SDR').role).toBe('user')
    expect(inferCommitteeRole('VP Sales').role).toBe('influencer')
  })
  it('ranks RevOps champion first', () => {
    const ranked = rankContacts([{ title: 'VP Sales' }, { title: 'VP Revenue Operations' }, { title: 'CRO' }])
    expect(ranked[0]!.title).toBe('VP Revenue Operations')
  })
})
