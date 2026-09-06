/**
 * GTMOS worker — pg-boss consumers + schedules.
 * EVENT → WORKFLOW → AGENT → POLICY → ACTION → VERIFICATION → STATE UPDATE
 */
import type { Job as BossJob, WorkOptions } from 'pg-boss'
import { getDb, schema, eq, and, inArray, lte, isNull, or, desc } from '@gtmos/db'
import { JOBS } from '@gtmos/shared'
import * as svc from '@gtmos/api/services'

type Job<T> = BossJob<T>

async function main() {
  process.env.GTMOS_ROLE = 'worker'
  if (process.env.WORKER_DATABASE_URL) process.env.DATABASE_URL = process.env.WORKER_DATABASE_URL
  await svc.getWorkspace()
  const boss = await svc.getBoss()
  const log = (...a: unknown[]) => console.log(new Date().toISOString(), ...a)

  const work = <T extends object>(name: string, handler: (data: T, job: Job<T>) => Promise<unknown>, opts: WorkOptions = {}) =>
    boss.work<T>(name, { batchSize: 1, pollingIntervalSeconds: 2, ...opts }, async (jobs: Job<T>[]) => {
      for (const job of jobs) {
        const started = Date.now()
        try {
          const r = await handler(job.data, job)
          log(`✓ ${name}`, JSON.stringify(job.data).slice(0, 120), `${Date.now() - started}ms`, r ? JSON.stringify(r).slice(0, 160) : '')
        } catch (e) {
          log(`✗ ${name}`, JSON.stringify(job.data).slice(0, 120), (e as Error).message)
          throw e
        }
      }
    })

  // ---- event dispatcher -----------------------------------------------------
  await work<{ eventId: string; name: string; aggregateId: string | null; payload: Record<string, unknown> }>(JOBS.events, async (d) => {
    const db = getDb()
    switch (d.name) {
      case 'account.created':
        // sourcing already scored; enrichment is budgeted separately
        break
      case 'contact.created':
        break
      case 'email.replied':
        // classification happens inline in ingestReply; nothing else
        break
      case 'linkedin.connected':
        if (d.payload.contactId) await svc.stopEnrollmentsForContact(String(d.payload.contactId), 'connection accepted — switch to contextual message', { pauseOnly: true })
        break
      case 'account.state_changed':
      case 'account.score_changed':
      case 'meeting.booked':
      case 'opportunity.created':
        if (d.aggregateId && d.name !== 'meeting.booked' && d.name !== 'opportunity.created') await refreshNba(d.aggregateId)
        break
    }
    await db.update(schema.events).set({ processedAt: new Date() }).where(eq(schema.events.id, d.eventId))
    return d.name
  }, { batchSize: 5 })

  const nbaDebounce = new Map<string, number>()
  async function refreshNba(accountId: string) {
    const last = nbaDebounce.get(accountId) ?? 0
    if (Date.now() - last < 10 * 60_000) return
    nbaDebounce.set(accountId, Date.now())
    await svc.enqueue(JOBS.nbaAccount, { accountId }, { singletonKey: `nba:${accountId}` }).catch(() => {})
  }

  // ---- pipelines ------------------------------------------------------------
  await work<{ icpId: string; pages?: number; perPage?: number; startPage?: number }>(JOBS.sourceIcp, (d) => svc.sourceAccountsForIcp(d.icpId, d))
  await work<{ accountId: string }>(JOBS.enrichAccount, (d) => svc.enrichAccount(d.accountId))
  await work<{ accountId: string }>(JOBS.pollSignals, (d) => svc.pollAccountSignals(d.accountId))
  await work<{ accountId: string }>(JOBS.scoreAccount, (d) => svc.rescoreAccount(d.accountId))
  await work<{ accountId: string }>(JOBS.activationPipeline, (d) => svc.runActivationPipeline(d.accountId))
  await work<{ accountId: string }>(JOBS.researchAccount, (d) => svc.researchAccount(d.accountId))
  await work<{ accountId: string }>(JOBS.nbaAccount, (d) => svc.computeNba(d.accountId))
  await work<{ accountId: string; campaignId: string; contactId?: string }>(JOBS.enroll, (d) => svc.enrollAccount(d))
  await work<{ replyId: string }>(JOBS.classifyReply, (d) => svc.classifyReply(d.replyId))
  await work<Record<string, never>>(JOBS.syncManyreach, () => svc.syncManyreach())

  // Sequence steps: LinkedIn tasks that are due today get their copy drafted ahead of time.
  await work<Record<string, never>>(JOBS.sequenceStep, async () => {
    const db = getDb()
    const due = await db.query.tasks.findMany({ where: and(eq(schema.tasks.status, 'open'), inArray(schema.tasks.type, ['linkedin_connect', 'linkedin_message']), lte(schema.tasks.dueAt, new Date(Date.now() + 12 * 3_600_000)), isNull(schema.tasks.suggestedCopy)), limit: 10 })
    let drafted = 0
    for (const t of due) {
      try {
        await svc.draftTaskCopy(t.id)
        drafted++
      } catch (e) {
        console.error('draft failed', t.id, (e as Error).message)
      }
    }
    return { drafted }
  })

  // Daily maintenance: expire signals, rescore, velocity snapshots, budgeted Apollo signal polling.
  await work<Record<string, never>>(JOBS.dailyMaintenance, async () => {
    const db = getDb()
    const settings = await svc.getSettings()
    const ids = await svc.accountsNeedingRescore(2000)
    for (const id of ids) await svc.rescoreAccount(id)
    let polled = 0
    if (settings.apollo.signalPollEnabled && svc.getApollo().configured) {
      const budget = Math.max(0, Math.floor(settings.apollo.dailyCreditBudget / 2))
      const stale = new Date(Date.now() - 6 * 86_400_000)
      const targets = await db.query.accounts.findMany({
        where: and(inArray(schema.accounts.state, ['monitoring', 'activated', 'researched', 'ready', 'contacted', 'engaged']), or(isNull(schema.accounts.lastSignalPollAt), lte(schema.accounts.lastSignalPollAt, stale))),
        with: { score: true }, limit: 500,
      })
      const ordered = targets.sort((a, b) => (b.score?.fit ?? 0) - (a.score?.fit ?? 0)).slice(0, budget)
      for (const a of ordered) {
        await svc.enqueue(JOBS.pollSignals, { accountId: a.id }, { singletonKey: `poll:${a.id}:${new Date().toISOString().slice(0, 10)}` }).catch(() => {})
        polled++
      }
    }
    return { rescored: ids.length, pollsQueued: polled }
  })

  await work<Record<string, never>>(JOBS.optimize, async () => {
    const { id: ws } = await svc.getWorkspace()
    const db = getDb()
    const recent = await db.query.recommendations.findFirst({ where: eq(schema.recommendations.workspaceId, ws), orderBy: desc(schema.recommendations.createdAt) })
    if (recent && Date.now() - recent.createdAt.getTime() < 6 * 86_400_000) return { skipped: 'recent recommendations exist' }
    const res = await fetch(`${process.env.API_BASE_URL ?? 'http://localhost:4000'}/v1/agents/optimize`, { method: 'POST' })
    return { status: res.status }
  })

  // ---- schedules ------------------------------------------------------------
  await boss.schedule(JOBS.syncManyreach, '*/15 * * * *', {}, { singletonKey: 'sync' })
  await boss.schedule(JOBS.sequenceStep, '0 * * * *', {}, { singletonKey: 'seq' })
  await boss.schedule(JOBS.dailyMaintenance, '0 3 * * *', {}, { singletonKey: 'daily' })
  await boss.schedule(JOBS.optimize, '0 6 * * 1', {}, { singletonKey: 'optimize' })

  log('GTMOS worker ready — queues:', Object.values(JOBS).join(', '))
  // Kick an initial sync so mailboxes/campaign stats appear right away.
  await svc.enqueue(JOBS.syncManyreach, {}, { singletonKey: 'sync-boot' }).catch(() => {})

  const shutdown = async () => {
    log('shutting down')
    await svc.stopBoss()
    process.exit(0)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
