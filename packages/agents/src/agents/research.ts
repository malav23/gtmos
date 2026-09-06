import { z } from 'zod'
import { salesHypothesisSchema } from '@gtmos/shared'
import { SHARED_RULES, type AgentContract } from '../contract'

export const accountContextSchema = z.object({
  account: z.object({
    name: z.string(),
    domain: z.string().nullable(),
    industry: z.string().nullable(),
    description: z.string().nullable(),
    employeeCount: z.number().nullable(),
    hq: z.string().nullable(),
    fundingStage: z.string().nullable(),
    technologies: z.array(z.string()),
    salesTeamSize: z.number().nullable(),
    growth: z.record(z.string(), z.unknown()).nullable(),
  }),
  scores: z.object({ fit: z.number(), intent: z.number(), timing: z.number(), engagement: z.number(), opportunity: z.number(), velocity: z.number() }),
  signals: z.array(z.object({ type: z.string(), title: z.string(), description: z.string().nullable(), detectedAt: z.string(), impact: z.number() })),
  contacts: z.array(z.object({ id: z.string(), name: z.string(), title: z.string().nullable(), persona: z.string().nullable(), committeeRole: z.string().nullable(), hasEmail: z.boolean(), linkedin: z.boolean() })),
  icp: z.object({ personas: z.array(z.object({ title: z.string(), committee_role: z.string().optional(), priority: z.number() })) }),
  offer: z.object({ product: z.string(), valueProposition: z.string(), proofPoints: z.array(z.string()), competitors: z.array(z.string()) }),
  priorOutreach: z.array(z.object({ channel: z.string(), at: z.string(), summary: z.string() })).default([]),
})
export type AccountContext = z.infer<typeof accountContextSchema>

const input = accountContextSchema.extend({ targetPersona: z.string().optional() })

export const researchAgent: AgentContract<typeof input, typeof salesHypothesisSchema> = {
  name: 'research',
  goal: 'Turn account facts and signals into a structured sales hypothesis for a persona.',
  input,
  output: salesHypothesisSchema,
  tools: ['account_context'],
  policies: ['Cite only provided signals in relevant_signals', 'why_now must reference at least one signal or say none'],
  allowedActions: ['propose_hypothesis'],
  escalation: ['confidence < 0.4 → recommend research_more'],
  evaluation: ['Hypothesis references real signals', 'Angle maps to offer value proposition'],
  system: () => `${SHARED_RULES}
You are the Research Agent. Build a sales hypothesis: the likely business problem, the persona's pain, why now, the KPI they care about, the likely objection, the best angle, the proof point to use, and a low-friction CTA.
Ground everything in the account facts, signals and the offer. If signals are weak, say so in why_now and lower confidence.`,
  prompt: (i) => `TARGET PERSONA: ${i.targetPersona ?? i.icp.personas[0]?.title ?? 'primary buyer'}
ACCOUNT: ${JSON.stringify(i.account)}
SCORES: ${JSON.stringify(i.scores)}
SIGNALS (newest first): ${JSON.stringify(i.signals)}
KNOWN CONTACTS: ${JSON.stringify(i.contacts)}
OFFER: ${JSON.stringify(i.offer)}
PRIOR OUTREACH: ${JSON.stringify(i.priorOutreach)}`,
  temperature: 0.4,
}
