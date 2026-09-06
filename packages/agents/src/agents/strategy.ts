import { z } from 'zod'
import { salesHypothesisSchema, salesStrategySchema } from '@gtmos/shared'
import { SHARED_RULES, type AgentContract } from '../contract'
import { accountContextSchema } from './research'

const input = accountContextSchema.extend({
  hypothesis: salesHypothesisSchema,
  campaigns: z.array(z.object({ id: z.string(), name: z.string(), persona: z.string(), angle: z.string(), trigger: z.string(), cta: z.string() })).default([]),
})

export const strategyAgent: AgentContract<typeof input, typeof salesStrategySchema> = {
  name: 'strategy',
  goal: 'Decide who to contact first, in what channel order, with which angle, and whether the account gets Tier A or B treatment.',
  input,
  output: salesStrategySchema,
  tools: ['account_context', 'campaign_catalog'],
  policies: ['primary_contact_id must be one of the known contacts or null', 'Tier A only when opportunity ≥ 80 or a strong buying-window signal exists', 'Prefer email first when a verified email exists'],
  allowedActions: ['propose_strategy'],
  escalation: ['No contacts with email → channel_order starts with linkedin and rationale says why'],
  evaluation: ['Primary persona is the strongest operational persona for the pain', 'Channel order is realistic'],
  system: () => `${SHARED_RULES}
You are the Sales Strategy Agent. Choose the primary and secondary persona (and contact ids from the list), the channel order (email, linkedin, call), the pain, angle, proof, CTA, a personalization anchor (a concrete business fact to open with — never a compliment), and Tier A (high-touch, human review) or Tier B (standard automation).`,
  prompt: (i) => `HYPOTHESIS: ${JSON.stringify(i.hypothesis)}
ACCOUNT: ${JSON.stringify(i.account)}
SCORES: ${JSON.stringify(i.scores)}
SIGNALS: ${JSON.stringify(i.signals)}
CONTACTS: ${JSON.stringify(i.contacts)}
ICP PERSONAS: ${JSON.stringify(i.icp.personas)}
AVAILABLE CAMPAIGNS: ${JSON.stringify(i.campaigns)}
OFFER: ${JSON.stringify(i.offer)}`,
  postCheck: (i, o) => {
    const ids = new Set(i.contacts.map((c) => c.id))
    return {
      ...o,
      primary_contact_id: o.primary_contact_id && ids.has(o.primary_contact_id) ? o.primary_contact_id : null,
      secondary_contact_id: o.secondary_contact_id && ids.has(o.secondary_contact_id) ? o.secondary_contact_id : null,
    }
  },
  temperature: 0.3,
}
