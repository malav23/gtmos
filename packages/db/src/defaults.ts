import type { ActivationRule } from '@gtmos/shared'
import { DEFAULT_PRESSURE_LIMITS, SCORE_WEIGHTS } from '@gtmos/shared'
import type { WorkspaceSettings } from './schema/tables'

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  pressureLimits: { ...DEFAULT_PRESSURE_LIMITS },
  scoreWeights: { ...SCORE_WEIGHTS },
  offer: {
    product: 'Agentic Outbound GTMOS',
    valueProposition: 'An account-first, signal-driven outbound system that finds the right accounts at the right moment and turns buying windows into qualified conversations.',
    proofPoints: [],
    competitors: [],
    senderName: '',
    senderTitle: '',
    company: '',
  },
  policies: { maxEmailWords: 90, maxLinkedInChars: 300, requireHumanReviewTierA: true, autoEnroll: false, generateFollowUps: true },
  apollo: { dailyCreditBudget: 200, signalPollEnabled: true },
}

export const DEFAULT_SIGNAL_RULES: { name: string; description: string; conditions: ActivationRule; priority: number; tier: 'A' | 'B' }[] = [
  {
    name: 'High fit + high opportunity',
    description: 'Fit ≥ 80 and opportunity ≥ 75',
    priority: 10,
    tier: 'B',
    conditions: { all: [{ field: 'fit_score', op: 'gte', value: 80 }, { field: 'opportunity_score', op: 'gte', value: 75 }] },
  },
  {
    name: 'Pricing intent',
    description: '2+ pricing page visits and fit ≥ 70',
    priority: 5,
    tier: 'A',
    conditions: { all: [{ field: 'pricing_page_visits', op: 'gte', value: 2 }, { field: 'fit_score', op: 'gte', value: 70 }] },
  },
  {
    name: 'New CRO + sales hiring',
    description: 'New CRO within 60 days, sales hiring signal, fit ≥ 75',
    priority: 1,
    tier: 'A',
    conditions: {
      all: [
        { field: 'has_signal', op: 'eq', value: true, signal_type: 'new_cro' },
        { field: 'days_since_signal', op: 'lte', value: 60, signal_type: 'new_cro' },
        { field: 'has_signal', op: 'eq', value: true, signal_type: 'sales_hiring_spike' },
        { field: 'fit_score', op: 'gte', value: 75 },
      ],
    },
  },
]

export const DEFAULT_SEQUENCE_STEPS = [
  { position: 1, day_offset: 0, type: 'email', channel: 'email', label: 'Email 1 — observation + hypothesis', template: null, stop_on_reply: true },
  { position: 2, day_offset: 2, type: 'linkedin_research', channel: 'linkedin', label: 'LinkedIn profile research', template: null, stop_on_reply: true },
  { position: 3, day_offset: 3, type: 'linkedin_connect', channel: 'linkedin', label: 'LinkedIn connection request', template: null, stop_on_reply: true },
  { position: 4, day_offset: 5, type: 'email', channel: 'email', label: 'Email 2 — proof point', template: null, stop_on_reply: true },
  { position: 5, day_offset: 8, type: 'linkedin_message', channel: 'linkedin', label: 'LinkedIn message', template: null, stop_on_reply: true },
  { position: 6, day_offset: 11, type: 'email', channel: 'email', label: 'Email 3 — alternative angle', template: null, stop_on_reply: true },
  { position: 7, day_offset: 16, type: 'email', channel: 'email', label: 'Email 4 — close the loop', template: null, stop_on_reply: true },
] as const
