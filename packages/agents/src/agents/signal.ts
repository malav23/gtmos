import { z } from 'zod'
import { SIGNAL_TYPE_LIST } from '@gtmos/shared'
import { SHARED_RULES, type AgentContract } from '../contract'

const input = z.object({
  account: z.object({ name: z.string(), industry: z.string().nullable(), employeeCount: z.number().nullable() }),
  offer: z.object({ product: z.string(), valueProposition: z.string(), competitors: z.array(z.string()) }),
  items: z.array(z.object({ id: z.string(), source: z.string(), title: z.string(), snippet: z.string().nullable(), date: z.string().nullable() })),
})
const output = z.object({
  signals: z.array(
    z.object({
      item_id: z.string(),
      type: z.enum(SIGNAL_TYPE_LIST as [string, ...string[]]),
      relevance: z.number().min(0).max(1),
      confidence: z.number().min(0).max(1),
      rationale: z.string(),
      is_negative: z.boolean(),
    }),
  ),
})

export const signalAgent: AgentContract<typeof input, typeof output> = {
  name: 'signal',
  goal: 'Interpret raw news/job items into typed buying-window signals with relevance to the offer.',
  input,
  output,
  tools: [],
  policies: ['Skip items that are not about this account', 'relevance reflects how much the item implies a need for the offer'],
  allowedActions: ['classify_signal'],
  escalation: [],
  evaluation: ['Types drawn from taxonomy', 'Irrelevant items dropped'],
  system: () => `${SHARED_RULES}
You are the Signal Agent. For each item, decide whether it is a buying-window signal for the offer and map it to a signal type from the taxonomy. Drop items that are irrelevant. Mark layoffs/budget freezes/competitor purchases as negative.`,
  prompt: (i) => `ACCOUNT: ${JSON.stringify(i.account)}\nOFFER: ${JSON.stringify(i.offer)}\nITEMS: ${JSON.stringify(i.items)}\nTAXONOMY: ${SIGNAL_TYPE_LIST.join(', ')}`,
  temperature: 0.1,
}
