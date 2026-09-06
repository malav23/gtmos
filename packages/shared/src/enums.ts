export const ACCOUNT_STATES = [
  'discovered',
  'enriched',
  'monitoring',
  'activated',
  'researched',
  'ready',
  'contacted',
  'engaged',
  'qualified',
  'meeting',
  'opportunity',
  'customer',
  'nurture',
  'disqualified',
  'unsubscribed',
  'suppressed',
  'lost',
] as const
export type AccountState = (typeof ACCOUNT_STATES)[number]

export const OPPORTUNITY_STAGES = [
  'qualified',
  'discovery',
  'solution',
  'proposal',
  'negotiation',
  'won',
  'lost',
] as const
export type OpportunityStage = (typeof OPPORTUNITY_STAGES)[number]

export const SIGNAL_CATEGORIES = [
  'fit',
  'company_change',
  'leadership',
  'hiring',
  'technology',
  'first_party_intent',
  'engagement',
  'negative',
] as const
export type SignalCategory = (typeof SIGNAL_CATEGORIES)[number]

/** Canonical signal types with default category and base strength. */
export const SIGNAL_TYPES = {
  funding: { category: 'company_change', strength: 0.7, halfLifeDays: 60 },
  acquisition: { category: 'company_change', strength: 0.6, halfLifeDays: 60 },
  expansion: { category: 'company_change', strength: 0.5, halfLifeDays: 45 },
  layoffs: { category: 'negative', strength: 0.6, halfLifeDays: 45 },
  restructuring: { category: 'company_change', strength: 0.5, halfLifeDays: 45 },
  product_launch: { category: 'company_change', strength: 0.4, halfLifeDays: 30 },
  new_office: { category: 'company_change', strength: 0.3, halfLifeDays: 45 },
  new_cro: { category: 'leadership', strength: 0.9, halfLifeDays: 90 },
  new_vp_sales: { category: 'leadership', strength: 0.8, halfLifeDays: 90 },
  new_vp_revops: { category: 'leadership', strength: 0.85, halfLifeDays: 90 },
  new_cmo: { category: 'leadership', strength: 0.5, halfLifeDays: 90 },
  new_sales_leader: { category: 'leadership', strength: 0.7, halfLifeDays: 90 },
  new_ops_leader: { category: 'leadership', strength: 0.6, halfLifeDays: 90 },
  sales_hiring_spike: { category: 'hiring', strength: 0.75, halfLifeDays: 45 },
  sdr_hiring: { category: 'hiring', strength: 0.7, halfLifeDays: 45 },
  revops_hiring: { category: 'hiring', strength: 0.7, halfLifeDays: 45 },
  marketing_hiring: { category: 'hiring', strength: 0.4, halfLifeDays: 45 },
  technical_hiring: { category: 'hiring', strength: 0.4, halfLifeDays: 45 },
  crm_adoption: { category: 'technology', strength: 0.5, halfLifeDays: 90 },
  crm_migration: { category: 'technology', strength: 0.6, halfLifeDays: 90 },
  sales_engagement_tool: { category: 'technology', strength: 0.5, halfLifeDays: 120 },
  competitor_installed: { category: 'technology', strength: 0.65, halfLifeDays: 120 },
  competitor_removed: { category: 'technology', strength: 0.8, halfLifeDays: 60 },
  new_data_platform: { category: 'technology', strength: 0.4, halfLifeDays: 90 },
  website_visit: { category: 'first_party_intent', strength: 0.4, halfLifeDays: 14 },
  pricing_page_visit: { category: 'first_party_intent', strength: 0.85, halfLifeDays: 14 },
  case_study_view: { category: 'first_party_intent', strength: 0.5, halfLifeDays: 14 },
  competitor_page_view: { category: 'first_party_intent', strength: 0.6, halfLifeDays: 14 },
  comparison_page_view: { category: 'first_party_intent', strength: 0.7, halfLifeDays: 14 },
  demo_request: { category: 'first_party_intent', strength: 1.0, halfLifeDays: 30 },
  content_download: { category: 'first_party_intent', strength: 0.5, halfLifeDays: 21 },
  multi_visitor: { category: 'first_party_intent', strength: 0.8, halfLifeDays: 14 },
  email_delivered: { category: 'engagement', strength: 0.1, halfLifeDays: 14 },
  email_opened: { category: 'engagement', strength: 0.2, halfLifeDays: 14 },
  email_clicked: { category: 'engagement', strength: 0.5, halfLifeDays: 14 },
  email_replied: { category: 'engagement', strength: 0.7, halfLifeDays: 30 },
  positive_reply: { category: 'engagement', strength: 1.0, halfLifeDays: 60 },
  referral: { category: 'engagement', strength: 0.9, halfLifeDays: 60 },
  meeting_booked: { category: 'engagement', strength: 1.0, halfLifeDays: 90 },
  linkedin_connected: { category: 'engagement', strength: 0.5, halfLifeDays: 30 },
  linkedin_replied: { category: 'engagement', strength: 0.7, halfLifeDays: 30 },
  unsubscribe: { category: 'negative', strength: 1.0, halfLifeDays: 365 },
  budget_freeze: { category: 'negative', strength: 0.8, halfLifeDays: 90 },
  downsizing: { category: 'negative', strength: 0.7, halfLifeDays: 90 },
  negative_reply: { category: 'negative', strength: 0.9, halfLifeDays: 180 },
  bought_competitor: { category: 'negative', strength: 0.9, halfLifeDays: 365 },
  unreachable: { category: 'negative', strength: 0.5, halfLifeDays: 90 },
} as const satisfies Record<string, { category: SignalCategory; strength: number; halfLifeDays: number }>
export type SignalType = keyof typeof SIGNAL_TYPES
export const SIGNAL_TYPE_LIST = Object.keys(SIGNAL_TYPES) as SignalType[]

export const REPLY_CLASSES = [
  'positive',
  'interested',
  'meeting_request',
  'question',
  'referral',
  'not_now',
  'send_info',
  'wrong_person',
  'already_solved',
  'not_interested',
  'unsubscribe',
  'ooo',
  'bounce',
  'auto_reply',
] as const
export type ReplyClass = (typeof REPLY_CLASSES)[number]
export const POSITIVE_REPLY_CLASSES: ReplyClass[] = ['positive', 'interested', 'meeting_request', 'referral']

export const TASK_TYPES = [
  'reply_to_prospect',
  'linkedin_research',
  'linkedin_connect',
  'linkedin_message',
  'follow_up',
  'call',
  'research',
  'review_account',
  'prepare_meeting',
  'qualify_meeting',
] as const
export type TaskType = (typeof TASK_TYPES)[number]
export const TASK_STATUSES = ['open', 'in_progress', 'done', 'skipped'] as const
export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const

export const COMMITTEE_ROLES = [
  'economic_buyer',
  'champion',
  'operational_owner',
  'user',
  'influencer',
  'technical_buyer',
  'blocker',
] as const
export type CommitteeRole = (typeof COMMITTEE_ROLES)[number]

export const CHANNELS = ['email', 'linkedin', 'call'] as const
export type Channel = (typeof CHANNELS)[number]

export const SEQUENCE_STEP_TYPES = [
  'email',
  'linkedin_research',
  'linkedin_connect',
  'linkedin_message',
  'call',
  'wait',
] as const
export type SequenceStepType = (typeof SEQUENCE_STEP_TYPES)[number]

export const QA_VERDICTS = ['approve', 'rewrite', 'research_more', 'suppress', 'human_review'] as const
export type QaVerdict = (typeof QA_VERDICTS)[number]

export const NBA_ACTIONS = [
  'send_email',
  'wait',
  'linkedin_connect',
  'linkedin_message',
  'contact_another_persona',
  'ask_referral',
  'research_more',
  'call',
  'nurture',
  'stop_outreach',
  'route_to_sales',
  'book_meeting',
] as const
export type NbaAction = (typeof NBA_ACTIONS)[number]

export const TIERS = ['A', 'B'] as const
export type Tier = (typeof TIERS)[number]

export const CAMPAIGN_STATUSES = ['draft', 'active', 'paused', 'completed', 'archived'] as const
export const ENROLLMENT_STATUSES = ['pending', 'qa', 'approved', 'active', 'paused', 'stopped', 'completed', 'rejected'] as const
export const MESSAGE_STATUSES = ['draft', 'approved', 'rejected', 'queued', 'sent', 'delivered', 'bounced', 'replied'] as const
export const MEETING_STATUSES = ['scheduled', 'completed', 'no_show', 'cancelled', 'rescheduled'] as const
export const REPLY_STATUSES = ['new', 'handled', 'snoozed', 'archived'] as const
export const RECOMMENDATION_STATUSES = ['pending', 'approved', 'rejected', 'applied'] as const
export const AGENT_RUN_STATUSES = ['running', 'succeeded', 'failed', 'skipped'] as const
export const SUPPRESSION_SCOPES = ['email', 'domain', 'contact', 'account'] as const
export const CONTACT_STATES = ['active', 'paused', 'suppressed', 'unsubscribed', 'bounced'] as const

export const AGENTS = [
  'orchestrator',
  'icp',
  'sourcing',
  'signal',
  'scoring',
  'research',
  'strategy',
  'messaging',
  'qa',
  'reply',
  'next_best_action',
  'optimization',
] as const
export type AgentName = (typeof AGENTS)[number]

export const ACTIVITY_TYPES = [
  'account_sourced',
  'account_enriched',
  'account_activated',
  'state_changed',
  'signal_detected',
  'score_changed',
  'contact_discovered',
  'research_completed',
  'strategy_completed',
  'message_drafted',
  'message_qa',
  'email_sent',
  'email_delivered',
  'email_opened',
  'email_clicked',
  'email_bounced',
  'email_replied',
  'linkedin_task_created',
  'linkedin_connect_sent',
  'linkedin_connected',
  'linkedin_message_sent',
  'linkedin_replied',
  'reply_classified',
  'task_created',
  'task_completed',
  'meeting_booked',
  'meeting_qualified',
  'opportunity_created',
  'opportunity_stage_changed',
  'note_added',
  'suppressed',
  'enrolled',
  'sequence_stopped',
] as const
export type ActivityType = (typeof ACTIVITY_TYPES)[number]

export const EVENT_NAMES = [
  'account.created',
  'account.enriched',
  'account.score_changed',
  'account.activated',
  'account.state_changed',
  'signal.detected',
  'signal.expired',
  'contact.created',
  'contact.enriched',
  'campaign.enrolled',
  'sequence.step_due',
  'email.sent',
  'email.delivered',
  'email.opened',
  'email.clicked',
  'email.replied',
  'email.bounced',
  'linkedin.task_created',
  'linkedin.connected',
  'linkedin.replied',
  'reply.classified',
  'meeting.booked',
  'meeting.qualified',
  'opportunity.created',
  'opportunity.stage_changed',
] as const
export type EventName = (typeof EVENT_NAMES)[number]

export const SCORE_WEIGHTS = { fit: 0.35, intent: 0.25, timing: 0.2, engagement: 0.1, relationship: 0.1 } as const
export const DEFAULT_PRESSURE_LIMITS = {
  perContactTouches: 4,
  perContactWindowDays: 14,
  perAccountTouches: 8,
  perAccountWindowDays: 14,
} as const

/** pg-boss queue names shared by API and worker. */
export const JOBS = {
  events: 'events',
  sourceIcp: 'source-icp',
  enrichAccount: 'enrich-account',
  pollSignals: 'poll-signals',
  scoreAccount: 'score-account',
  activationPipeline: 'activation-pipeline',
  researchAccount: 'research-account',
  enroll: 'enroll',
  sequenceStep: 'sequence-step',
  syncManyreach: 'sync-manyreach',
  dailyMaintenance: 'daily-maintenance',
  nbaAccount: 'nba-account',
  classifyReply: 'classify-reply',
  optimize: 'optimize',
} as const
export type JobName = (typeof JOBS)[keyof typeof JOBS]
