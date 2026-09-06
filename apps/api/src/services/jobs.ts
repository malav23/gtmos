import { PgBoss } from 'pg-boss'
import { JOBS, type JobName } from '@gtmos/shared'

let boss: PgBoss | null = null
let starting: Promise<PgBoss> | null = null

export async function getBoss(): Promise<PgBoss> {
  if (boss) return boss
  if (!starting) {
    starting = (async () => {
      const isWorker = process.env.GTMOS_ROLE === 'worker'
      const b = new PgBoss({ connectionString: process.env.DATABASE_URL!, schema: 'pgboss', max: isWorker ? 3 : 1, supervise: isWorker, schedule: isWorker, migrate: isWorker })
      b.on('error', (e: Error) => console.error('[pg-boss]', e))
      await b.start()
      if (isWorker) for (const q of Object.values(JOBS)) await b.createQueue(q).catch(() => {})
      boss = b
      return b
    })()
  }
  return starting
}

export interface EnqueueOptions {
  startAfter?: number | Date
  singletonKey?: string
  retryLimit?: number
  priority?: number
}

export async function enqueue<T extends object>(name: JobName, data: T, opts: EnqueueOptions = {}) {
  const b = await getBoss()
  const o: Record<string, unknown> = { retryLimit: opts.retryLimit ?? 3, retryDelay: 30, retryBackoff: true, expireInSeconds: 60 * 15 }
  if (opts.startAfter !== undefined) o.startAfter = opts.startAfter
  if (opts.singletonKey !== undefined) o.singletonKey = opts.singletonKey
  if (opts.priority !== undefined) o.priority = opts.priority
  return b.send(name, data, o)
}

export async function stopBoss() {
  await boss?.stop({ graceful: true, timeout: 5000 })
  boss = null
  starting = null
}
