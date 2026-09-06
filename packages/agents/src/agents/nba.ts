import { z } from 'zod'
import { nextBestActionSchema, type NextBestAction } from '@gtmos/shared'
import { SHARED_RULES, type AgentContract } from '../contract'
import { accountContextSchema } from './research'

const input = accountContextSchema.extend({
  state: z.string(),
  hypothesis: z.unknown().nullable(),
  strategy: z.unknown().nullable(),
  openTasks: z.array(z.object({ type: z.string(), title: z.string(), dueAt: z.string().nullable() })),
  recentReplies: z.array(z.object({ classification: z.string().nullable(), summary: z.string().nullable(), at: z.string() })),
  enrollments: z.array(z.object({ campaign: z.string(), status: z.string(), currentStep: z.number(), nextStepAt: z.string().nullable(), contact: z.string() })),
  pressure: z.object({ accountTouches14d: z.number(), limit: z.number() }),
})

export const nbaAgent: AgentContract<typeof input, typeof nextBestActionSchema> = {
  name: 'next_best_action',
  goal: 'Recommend exactly one next action for the account with reasons.',
  input,
  output: nextBestActionSchema,
  tools: ['account_context'],
  policies: ['Positive reply pending → route_to_sales/book_meeting first', 'Never recommend outreach if pressure limit reached (→ wait)', 'Suppressed/unsubscribed → stop_outreach', 'contact_id must be a known contact or null'],
  allowedActions: ['recommend'],
  escalation: ['Unknown state → research_more'],
  evaluation: ['Exactly one action', 'Reasons cite scores/signals'],
  preCheck: (i) => {
    if (['unsubscribed', 'suppressed', 'disqualified'].includes(i.state))
      return { action: 'stop_outreach', contact_id: null, contact_name: null, channel: null, angle: null, reasons: [`account is ${i.state}`], due_in_hours: null, confidence: 1 }
    const pos = i.recentReplies.find((r) => r.classification && ['positive', 'interested', 'meeting_request'].includes(r.classification))
    if (pos)
      return { action: pos.classification === 'meeting_request' ? 'book_meeting' : 'route_to_sales', contact_id: null, contact_name: null, channel: 'email', angle: null, reasons: [`${pos.classification} reply: ${pos.summary ?? ''}`.trim()], due_in_hours: 4, confidence: 0.95 }
    if (i.pressure.accountTouches14d >= i.pressure.limit)
      return { action: 'wait', contact_id: null, contact_name: null, channel: null, angle: null, reasons: [`account touch limit reached (${i.pressure.accountTouches14d}/${i.pressure.limit} in 14d)`], due_in_hours: 72, confidence: 0.9 }
    return null
  },
  postCheck: (i, o) => {
    const c = i.contacts.find((x) => x.id === o.contact_id)
    return { ...o, contact_id: c ? c.id : null, contact_name: c ? c.name : o.contact_name }
  },
  system: () => `${SHARED_RULES}
You are the Next Best Action Agent. Pick exactly one action from: send_email, wait, linkedin_connect, linkedin_message, contact_another_persona, ask_referral, research_more, call, nurture, stop_outreach, route_to_sales, book_meeting.
Give 3-5 short reasons citing concrete scores, signals, and outreach history. Choose the contact (id from the list) and channel. due_in_hours is when it should be done.`,
  prompt: (i) => `STATE: ${i.state}
ACCOUNT: ${JSON.stringify(i.account)}
SCORES: ${JSON.stringify(i.scores)}
SIGNALS: ${JSON.stringify(i.signals)}
CONTACTS: ${JSON.stringify(i.contacts)}
HYPOTHESIS: ${JSON.stringify(i.hypothesis)}
STRATEGY: ${JSON.stringify(i.strategy)}
ENROLLMENTS: ${JSON.stringify(i.enrollments)}
OPEN TASKS: ${JSON.stringify(i.openTasks)}
RECENT REPLIES: ${JSON.stringify(i.recentReplies)}
PRESSURE: ${JSON.stringify(i.pressure)}`,
  temperature: 0.2,
}
