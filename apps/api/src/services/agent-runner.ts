import { runAgent, type AgentContract } from '@gtmos/agents'
import { getDb, schema, eq } from '@gtmos/db'
import type { AgentName } from '@gtmos/shared'
import type { z } from 'zod'
import { getWorkspace } from './workspace'

export async function runAndLog<TIn extends z.ZodType, TOut extends z.ZodType>(
  contract: AgentContract<TIn, TOut>,
  input: z.input<TIn>,
  meta: { accountId?: string | null; contactId?: string | null; trigger?: string },
): Promise<z.output<TOut>> {
  const { id: workspaceId } = await getWorkspace()
  const db = getDb()
  const [run] = await db
    .insert(schema.agentRuns)
    .values({ workspaceId, agent: contract.name as AgentName, accountId: meta.accountId ?? null, contactId: meta.contactId ?? null, trigger: meta.trigger ?? null, input: input as unknown, status: 'running' })
    .returning()
  try {
    const res = await runAgent(contract, input)
    await db
      .update(schema.agentRuns)
      .set({ status: 'succeeded', output: res.output as unknown, model: res.model, tokensIn: res.tokensIn, tokensOut: res.tokensOut, durationMs: res.durationMs })
      .where(eq(schema.agentRuns.id, run!.id))
    return res.output
  } catch (err) {
    await db.update(schema.agentRuns).set({ status: 'failed', error: String((err as Error).message ?? err) }).where(eq(schema.agentRuns.id, run!.id))
    throw err
  }
}
