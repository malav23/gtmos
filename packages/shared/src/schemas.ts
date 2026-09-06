import { z } from 'zod'
import {
  ACCOUNT_STATES,
  CHANNELS,
  COMMITTEE_ROLES,
  NBA_ACTIONS,
  QA_VERDICTS,
  REPLY_CLASSES,
  SEQUENCE_STEP_TYPES,
  SIGNAL_CATEGORIES,
  SIGNAL_TYPE_LIST,
  TIERS,
} from './enums'

export const icpDefinitionSchema = z.object({
  company: z.object({
    industries: z.array(z.string()).default([]),
    keywords: z.array(z.string()).default([]),
    employees: z.object({ min: z.number().int().optional(), max: z.number().int().optional() }).default({}),
    revenue: z.object({ min: z.number().optional(), max: z.number().optional() }).default({}),
    geography: z.array(z.string()).default([]),
    technologies: z
      .object({ include: z.array(z.string()).default([]), exclude: z.array(z.string()).default([]) })
      .default({ include: [], exclude: [] }),
    funding_stages: z.array(z.string()).default([]),
    sales_team_size: z.object({ min: z.number().int().optional(), max: z.number().int().optional() }).default({}),
    business_models: z.array(z.string()).default([]),
    exclude_domains: z.array(z.string()).default([]),
  }),
  personas: z
    .array(
      z.object({
        title: z.string(),
        titles: z.array(z.string()).default([]),
        seniorities: z.array(z.string()).default([]),
        committee_role: z.enum(COMMITTEE_ROLES).optional(),
        priority: z.number().int().min(1).max(10).default(5),
      }),
    )
    .default([]),
  offer: z
    .object({
      product: z.string().optional(),
      value_proposition: z.string().optional(),
      proof_points: z.array(z.string()).default([]),
      competitors: z.array(z.string()).default([]),
    })
    .default({ proof_points: [], competitors: [] }),
})
export type IcpDefinition = z.infer<typeof icpDefinitionSchema>

export const ruleFieldSchema = z.enum([
  'fit_score',
  'intent_score',
  'timing_score',
  'engagement_score',
  'relationship_score',
  'opportunity_score',
  'signal_velocity',
  'pricing_page_visits',
  'employee_count',
  'signal_count',
  'has_signal',
  'days_since_signal',
  'state',
])
export const ruleOpSchema = z.enum(['gte', 'gt', 'lte', 'lt', 'eq', 'neq', 'in', 'contains'])
export const ruleConditionSchema = z.object({
  field: ruleFieldSchema,
  op: ruleOpSchema,
  value: z.union([z.number(), z.string(), z.boolean(), z.array(z.string())]),
  /** for has_signal / days_since_signal */
  signal_type: z.enum(SIGNAL_TYPE_LIST as [string, ...string[]]).optional(),
})
export const activationRuleSchema = z.object({
  all: z.array(ruleConditionSchema).min(1),
})
export type RuleCondition = z.infer<typeof ruleConditionSchema>
export type ActivationRule = z.infer<typeof activationRuleSchema>

export const componentScoresSchema = z.object({
  fit: z.number().min(0).max(100),
  intent: z.number().min(0).max(100),
  timing: z.number().min(0).max(100),
  engagement: z.number().min(0).max(100),
  relationship: z.number().min(0).max(100),
})
export type ComponentScores = z.infer<typeof componentScoresSchema>

export const salesHypothesisSchema = z.object({
  persona: z.string(),
  problem_hypothesis: z.string(),
  persona_pain: z.string(),
  why_now: z.string(),
  relevant_signals: z.array(z.string()),
  likely_kpi: z.string(),
  likely_objection: z.string(),
  best_angle: z.string(),
  proof_point: z.string(),
  cta: z.string(),
  confidence: z.number().min(0).max(1),
})
export type SalesHypothesis = z.infer<typeof salesHypothesisSchema>

export const salesStrategySchema = z.object({
  primary_persona: z.string(),
  primary_contact_id: z.string().nullable(),
  secondary_persona: z.string().nullable(),
  secondary_contact_id: z.string().nullable(),
  channel_order: z.array(z.enum(CHANNELS)).min(1),
  pain: z.string(),
  angle: z.string(),
  proof: z.string(),
  cta: z.string(),
  personalization_anchor: z.string(),
  tier: z.enum(TIERS),
  rationale: z.string(),
})
export type SalesStrategy = z.infer<typeof salesStrategySchema>

export const draftedMessageSchema = z.object({
  channel: z.enum(CHANNELS),
  subject: z.string().nullable(),
  body: z.string(),
  observation: z.string(),
  problem_hypothesis: z.string(),
  value: z.string(),
  cta: z.string(),
  word_count: z.number().int(),
})
export type DraftedMessage = z.infer<typeof draftedMessageSchema>

export const qaResultSchema = z.object({
  verdict: z.enum(QA_VERDICTS),
  issues: z.array(z.object({ code: z.string(), detail: z.string(), severity: z.enum(['low', 'medium', 'high']) })),
  rewrite_instructions: z.string().nullable(),
  confidence: z.number().min(0).max(1),
})
export type QaResult = z.infer<typeof qaResultSchema>

export const replyClassificationSchema = z.object({
  classification: z.enum(REPLY_CLASSES),
  confidence: z.number().min(0).max(1),
  next_action: z.enum(['human_handoff', 'auto_reply', 'stop_sequence', 'pause_sequence', 'suppress', 'ignore', 'activate_referral']),
  summary: z.string(),
  suggested_reply: z.string().nullable(),
  referral: z.object({ name: z.string().nullable(), title: z.string().nullable(), email: z.string().nullable() }).nullable(),
})
export type ReplyClassification = z.infer<typeof replyClassificationSchema>

export const nextBestActionSchema = z.object({
  action: z.enum(NBA_ACTIONS),
  contact_id: z.string().nullable(),
  contact_name: z.string().nullable(),
  channel: z.enum(CHANNELS).nullable(),
  angle: z.string().nullable(),
  reasons: z.array(z.string()),
  due_in_hours: z.number().int().nullable(),
  confidence: z.number().min(0).max(1),
})
export type NextBestAction = z.infer<typeof nextBestActionSchema>

export const campaignHypothesisSchema = z.object({
  segment: z.string(),
  persona: z.string(),
  trigger: z.string(),
  problem: z.string(),
  angle: z.string(),
  offer: z.string(),
  cta: z.string(),
})
export type CampaignHypothesis = z.infer<typeof campaignHypothesisSchema>

export const sequenceStepSchema = z.object({
  position: z.number().int(),
  day_offset: z.number().int().min(0),
  type: z.enum(SEQUENCE_STEP_TYPES),
  channel: z.enum(CHANNELS),
  label: z.string(),
  template: z.string().nullable(),
  stop_on_reply: z.boolean().default(true),
})
export type SequenceStep = z.infer<typeof sequenceStepSchema>

export const signalInputSchema = z.object({
  type: z.enum(SIGNAL_TYPE_LIST as [string, ...string[]]),
  category: z.enum(SIGNAL_CATEGORIES).optional(),
  source: z.string(),
  title: z.string(),
  description: z.string().optional(),
  strength: z.number().min(0).max(1).optional(),
  relevance: z.number().min(0).max(1).default(1),
  confidence: z.number().min(0).max(1).default(1),
  detected_at: z.coerce.date().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})
export type SignalInput = z.infer<typeof signalInputSchema>

export const accountStateSchema = z.enum(ACCOUNT_STATES)
