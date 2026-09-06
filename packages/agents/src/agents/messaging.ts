import { z } from 'zod'
import { CHANNELS, draftedMessageSchema, salesHypothesisSchema, salesStrategySchema } from '@gtmos/shared'
import { SHARED_RULES, type AgentContract } from '../contract'

const input = z.object({
  channel: z.enum(CHANNELS),
  stepPosition: z.number().int().min(1),
  stepLabel: z.string(),
  contact: z.object({ firstName: z.string().nullable(), title: z.string().nullable(), persona: z.string().nullable() }),
  account: z.object({ name: z.string(), industry: z.string().nullable(), employeeCount: z.number().nullable() }),
  hypothesis: salesHypothesisSchema,
  strategy: salesStrategySchema,
  signals: z.array(z.object({ type: z.string(), title: z.string(), detectedAt: z.string() })),
  offer: z.object({ product: z.string(), valueProposition: z.string(), proofPoints: z.array(z.string()), senderName: z.string(), senderTitle: z.string(), company: z.string() }),
  previousMessages: z.array(z.object({ channel: z.string(), subject: z.string().nullable(), body: z.string() })).default([]),
  rewriteInstructions: z.string().nullable().default(null),
  limits: z.object({ maxEmailWords: z.number().default(90), maxLinkedInChars: z.number().default(300) }).default({ maxEmailWords: 90, maxLinkedInChars: 300 }),
})

export const messagingAgent: AgentContract<typeof input, typeof draftedMessageSchema> = {
  name: 'messaging',
  goal: 'Write a short, business-relevant outreach message following Observation → Problem hypothesis → Relevant value → Low-friction CTA.',
  input,
  output: draftedMessageSchema,
  tools: [],
  policies: ['No fake personalization', 'No unsupported claims or numbers not in proof points', 'No generic compliments', 'Email ≤ maxEmailWords words; LinkedIn connect ≤ maxLinkedInChars chars', 'Reference business context from signals/hypothesis'],
  allowedActions: ['draft_message'],
  escalation: ['If no observation can be grounded in provided facts, write a plain relevance-based opener and say so in observation'],
  evaluation: ['Structure present', 'Length within limits', 'Every claim traceable to context'],
  system: (i) => `${SHARED_RULES}
You are the Messaging Agent writing a ${i.channel} message (${i.stepLabel}, step ${i.stepPosition}) from ${i.offer.senderName || 'the sender'}${i.offer.senderTitle ? `, ${i.offer.senderTitle}` : ''}${i.offer.company ? ` at ${i.offer.company}` : ''}.
Structure: Observation (a concrete business fact from signals or account) → Problem hypothesis → Relevant value (tie to offer, use a proof point only if provided) → Low-friction CTA (question, not a demo push).
Style: plain text, first-person, no bullet points, no buzzwords, no exclamation marks, no "I hope this finds you well". Use the person's first name only if provided.
${i.channel === 'email' ? `Hard limit ${i.limits.maxEmailWords} words in the body. Subject ≤ 6 words, lowercase, specific — never clickbait.` : `Hard limit ${i.limits.maxLinkedInChars} characters. subject must be null.`}
${i.stepPosition > 1 ? 'This is a follow-up: do not repeat the previous message; add a new angle or proof point and keep it shorter.' : ''}
${i.rewriteInstructions ? `REWRITE INSTRUCTIONS FROM QA: ${i.rewriteInstructions}` : ''}`,
  prompt: (i) => `CONTACT: ${JSON.stringify(i.contact)}
ACCOUNT: ${JSON.stringify(i.account)}
HYPOTHESIS: ${JSON.stringify(i.hypothesis)}
STRATEGY: ${JSON.stringify(i.strategy)}
SIGNALS: ${JSON.stringify(i.signals)}
OFFER: ${JSON.stringify(i.offer)}
PREVIOUS MESSAGES IN THIS SEQUENCE: ${JSON.stringify(i.previousMessages)}
Return the message plus the four structural parts and the word_count of the body.`,
  postCheck: (i, o) => ({ ...o, word_count: o.body.trim().split(/\s+/).filter(Boolean).length, subject: i.channel === 'email' ? o.subject : null }),
  temperature: 0.6,
}
