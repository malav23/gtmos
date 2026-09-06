import { DEFAULT_SIGNAL_RULES, DEFAULT_SEQUENCE_STEPS, DEFAULT_WORKSPACE_SETTINGS, getDb, schema, eq, type WorkspaceSettings } from '@gtmos/db'
import type { SequenceStep } from '@gtmos/shared'

let cached: { id: string; userId: string } | null = null

/** Single-workspace V1: returns (and lazily seeds) the workspace + operator user. */
export async function getWorkspace() {
  if (cached) return cached
  const db = getDb()
  let ws: typeof schema.workspaces.$inferSelect | undefined = await db.query.workspaces.findFirst()
  if (!ws) {
    const [created] = await db
      .insert(schema.workspaces)
      .values({ name: 'My GTM Workspace', slug: 'default', settings: DEFAULT_WORKSPACE_SETTINGS })
      .returning()
    ws = created!
    const wsId: string = ws.id
    await db.insert(schema.signalRules).values(DEFAULT_SIGNAL_RULES.map((r) => ({ ...r, workspaceId: wsId })))
    await db.insert(schema.sequences).values({
      workspaceId: ws.id,
      name: 'Default multi-channel (16 days)',
      description: 'Email → LinkedIn → Email → LinkedIn → Email → Email',
      steps: DEFAULT_SEQUENCE_STEPS as unknown as SequenceStep[],
    })
  }
  let user = await db.query.users.findFirst({ where: eq(schema.users.workspaceId, ws.id) })
  if (!user) {
    const [u] = await db.insert(schema.users).values({ workspaceId: ws.id, email: 'operator@local', name: 'Operator' }).returning()
    user = u!
  }
  cached = { id: ws.id, userId: user.id }
  return cached
}

export async function getSettings(): Promise<WorkspaceSettings> {
  const { id } = await getWorkspace()
  const ws = await getDb().query.workspaces.findFirst({ where: eq(schema.workspaces.id, id) })
  return { ...DEFAULT_WORKSPACE_SETTINGS, ...(ws?.settings ?? {}), offer: { ...DEFAULT_WORKSPACE_SETTINGS.offer, ...(ws?.settings?.offer ?? {}) }, policies: { ...DEFAULT_WORKSPACE_SETTINGS.policies, ...(ws?.settings?.policies ?? {}) } }
}

export async function updateSettings(patch: Partial<WorkspaceSettings>) {
  const { id } = await getWorkspace()
  const current = await getSettings()
  const next: WorkspaceSettings = {
    ...current,
    ...patch,
    pressureLimits: { ...current.pressureLimits, ...(patch.pressureLimits ?? {}) },
    scoreWeights: { ...current.scoreWeights, ...(patch.scoreWeights ?? {}) },
    offer: { ...current.offer, ...(patch.offer ?? {}) },
    policies: { ...current.policies, ...(patch.policies ?? {}) },
    apollo: { ...current.apollo, ...(patch.apollo ?? {}) },
  }
  await getDb().update(schema.workspaces).set({ settings: next }).where(eq(schema.workspaces.id, id))
  return next
}
