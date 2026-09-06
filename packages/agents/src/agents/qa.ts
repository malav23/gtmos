import { z } from 'zod'
import { CHANNELS, draftedMessageSchema, qaResultSchema, type QaResult } from '@gtmos/shared'
import { SHARED_RULES, type AgentContract } from '../contract'

const input = z.object({
  message: draftedMessageSchema,
  channel: z.enum(CHANNELS),
  tier: z.enum(['A', 'B']),
  contact: z.object({ firstName: z.string().nullable(), lastName: z.string().nullable(), title: z.string().nullable(), email: z.string().nullable(), emailStatus: z.string().nullable(), state: z.string() }),
  account: z.object({ name: z.string(), domain: z.string().nullable(), state: z.string() }),
  facts: z.object({ signals: z.array(z.string()), proofPoints: z.array(z.string()), technologies: z.array(z.string()) }),
  checks: z.object({
    suppressed: z.boolean(),
    suppressionReason: z.string().nullable(),
    pressureAllowed: z.boolean(),
    pressureReasons: z.array(z.string()),
    duplicateOfRecent: z.boolean(),
    requireHumanReviewTierA: z.boolean(),
    requiresEmail: z.boolean().default(true),
    maxEmailWords: z.number(),
    maxLinkedInChars: z.number(),
  }),
})

export const qaAgent: AgentContract<typeof input, typeof qaResultSchema> = {
  name: 'qa',
  goal: 'Gate every message before send: no hallucinated facts, unsupported claims, wrong person/company, weak relevance, duplicates, or policy violations.',
  input,
  output: qaResultSchema,
  tools: ['suppression_list', 'pressure_check'],
  policies: ['Deterministic checks run first and can SUPPRESS or REWRITE without a model call', 'Tier A messages always go to HUMAN_REVIEW when the workspace requires it', 'Any factual claim not in facts → REWRITE'],
  allowedActions: ['approve', 'rewrite', 'research_more', 'suppress', 'human_review'],
  escalation: ['Pricing or legal claims → human_review'],
  evaluation: ['Zero unsupported claims approved', 'All suppressed contacts blocked'],
  preCheck: (i) => {
    const issues: QaResult['issues'] = []
    if (i.checks.suppressed) return { verdict: 'suppress', issues: [{ code: 'suppressed', detail: i.checks.suppressionReason ?? 'contact/account suppressed', severity: 'high' }], rewrite_instructions: null, confidence: 1 }
    if (['unsubscribed', 'suppressed', 'bounced'].includes(i.contact.state)) return { verdict: 'suppress', issues: [{ code: 'contact_state', detail: `contact is ${i.contact.state}`, severity: 'high' }], rewrite_instructions: null, confidence: 1 }
    if (['unsubscribed', 'suppressed', 'disqualified', 'customer'].includes(i.account.state)) return { verdict: 'suppress', issues: [{ code: 'account_state', detail: `account is ${i.account.state}`, severity: 'high' }], rewrite_instructions: null, confidence: 1 }
    if (!i.checks.pressureAllowed) return { verdict: 'human_review', issues: i.checks.pressureReasons.map((r) => ({ code: 'contact_pressure', detail: r, severity: 'high' as const })), rewrite_instructions: null, confidence: 1 }
    if (i.channel === 'email' && i.checks.requiresEmail && (!i.contact.email || i.contact.emailStatus === 'invalid')) return { verdict: 'research_more', issues: [{ code: 'invalid_email', detail: 'no valid email', severity: 'high' }], rewrite_instructions: null, confidence: 1 }
    if (i.checks.duplicateOfRecent) issues.push({ code: 'duplicate', detail: 'near-duplicate of a recent message to this account', severity: 'medium' })
    const words = i.message.body.trim().split(/\s+/).length
    if (i.channel === 'email' && words > i.checks.maxEmailWords) issues.push({ code: 'too_long', detail: `${words} words > ${i.checks.maxEmailWords}`, severity: 'medium' })
    if (i.channel === 'linkedin' && i.message.body.length > i.checks.maxLinkedInChars) issues.push({ code: 'too_long', detail: `${i.message.body.length} chars > ${i.checks.maxLinkedInChars}`, severity: 'medium' })
    if (i.contact.firstName && !i.message.body.includes(i.contact.firstName) && /\b(hi|hey|hello)\s+[A-Z][a-z]+/.test(i.message.body)) issues.push({ code: 'wrong_person', detail: 'greeting names a different person', severity: 'high' })
    if (issues.some((x) => x.code === 'wrong_person')) return { verdict: 'rewrite', issues, rewrite_instructions: `Address ${i.contact.firstName} only; remove other names.`, confidence: 1 }
    if (issues.some((x) => x.code === 'too_long' || x.code === 'duplicate')) return { verdict: 'rewrite', issues, rewrite_instructions: issues.map((x) => x.detail).join('; ') + '. Shorten and change the angle.', confidence: 1 }
    return null
  },
  postCheck: (i, o) => {
    if (i.tier === 'A' && i.checks.requireHumanReviewTierA && o.verdict === 'approve') {
      return { ...o, verdict: 'human_review', issues: [...o.issues, { code: 'tier_a', detail: 'Tier A requires human review', severity: 'low' }] }
    }
    return o
  },
  system: () => `${SHARED_RULES}
You are the QA / Policy Agent. Review the message against the FACTS. Flag: hallucinated facts (anything not in facts), unsupported claims (metrics, customer names, guarantees), weak relevance (no business context), generic compliments, wrong company/person, pricing or legal statements.
Verdicts: approve | rewrite (give precise rewrite_instructions) | research_more | human_review (pricing/legal/complex).`,
  prompt: (i) => `MESSAGE: ${JSON.stringify(i.message)}
CONTACT: ${JSON.stringify(i.contact)}
ACCOUNT: ${JSON.stringify(i.account)}
FACTS THE MESSAGE MAY USE: ${JSON.stringify(i.facts)}`,
  temperature: 0.1,
}
