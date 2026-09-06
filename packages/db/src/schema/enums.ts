import { pgEnum } from 'drizzle-orm/pg-core'
import {
  ACCOUNT_STATES,
  AGENTS,
  AGENT_RUN_STATUSES,
  CAMPAIGN_STATUSES,
  CHANNELS,
  COMMITTEE_ROLES,
  CONTACT_STATES,
  ENROLLMENT_STATUSES,
  MEETING_STATUSES,
  MESSAGE_STATUSES,
  OPPORTUNITY_STAGES,
  QA_VERDICTS,
  RECOMMENDATION_STATUSES,
  REPLY_CLASSES,
  REPLY_STATUSES,
  SEQUENCE_STEP_TYPES,
  SIGNAL_CATEGORIES,
  SUPPRESSION_SCOPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  TIERS,
} from '@gtmos/shared'

export const accountStateEnum = pgEnum('account_state', ACCOUNT_STATES)
export const opportunityStageEnum = pgEnum('opportunity_stage', OPPORTUNITY_STAGES)
export const signalCategoryEnum = pgEnum('signal_category', SIGNAL_CATEGORIES)
export const replyClassEnum = pgEnum('reply_class', REPLY_CLASSES)
export const replyStatusEnum = pgEnum('reply_status', REPLY_STATUSES)
export const taskTypeEnum = pgEnum('task_type', TASK_TYPES)
export const taskStatusEnum = pgEnum('task_status', TASK_STATUSES)
export const taskPriorityEnum = pgEnum('task_priority', TASK_PRIORITIES)
export const committeeRoleEnum = pgEnum('committee_role', COMMITTEE_ROLES)
export const channelEnum = pgEnum('channel', CHANNELS)
export const sequenceStepTypeEnum = pgEnum('sequence_step_type', SEQUENCE_STEP_TYPES)
export const qaVerdictEnum = pgEnum('qa_verdict', QA_VERDICTS)
export const tierEnum = pgEnum('tier', TIERS)
export const campaignStatusEnum = pgEnum('campaign_status', CAMPAIGN_STATUSES)
export const enrollmentStatusEnum = pgEnum('enrollment_status', ENROLLMENT_STATUSES)
export const messageStatusEnum = pgEnum('message_status', MESSAGE_STATUSES)
export const meetingStatusEnum = pgEnum('meeting_status', MEETING_STATUSES)
export const recommendationStatusEnum = pgEnum('recommendation_status', RECOMMENDATION_STATUSES)
export const agentNameEnum = pgEnum('agent_name', AGENTS)
export const agentRunStatusEnum = pgEnum('agent_run_status', AGENT_RUN_STATUSES)
export const suppressionScopeEnum = pgEnum('suppression_scope', SUPPRESSION_SCOPES)
export const contactStateEnum = pgEnum('contact_state', CONTACT_STATES)
