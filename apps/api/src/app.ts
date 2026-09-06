import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { HTTPException } from 'hono/http-exception'
import { IntegrationError } from '@gtmos/integrations'
import { accounts, contacts, icps, rules, signals } from './routes/target'
import { campaigns, enrollments, messages, sequences, tasks } from './routes/outreach'
import { inbox } from './routes/inbox'
import { meetings, opportunities } from './routes/crm'
import { agents, analytics, home, settings, webhooks } from './routes/system'
import { HttpError } from './routes/_util'

export const app = new Hono()
  .use('*', cors({ origin: (o) => o || '*', credentials: true }))
  .use('*', logger())
  .get('/health', (c) => c.json({ ok: true, time: new Date().toISOString() }))
  .route('/v1/home', home)
  .route('/v1/accounts', accounts)
  .route('/v1/contacts', contacts)
  .route('/v1/icps', icps)
  .route('/v1/signals', signals)
  .route('/v1/rules', rules)
  .route('/v1/campaigns', campaigns)
  .route('/v1/sequences', sequences)
  .route('/v1/enrollments', enrollments)
  .route('/v1/messages', messages)
  .route('/v1/tasks', tasks)
  .route('/v1/inbox', inbox)
  .route('/v1/meetings', meetings)
  .route('/v1/opportunities', opportunities)
  .route('/v1/analytics', analytics)
  .route('/v1/agents', agents)
  .route('/v1/settings', settings)
  .route('/webhooks', webhooks)

app.onError((err, c) => {
  if (err instanceof HTTPException) return err.getResponse()
  if (err instanceof HttpError) return c.json({ type: 'about:blank', title: err.message, status: err.status }, err.status as 400)
  if (err instanceof IntegrationError) return c.json({ type: 'integration', title: err.message, status: 502, provider: err.provider, upstreamStatus: err.status }, 502)
  console.error(err)
  return c.json({ type: 'about:blank', title: (err as Error).message ?? 'Internal error', status: 500 }, 500)
})
app.notFound((c) => c.json({ type: 'about:blank', title: 'Not found', status: 404 }, 404))

export type AppType = typeof app
export default app
