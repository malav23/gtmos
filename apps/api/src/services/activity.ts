import { getDb, schema, eq } from '@gtmos/db'
import type { ActivityType, Channel, EventName } from '@gtmos/shared'
import { JOBS } from '@gtmos/shared'
import { enqueue } from './jobs'
import { getWorkspace } from './workspace'

export async function logActivity(a: {
  accountId: string
  contactId?: string | null
  type: ActivityType | string
  title: string
  description?: string | null
  channel?: Channel | null
  metadata?: Record<string, unknown>
  occurredAt?: Date
}) {
  const { id: workspaceId } = await getWorkspace()
  const db = getDb()
  const [row] = await db
    .insert(schema.activities)
    .values({ workspaceId, accountId: a.accountId, contactId: a.contactId ?? null, type: a.type, title: a.title, description: a.description ?? null, channel: a.channel ?? null, metadata: a.metadata ?? {}, occurredAt: a.occurredAt ?? new Date() })
    .returning()
  await db.update(schema.accounts).set({ lastActivityAt: a.occurredAt ?? new Date() }).where(eq(schema.accounts.id, a.accountId))
  return row!
}

/** Outbox event: persisted, then handed to the worker via pg-boss. */
export async function emit(name: EventName, aggregateType: string, aggregateId: string | null, payload: Record<string, unknown> = {}) {
  const { id: workspaceId } = await getWorkspace()
  const [ev] = await getDb().insert(schema.events).values({ workspaceId, name, aggregateType, aggregateId, payload }).returning()
  try {
    await enqueue(JOBS.events, { eventId: ev!.id, name, aggregateType, aggregateId, payload })
  } catch (err) {
    console.error('enqueue failed (worker offline?)', (err as Error).message)
  }
  return ev!
}
