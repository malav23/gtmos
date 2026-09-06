import { serve } from '@hono/node-server'
import { app } from './app'
import { getWorkspace } from './services/workspace'

const port = Number(process.env.API_PORT ?? 4000)
getWorkspace()
  .then(() => {
    serve({ fetch: app.fetch, port }, () => console.log(`GTMOS API listening on http://localhost:${port}`))
  })
  .catch((e) => {
    console.error('Failed to start API — is DATABASE_URL set and migrated?', e)
    process.exit(1)
  })
