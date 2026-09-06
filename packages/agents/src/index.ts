export * from './model'
export * from './contract'
export { icpAgent, toIcpDefinition, icpAgentOutputSchema, type IcpAgentOutput } from './agents/icp'
export { researchAgent, accountContextSchema, type AccountContext } from './agents/research'
export { strategyAgent } from './agents/strategy'
export { messagingAgent } from './agents/messaging'
export { qaAgent } from './agents/qa'
export { replyAgent } from './agents/reply'
export { nbaAgent } from './agents/nba'
export { optimizationAgent } from './agents/optimization'
export { signalAgent } from './agents/signal'

import type { AgentContract } from './contract'
import { icpAgent } from './agents/icp'
import { researchAgent } from './agents/research'
import { strategyAgent } from './agents/strategy'
import { messagingAgent } from './agents/messaging'
import { qaAgent } from './agents/qa'
import { replyAgent } from './agents/reply'
import { nbaAgent } from './agents/nba'
import { optimizationAgent } from './agents/optimization'
import { signalAgent } from './agents/signal'

export const ALL_AGENTS = [icpAgent, signalAgent, researchAgent, strategyAgent, messagingAgent, qaAgent, replyAgent, nbaAgent, optimizationAgent] as unknown as AgentContract[]

/** Agents that are deterministic-only (no LLM): documented for the Agents page. */
export const SYSTEM_AGENTS = [
  { name: 'orchestrator', goal: 'Event → workflow → agent → policy → action → verification → state update. Runs in the worker.', tools: ['pg-boss', 'events'], policies: ['Idempotent jobs', 'Every agent output logged'], allowedActions: ['dispatch'], escalation: ['Failed job after 3 retries → task for human'], evaluation: ['Jobs complete', 'No orphan events'] },
  { name: 'sourcing', goal: 'Translate the ICP into Apollo company searches and dedupe results into accounts.', tools: ['apollo.org_search', 'apollo.org_enrich'], policies: ['Respect daily credit budget', 'Dedupe by domain'], allowedActions: ['create_account'], escalation: ['Apollo auth failure → settings warning'], evaluation: ['Accounts sourced per credit'] },
  { name: 'scoring', goal: 'Compute fit, intent, timing, engagement, relationship, opportunity and velocity from ICP + signals.', tools: ['core.scoring'], policies: ['Weights 35/25/20/10/10', 'Recency decay per signal category'], allowedActions: ['update_score'], escalation: [], evaluation: ['Score explains itself via breakdown'] },
] as const
