import { z } from 'zod'
import { SHARED_RULES, type AgentContract } from '../contract'

const input = z.object({
  period: z.string(),
  funnel: z.record(z.string(), z.number()),
  bySegment: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
  bySignal: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
  byAngle: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
  byPersona: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
  byChannel: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
  mailboxes: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))),
})
const output = z.object({
  recommendations: z.array(
    z.object({
      kind: z.enum(['icp', 'signal', 'messaging', 'channel', 'persona', 'deliverability', 'experiment', 'activation']),
      title: z.string(),
      observation: z.string(),
      recommendation: z.string(),
      impact: z.enum(['low', 'medium', 'high']),
      confidence: z.number().min(0).max(1),
      evidence: z.record(z.string(), z.unknown()),
    }),
  ),
})

export const optimizationAgent: AgentContract<typeof input, typeof output> = {
  name: 'optimization',
  goal: 'Find which segments, signals, angles, personas and channels produce qualified pipeline and recommend reallocations.',
  input,
  output,
  tools: ['analytics'],
  policies: ['Only claim differences with ≥ 30 sent per arm', 'Recommendations require human approval', 'Max 6 recommendations'],
  allowedActions: ['recommend'],
  escalation: ['Insufficient data → single recommendation to run an experiment'],
  evaluation: ['Each observation cites numbers from the input'],
  system: () => `${SHARED_RULES}
You are the Optimization Agent. Compare performance across segments, activation signals, messaging angles, personas, channels and mailboxes. Be quantitative: quote the rates and sample sizes. Only call a difference meaningful when both arms have at least 30 sends; otherwise propose an experiment. Return at most 6 recommendations ordered by impact.`,
  prompt: (i) => `PERIOD: ${i.period}
FUNNEL: ${JSON.stringify(i.funnel)}
BY SEGMENT: ${JSON.stringify(i.bySegment)}
BY SIGNAL: ${JSON.stringify(i.bySignal)}
BY ANGLE: ${JSON.stringify(i.byAngle)}
BY PERSONA: ${JSON.stringify(i.byPersona)}
BY CHANNEL: ${JSON.stringify(i.byChannel)}
MAILBOXES: ${JSON.stringify(i.mailboxes)}`,
  temperature: 0.3,
  maxOutputTokens: 3000,
}
