import { z } from 'zod'
import { replyClassificationSchema, type ReplyClassification } from '@gtmos/shared'
import { SHARED_RULES, type AgentContract } from '../contract'

const input = z.object({
  reply: z.object({ subject: z.string().nullable(), body: z.string(), from: z.string().nullable(), channel: z.string() }),
  contact: z.object({ name: z.string().nullable(), title: z.string().nullable() }).nullable(),
  account: z.object({ name: z.string() }).nullable(),
  lastMessage: z.object({ subject: z.string().nullable(), body: z.string() }).nullable(),
  offer: z.object({ product: z.string(), valueProposition: z.string(), senderName: z.string() }),
})

const AUTO = /auto(matic)?[- ]?reply|out of (the )?office|i am (currently )?(away|out)|on (annual|parental|maternity) leave|will be back/i
const BOUNCE = /undeliverable|delivery (has )?failed|mailbox (is )?full|address(ee)? (not found|rejected)|550 |user unknown|no such user/i
const UNSUB = /\b(unsubscribe|remove me|stop emailing|take me off|opt[- ]?out|do not contact)\b/i

export const replyAgent: AgentContract<typeof input, typeof replyClassificationSchema> = {
  name: 'reply',
  goal: 'Classify an inbound reply, decide the next action, and draft a suggested response.',
  input,
  output: replyClassificationSchema,
  tools: [],
  policies: ['Positive/interested/meeting/referral → human_handoff', 'unsubscribe → suppress', 'ooo/bounce/auto_reply → deterministic, no model call', 'Never promise pricing'],
  allowedActions: ['classify', 'suggest_reply'],
  escalation: ['question or objection about pricing → human_handoff'],
  evaluation: ['Classification accuracy on labelled set', 'No auto-replies to negative sentiment'],
  preCheck: (i) => {
    const b = `${i.reply.subject ?? ''}\n${i.reply.body}`
    if (BOUNCE.test(b)) return { classification: 'bounce', confidence: 0.95, next_action: 'suppress', summary: 'Delivery failure', suggested_reply: null, referral: null }
    if (AUTO.test(b)) return { classification: 'ooo', confidence: 0.9, next_action: 'pause_sequence', summary: 'Out of office / auto reply', suggested_reply: null, referral: null }
    if (UNSUB.test(b)) return { classification: 'unsubscribe', confidence: 0.95, next_action: 'suppress', summary: 'Asked to be removed', suggested_reply: null, referral: null }
    return null
  },
  system: (i) => `${SHARED_RULES}
You are the Reply Agent for ${i.offer.senderName || 'the seller'} (${i.offer.product}). Classify the inbound reply into exactly one of:
positive, interested, meeting_request, question, referral, not_now, send_info, wrong_person, already_solved, not_interested, unsubscribe, ooo, bounce, auto_reply.
next_action: human_handoff (positive/interested/meeting_request/referral/question), auto_reply (send_info, not_now with a date), stop_sequence (not_interested, already_solved, wrong_person), pause_sequence (ooo), suppress (unsubscribe/bounce), activate_referral (referral with a named person), ignore (auto_reply).
suggested_reply: a short, human, plain-text reply the seller could send (≤ 70 words). For meeting_request propose two concrete time windows generically ("Tue or Thu afternoon?"). Never quote pricing. null for suppress/ignore.
referral: extract name/title/email if a different person is suggested.`,
  prompt: (i) => `REPLY FROM ${i.reply.from ?? 'unknown'} (${i.reply.channel})
Subject: ${i.reply.subject ?? ''}
${i.reply.body}

CONTACT: ${JSON.stringify(i.contact)}  ACCOUNT: ${JSON.stringify(i.account)}
OUR LAST MESSAGE: ${JSON.stringify(i.lastMessage)}`,
  temperature: 0.2,
}
