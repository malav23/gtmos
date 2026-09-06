import { generateText, Output, type LanguageModel } from 'ai'
import type { z } from 'zod'
import type { AgentName } from '@gtmos/shared'
import { getModel, modelId } from './model'

/**
 * Every agent declares GOAL, INPUT, CONTEXT, TOOLS, POLICIES, STRUCTURED OUTPUT, ALLOWED ACTIONS, ESCALATION, EVALUATION.
 * Agents return DTOs only — they never mutate system state. Workers apply outputs after policy checks.
 */
export interface AgentContract<TIn extends z.ZodType = z.ZodType, TOut extends z.ZodType = z.ZodType> {
  name: AgentName
  goal: string
  input: TIn
  output: TOut
  tools: string[]
  policies: string[]
  allowedActions: string[]
  escalation: string[]
  evaluation: string[]
  system: (input: z.output<TIn>) => string
  prompt: (input: z.output<TIn>) => string
  /** Deterministic pre-check; may short-circuit with an output (e.g. QA suppression). */
  preCheck?: (input: z.output<TIn>) => z.output<TOut> | null
  /** Deterministic post-check that can adjust or reject model output. */
  postCheck?: (input: z.output<TIn>, output: z.output<TOut>) => z.output<TOut>
  temperature?: number
  maxOutputTokens?: number
}

export interface AgentRunResult<O> {
  output: O
  model: string
  tokensIn: number
  tokensOut: number
  durationMs: number
  shortCircuited: boolean
}

export interface RunOptions {
  model?: LanguageModel
  signal?: AbortSignal
}

export async function runAgent<TIn extends z.ZodType, TOut extends z.ZodType>(
  contract: AgentContract<TIn, TOut>,
  rawInput: z.input<TIn>,
  opts: RunOptions = {},
): Promise<AgentRunResult<z.output<TOut>>> {
  const started = Date.now()
  const input = contract.input.parse(rawInput) as z.output<TIn>
  const pre = contract.preCheck?.(input)
  if (pre) {
    return { output: contract.output.parse(pre) as z.output<TOut>, model: 'deterministic', tokensIn: 0, tokensOut: 0, durationMs: Date.now() - started, shortCircuited: true }
  }
  const model = opts.model ?? getModel()
  const call = () => generateText({
    model,
    system: contract.system(input),
    prompt: contract.prompt(input),
    output: Output.object({ schema: contract.output }),
    maxOutputTokens: contract.maxOutputTokens ?? 4000,
    abortSignal: opts.signal ?? AbortSignal.timeout(Number(process.env.AI_TIMEOUT_MS ?? 120_000)),
    maxRetries: 1,
  })
  let res
  try {
    res = await call()
  } catch (err) {
    // Structured-output parse failures are usually transient (model answered in prose); one retry.
    if ((err as { name?: string }).name?.includes('NoObjectGenerated')) res = await call()
    else throw err
  }
  let output = contract.output.parse(res.output) as z.output<TOut>
  if (contract.postCheck) output = contract.output.parse(contract.postCheck(input, output)) as z.output<TOut>
  return {
    output,
    model: modelId(),
    tokensIn: res.usage?.inputTokens ?? 0,
    tokensOut: res.usage?.outputTokens ?? 0,
    durationMs: Date.now() - started,
    shortCircuited: false,
  }
}

export function describeContract(c: AgentContract) {
  return { name: c.name, goal: c.goal, tools: c.tools, policies: c.policies, allowedActions: c.allowedActions, escalation: c.escalation, evaluation: c.evaluation }
}

export const SHARED_RULES = `
You are part of the Agentic Outbound GTMOS — an account-first, signal-driven B2B outbound system.
Rules that always apply:
- Never invent facts about the account or person. Only use what is in the provided context.
- Prefer business relevance over flattery. No generic compliments, no fake personalization.
- Be concise. Output strictly in the requested JSON schema.
- If evidence is weak, lower your confidence rather than guessing.`
