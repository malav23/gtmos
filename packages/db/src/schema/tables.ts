import { relations, sql } from 'drizzle-orm'
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import type {
  ActivationRule,
  CampaignHypothesis,
  IcpDefinition,
  NextBestAction,
  QaResult,
  ReplyClassification,
  SalesHypothesis,
  SalesStrategy,
  SequenceStep,
} from '@gtmos/shared'
import * as e from './enums'

const id = () => uuid('id').primaryKey().defaultRandom()
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date())
const ws = () => uuid('workspace_id').notNull().references(() => workspaces.id, { onDelete: 'cascade' })

export interface WorkspaceSettings {
  pressureLimits: { perContactTouches: number; perContactWindowDays: number; perAccountTouches: number; perAccountWindowDays: number }
  scoreWeights: { fit: number; intent: number; timing: number; engagement: number; relationship: number }
  offer: { product: string; valueProposition: string; proofPoints: string[]; competitors: string[]; senderName: string; senderTitle: string; company: string }
  policies: { maxEmailWords: number; maxLinkedInChars: number; requireHumanReviewTierA: boolean; autoEnroll: boolean; generateFollowUps: boolean }
  apollo: { dailyCreditBudget: number; signalPollEnabled: boolean }
}

export const workspaces = pgTable('workspaces', {
  id: id(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  settings: jsonb('settings').$type<WorkspaceSettings>().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const users = pgTable('users', {
  id: id(),
  workspaceId: ws(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  createdAt: createdAt(),
})

export const icps = pgTable(
  'icps',
  {
    id: id(),
    workspaceId: ws(),
    name: text('name').notNull(),
    description: text('description'),
    definition: jsonb('definition').$type<IcpDefinition>().notNull(),
    version: integer('version').notNull().default(1),
    isActive: boolean('is_active').notNull().default(true),
    estimatedTam: integer('estimated_tam'),
    apolloQuery: jsonb('apollo_query').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('icps_ws_idx').on(t.workspaceId)],
)

export const icpVersions = pgTable('icp_versions', {
  id: id(),
  icpId: uuid('icp_id').notNull().references(() => icps.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  definition: jsonb('definition').$type<IcpDefinition>().notNull(),
  note: text('note'),
  createdAt: createdAt(),
})

export const accounts = pgTable(
  'accounts',
  {
    id: id(),
    workspaceId: ws(),
    icpId: uuid('icp_id').references(() => icps.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    domain: text('domain'),
    apolloId: text('apollo_id'),
    website: text('website'),
    linkedinUrl: text('linkedin_url'),
    description: text('description'),
    industry: text('industry'),
    keywords: jsonb('keywords').$type<string[]>().default([]),
    employeeCount: integer('employee_count'),
    revenue: numeric('revenue', { mode: 'number' }),
    revenueRange: text('revenue_range'),
    hqCity: text('hq_city'),
    hqState: text('hq_state'),
    hqCountry: text('hq_country'),
    fundingStage: text('funding_stage'),
    totalFunding: numeric('total_funding', { mode: 'number' }),
    lastFundingAt: timestamp('last_funding_at', { withTimezone: true }),
    technologies: jsonb('technologies').$type<string[]>().default([]),
    salesTeamSize: integer('sales_team_size'),
    growthIndicators: jsonb('growth_indicators').$type<Record<string, unknown>>().default({}),
    state: e.accountStateEnum('state').notNull().default('discovered'),
    tier: e.tierEnum('tier'),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
    potentialValue: numeric('potential_value', { mode: 'number' }),
    whyNow: text('why_now'),
    salesHypothesis: jsonb('sales_hypothesis').$type<SalesHypothesis>(),
    strategy: jsonb('strategy').$type<SalesStrategy>(),
    nextBestAction: jsonb('next_best_action').$type<NextBestAction>(),
    currentCampaignId: uuid('current_campaign_id'),
    activatedBy: text('activated_by'),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    lastEnrichedAt: timestamp('last_enriched_at', { withTimezone: true }),
    lastSignalPollAt: timestamp('last_signal_poll_at', { withTimezone: true }),
    lastActivityAt: timestamp('last_activity_at', { withTimezone: true }),
    raw: jsonb('raw').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('accounts_ws_domain_uq').on(t.workspaceId, t.domain),
    index('accounts_ws_state_idx').on(t.workspaceId, t.state),
    index('accounts_apollo_idx').on(t.apolloId),
  ],
)

export const accountScores = pgTable('account_scores', {
  accountId: uuid('account_id').primaryKey().references(() => accounts.id, { onDelete: 'cascade' }),
  fit: integer('fit').notNull().default(0),
  intent: integer('intent').notNull().default(0),
  timing: integer('timing').notNull().default(0),
  engagement: integer('engagement').notNull().default(0),
  relationship: integer('relationship').notNull().default(0),
  opportunity: integer('opportunity').notNull().default(0),
  velocity: integer('velocity').notNull().default(0),
  negativePenalty: integer('negative_penalty').notNull().default(0),
  breakdown: jsonb('breakdown').$type<Record<string, unknown>>(),
  computedAt: timestamp('computed_at', { withTimezone: true }).notNull().defaultNow(),
})

export const scoreHistory = pgTable(
  'score_history',
  {
    id: id(),
    accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    fit: integer('fit').notNull(),
    intent: integer('intent').notNull(),
    timing: integer('timing').notNull(),
    engagement: integer('engagement').notNull(),
    relationship: integer('relationship').notNull(),
    opportunity: integer('opportunity').notNull(),
    snapshotDate: timestamp('snapshot_date', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('score_history_acct_idx').on(t.accountId, t.snapshotDate)],
)

export const contacts = pgTable(
  'contacts',
  {
    id: id(),
    workspaceId: ws(),
    accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    apolloId: text('apollo_id'),
    firstName: text('first_name'),
    lastName: text('last_name'),
    title: text('title'),
    seniority: text('seniority'),
    email: text('email'),
    emailStatus: text('email_status'),
    phone: text('phone'),
    linkedinUrl: text('linkedin_url'),
    city: text('city'),
    country: text('country'),
    persona: text('persona'),
    committeeRole: e.committeeRoleEnum('committee_role'),
    priority: integer('priority').notNull().default(5),
    isPrimary: boolean('is_primary').notNull().default(false),
    state: e.contactStateEnum('state').notNull().default('active'),
    linkedinConnected: boolean('linkedin_connected').notNull().default(false),
    lastContactedAt: timestamp('last_contacted_at', { withTimezone: true }),
    lastEnrichedAt: timestamp('last_enriched_at', { withTimezone: true }),
    raw: jsonb('raw').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('contacts_ws_acct_idx').on(t.workspaceId, t.accountId),
    uniqueIndex('contacts_ws_email_uq').on(t.workspaceId, t.email),
  ],
)

export const signals = pgTable(
  'signals',
  {
    id: id(),
    workspaceId: ws(),
    accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    category: e.signalCategoryEnum('category').notNull(),
    type: text('type').notNull(),
    source: text('source').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    strength: real('strength').notNull(),
    relevance: real('relevance').notNull().default(1),
    confidence: real('confidence').notNull().default(1),
    scoreImpact: integer('score_impact').notNull().default(0),
    isNegative: boolean('is_negative').notNull().default(false),
    detectedAt: timestamp('detected_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    dedupeKey: text('dedupe_key'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}),
    createdAt: createdAt(),
  },
  (t) => [
    index('signals_acct_idx').on(t.accountId, t.detectedAt),
    uniqueIndex('signals_dedupe_uq').on(t.workspaceId, t.dedupeKey),
  ],
)

export const signalRules = pgTable('signal_rules', {
  id: id(),
  workspaceId: ws(),
  name: text('name').notNull(),
  description: text('description'),
  conditions: jsonb('conditions').$type<ActivationRule>().notNull(),
  isActive: boolean('is_active').notNull().default(true),
  priority: integer('priority').notNull().default(100),
  tier: e.tierEnum('tier').default('B'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const intentEvents = pgTable(
  'intent_events',
  {
    id: id(),
    workspaceId: ws(),
    accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    type: text('type').notNull(),
    url: text('url'),
    visitorKey: text('visitor_key'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}),
  },
  (t) => [index('intent_acct_idx').on(t.accountId, t.occurredAt)],
)

export const sequences = pgTable('sequences', {
  id: id(),
  workspaceId: ws(),
  name: text('name').notNull(),
  description: text('description'),
  steps: jsonb('steps').$type<SequenceStep[]>().notNull().default([]),
  stopOnReply: boolean('stop_on_reply').notNull().default(true),
  stopOnLinkedinAccept: boolean('stop_on_linkedin_accept').notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export interface CampaignVariant { key: string; dimension: 'pain' | 'angle' | 'proof' | 'cta' | 'structure' | 'channel_order'; value: string; weight: number }
export interface CampaignStats { enrolled: number; sent: number; opened: number; clicked: number; replied: number; positive: number; meetings: number; bounced: number; syncedAt?: string }

export const campaigns = pgTable(
  'campaigns',
  {
    id: id(),
    workspaceId: ws(),
    icpId: uuid('icp_id').references(() => icps.id, { onDelete: 'set null' }),
    sequenceId: uuid('sequence_id').references(() => sequences.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    status: e.campaignStatusEnum('status').notNull().default('draft'),
    hypothesis: jsonb('hypothesis').$type<CampaignHypothesis>().notNull(),
    variants: jsonb('variants').$type<CampaignVariant[]>().notNull().default([]),
    manyreachCampaignId: integer('manyreach_campaign_id'),
    manyreachListId: integer('manyreach_list_id'),
    tier: e.tierEnum('tier').notNull().default('B'),
    stats: jsonb('stats').$type<CampaignStats>().notNull().default({ enrolled: 0, sent: 0, opened: 0, clicked: 0, replied: 0, positive: 0, meetings: 0, bounced: 0 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('campaigns_ws_idx').on(t.workspaceId, t.status)],
)

export const enrollments = pgTable(
  'enrollments',
  {
    id: id(),
    workspaceId: ws(),
    campaignId: uuid('campaign_id').notNull().references(() => campaigns.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').notNull().references(() => contacts.id, { onDelete: 'cascade' }),
    sequenceId: uuid('sequence_id').references(() => sequences.id, { onDelete: 'set null' }),
    status: e.enrollmentStatusEnum('status').notNull().default('pending'),
    tier: e.tierEnum('tier').notNull().default('B'),
    currentStep: integer('current_step').notNull().default(0),
    nextStepAt: timestamp('next_step_at', { withTimezone: true }),
    variantKey: text('variant_key'),
    strategy: jsonb('strategy').$type<SalesStrategy>(),
    manyreachEmailId: integer('manyreach_email_id'),
    enrolledAt: timestamp('enrolled_at', { withTimezone: true }),
    stoppedAt: timestamp('stopped_at', { withTimezone: true }),
    stopReason: text('stop_reason'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('enrollments_acct_idx').on(t.accountId),
    uniqueIndex('enrollments_campaign_contact_uq').on(t.campaignId, t.contactId),
  ],
)

export const messages = pgTable(
  'messages',
  {
    id: id(),
    workspaceId: ws(),
    enrollmentId: uuid('enrollment_id').references(() => enrollments.id, { onDelete: 'cascade' }),
    campaignId: uuid('campaign_id').references(() => campaigns.id, { onDelete: 'set null' }),
    accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    channel: e.channelEnum('channel').notNull(),
    stepPosition: integer('step_position').notNull().default(1),
    subject: text('subject'),
    body: text('body').notNull(),
    variant: jsonb('variant').$type<{ angle?: string; pain?: string; proof?: string; cta?: string; observation?: string }>().default({}),
    qaVerdict: e.qaVerdictEnum('qa_verdict'),
    qaResult: jsonb('qa_result').$type<QaResult>(),
    status: e.messageStatusEnum('status').notNull().default('draft'),
    externalId: text('external_id'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('messages_acct_idx').on(t.accountId, t.createdAt)],
)

export const activities = pgTable(
  'activities',
  {
    id: id(),
    workspaceId: ws(),
    accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    type: text('type').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    channel: e.channelEnum('channel'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index('activities_acct_idx').on(t.accountId, t.occurredAt), index('activities_ws_time_idx').on(t.workspaceId, t.occurredAt)],
)

export const replies = pgTable(
  'replies',
  {
    id: id(),
    workspaceId: ws(),
    accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    campaignId: uuid('campaign_id').references(() => campaigns.id, { onDelete: 'set null' }),
    messageId: uuid('message_id').references(() => messages.id, { onDelete: 'set null' }),
    channel: e.channelEnum('channel').notNull(),
    direction: text('direction').notNull().default('inbound'),
    fromEmail: text('from_email'),
    subject: text('subject'),
    body: text('body').notNull(),
    externalId: text('external_id'),
    threadKey: text('thread_key'),
    classification: e.replyClassEnum('classification'),
    classificationResult: jsonb('classification_result').$type<ReplyClassification>(),
    confidence: real('confidence'),
    status: e.replyStatusEnum('status').notNull().default('new'),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
    handledAt: timestamp('handled_at', { withTimezone: true }),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    raw: jsonb('raw').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [
    index('replies_ws_status_idx').on(t.workspaceId, t.status, t.receivedAt),
    uniqueIndex('replies_external_uq').on(t.workspaceId, t.externalId),
  ],
)

export const tasks = pgTable(
  'tasks',
  {
    id: id(),
    workspaceId: ws(),
    accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    enrollmentId: uuid('enrollment_id').references(() => enrollments.id, { onDelete: 'set null' }),
    replyId: uuid('reply_id').references(() => replies.id, { onDelete: 'set null' }),
    type: e.taskTypeEnum('type').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    priority: e.taskPriorityEnum('priority').notNull().default('medium'),
    status: e.taskStatusEnum('status').notNull().default('open'),
    dueAt: timestamp('due_at', { withTimezone: true }),
    sourceEvent: text('source_event'),
    suggestedCopy: text('suggested_copy'),
    outcome: text('outcome'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('tasks_ws_status_due_idx').on(t.workspaceId, t.status, t.dueAt)],
)

export const opportunities = pgTable(
  'opportunities',
  {
    id: id(),
    workspaceId: ws(),
    accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    stage: e.opportunityStageEnum('stage').notNull().default('qualified'),
    value: numeric('value', { mode: 'number' }).notNull().default(0),
    probability: integer('probability').notNull().default(20),
    closeDate: timestamp('close_date', { withTimezone: true }),
    sourceCampaignId: uuid('source_campaign_id').references(() => campaigns.id, { onDelete: 'set null' }),
    sourceSignalId: uuid('source_signal_id').references(() => signals.id, { onDelete: 'set null' }),
    sourceSignalType: text('source_signal_type'),
    notes: text('notes'),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('opps_ws_stage_idx').on(t.workspaceId, t.stage)],
)

export const meetings = pgTable(
  'meetings',
  {
    id: id(),
    workspaceId: ws(),
    accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    campaignId: uuid('campaign_id').references(() => campaigns.id, { onDelete: 'set null' }),
    sourceSignalId: uuid('source_signal_id').references(() => signals.id, { onDelete: 'set null' }),
    sourceSignalType: text('source_signal_type'),
    opportunityId: uuid('opportunity_id').references(() => opportunities.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    status: e.meetingStatusEnum('status').notNull().default('scheduled'),
    qualified: boolean('qualified'),
    notes: text('notes'),
    nextStep: text('next_step'),
    estimatedValue: numeric('estimated_value', { mode: 'number' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('meetings_ws_time_idx').on(t.workspaceId, t.scheduledAt)],
)

export const notes = pgTable('notes', {
  id: id(),
  workspaceId: ws(),
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
  authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
  body: text('body').notNull(),
  createdAt: createdAt(),
})

export const suppressions = pgTable(
  'suppressions',
  {
    id: id(),
    workspaceId: ws(),
    scope: e.suppressionScopeEnum('scope').notNull(),
    value: text('value').notNull(),
    reason: text('reason').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('suppressions_uq').on(t.workspaceId, t.scope, t.value)],
)

export interface MailboxStats { sent: number; delivered: number; bounced: number; replied: number; positive: number; unsubscribed: number; dailyVolume: number; syncedAt?: string }

export const mailboxes = pgTable('mailboxes', {
  id: id(),
  workspaceId: ws(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  provider: text('provider'),
  manyreachSenderId: integer('manyreach_sender_id'),
  dailyCap: integer('daily_cap').notNull().default(20),
  healthScore: integer('health_score').notNull().default(100),
  paused: boolean('paused').notNull().default(false),
  hasErrors: boolean('has_errors').notNull().default(false),
  activeCampaigns: jsonb('active_campaigns').$type<number[]>().default([]),
  stats: jsonb('stats').$type<MailboxStats>().notNull().default({ sent: 0, delivered: 0, bounced: 0, replied: 0, positive: 0, unsubscribed: 0, dailyVolume: 0 }),
  warning: text('warning'),
  updatedAt: updatedAt(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('mailboxes_ws_email_uq').on(t.workspaceId, t.email)])

export const experiments = pgTable('experiments', {
  id: id(),
  workspaceId: ws(),
  campaignId: uuid('campaign_id').references(() => campaigns.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  dimension: text('dimension').notNull(),
  variants: jsonb('variants').$type<{ key: string; value: string; sent: number; positive: number; meetings: number }[]>().notNull().default([]),
  status: text('status').notNull().default('running'),
  winner: text('winner'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const recommendations = pgTable('recommendations', {
  id: id(),
  workspaceId: ws(),
  agent: e.agentNameEnum('agent').notNull(),
  kind: text('kind').notNull(),
  title: text('title').notNull(),
  observation: text('observation').notNull(),
  recommendation: text('recommendation').notNull(),
  evidence: jsonb('evidence').$type<Record<string, unknown>>().default({}),
  impact: text('impact'),
  status: e.recommendationStatusEnum('status').notNull().default('pending'),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
  createdAt: createdAt(),
})

export const agentRuns = pgTable(
  'agent_runs',
  {
    id: id(),
    workspaceId: ws(),
    agent: e.agentNameEnum('agent').notNull(),
    accountId: uuid('account_id').references(() => accounts.id, { onDelete: 'set null' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    trigger: text('trigger'),
    status: e.agentRunStatusEnum('status').notNull().default('running'),
    model: text('model'),
    input: jsonb('input').$type<unknown>(),
    output: jsonb('output').$type<unknown>(),
    policyVerdict: text('policy_verdict'),
    tokensIn: integer('tokens_in').notNull().default(0),
    tokensOut: integer('tokens_out').notNull().default(0),
    durationMs: integer('duration_ms').notNull().default(0),
    error: text('error'),
    createdAt: createdAt(),
  },
  (t) => [index('agent_runs_ws_idx').on(t.workspaceId, t.createdAt), index('agent_runs_acct_idx').on(t.accountId)],
)

export const integrationLogs = pgTable(
  'integration_logs',
  {
    id: id(),
    workspaceId: ws(),
    provider: text('provider').notNull(),
    operation: text('operation').notNull(),
    request: jsonb('request').$type<unknown>(),
    responseStatus: integer('response_status'),
    responseSummary: text('response_summary'),
    creditsEstimate: integer('credits_estimate').notNull().default(0),
    durationMs: integer('duration_ms').notNull().default(0),
    error: text('error'),
    createdAt: createdAt(),
  },
  (t) => [index('integration_logs_ws_idx').on(t.workspaceId, t.createdAt)],
)

export const events = pgTable(
  'events',
  {
    id: id(),
    workspaceId: ws(),
    name: text('name').notNull(),
    aggregateType: text('aggregate_type').notNull(),
    aggregateId: uuid('aggregate_id'),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    error: text('error'),
    createdAt: createdAt(),
  },
  (t) => [index('events_unprocessed_idx').on(t.processedAt, t.createdAt)],
)

// ---- relations -----------------------------------------------------------

export const accountsRelations = relations(accounts, ({ one, many }) => ({
  workspace: one(workspaces, { fields: [accounts.workspaceId], references: [workspaces.id] }),
  icp: one(icps, { fields: [accounts.icpId], references: [icps.id] }),
  owner: one(users, { fields: [accounts.ownerId], references: [users.id] }),
  score: one(accountScores, { fields: [accounts.id], references: [accountScores.accountId] }),
  contacts: many(contacts),
  signals: many(signals),
  activities: many(activities),
  enrollments: many(enrollments),
  tasks: many(tasks),
  meetings: many(meetings),
  opportunities: many(opportunities),
  notes: many(notes),
  replies: many(replies),
}))
export const contactsRelations = relations(contacts, ({ one, many }) => ({
  account: one(accounts, { fields: [contacts.accountId], references: [accounts.id] }),
  enrollments: many(enrollments),
}))
export const signalsRelations = relations(signals, ({ one }) => ({
  account: one(accounts, { fields: [signals.accountId], references: [accounts.id] }),
}))
export const activitiesRelations = relations(activities, ({ one }) => ({
  account: one(accounts, { fields: [activities.accountId], references: [accounts.id] }),
  contact: one(contacts, { fields: [activities.contactId], references: [contacts.id] }),
}))
export const campaignsRelations = relations(campaigns, ({ one, many }) => ({
  icp: one(icps, { fields: [campaigns.icpId], references: [icps.id] }),
  sequence: one(sequences, { fields: [campaigns.sequenceId], references: [sequences.id] }),
  enrollments: many(enrollments),
}))
export const enrollmentsRelations = relations(enrollments, ({ one, many }) => ({
  campaign: one(campaigns, { fields: [enrollments.campaignId], references: [campaigns.id] }),
  account: one(accounts, { fields: [enrollments.accountId], references: [accounts.id] }),
  contact: one(contacts, { fields: [enrollments.contactId], references: [contacts.id] }),
  messages: many(messages),
}))
export const messagesRelations = relations(messages, ({ one }) => ({
  enrollment: one(enrollments, { fields: [messages.enrollmentId], references: [enrollments.id] }),
  account: one(accounts, { fields: [messages.accountId], references: [accounts.id] }),
  contact: one(contacts, { fields: [messages.contactId], references: [contacts.id] }),
}))
export const repliesRelations = relations(replies, ({ one }) => ({
  account: one(accounts, { fields: [replies.accountId], references: [accounts.id] }),
  contact: one(contacts, { fields: [replies.contactId], references: [contacts.id] }),
  campaign: one(campaigns, { fields: [replies.campaignId], references: [campaigns.id] }),
}))
export const tasksRelations = relations(tasks, ({ one }) => ({
  account: one(accounts, { fields: [tasks.accountId], references: [accounts.id] }),
  contact: one(contacts, { fields: [tasks.contactId], references: [contacts.id] }),
}))
export const meetingsRelations = relations(meetings, ({ one }) => ({
  account: one(accounts, { fields: [meetings.accountId], references: [accounts.id] }),
  contact: one(contacts, { fields: [meetings.contactId], references: [contacts.id] }),
  campaign: one(campaigns, { fields: [meetings.campaignId], references: [campaigns.id] }),
  opportunity: one(opportunities, { fields: [meetings.opportunityId], references: [opportunities.id] }),
}))
export const opportunitiesRelations = relations(opportunities, ({ one }) => ({
  account: one(accounts, { fields: [opportunities.accountId], references: [accounts.id] }),
  campaign: one(campaigns, { fields: [opportunities.sourceCampaignId], references: [campaigns.id] }),
}))
export const icpsRelations = relations(icps, ({ many }) => ({ accounts: many(accounts), versions: many(icpVersions) }))
export const icpVersionsRelations = relations(icpVersions, ({ one }) => ({ icp: one(icps, { fields: [icpVersions.icpId], references: [icps.id] }) }))
export const notesRelations = relations(notes, ({ one }) => ({ account: one(accounts, { fields: [notes.accountId], references: [accounts.id] }) }))
export const agentRunsRelations = relations(agentRuns, ({ one }) => ({ account: one(accounts, { fields: [agentRuns.accountId], references: [accounts.id] }) }))

export const _sql = sql
