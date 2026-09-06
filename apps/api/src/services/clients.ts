import { ApolloClient, ManyreachClient, type HttpLog } from '@gtmos/integrations'
import { getDb, schema } from '@gtmos/db'
import { aiConfigured, modelId } from '@gtmos/agents'
import { getWorkspace } from './workspace'

async function logger(entry: HttpLog) {
  try {
    const { id } = await getWorkspace()
    await getDb().insert(schema.integrationLogs).values({
      workspaceId: id,
      provider: entry.provider,
      operation: entry.operation,
      request: entry.request,
      responseStatus: entry.responseStatus,
      responseSummary: entry.responseSummary,
      creditsEstimate: entry.creditsEstimate,
      durationMs: entry.durationMs,
      error: entry.error,
    })
  } catch (err) {
    console.error('integration log failed', err)
  }
}

let apollo: ApolloClient | null = null
let manyreach: ManyreachClient | null = null

export function getApollo() {
  if (!apollo) apollo = new ApolloClient({ apiKey: process.env.APOLLO_API_KEY ?? '', log: logger })
  return apollo
}
export function getManyreach() {
  if (!manyreach) manyreach = new ManyreachClient({ apiKey: process.env.MANYREACH_API_KEY ?? '', log: logger })
  return manyreach
}

export function mask(v: string | undefined) {
  if (!v) return null
  if (v.length <= 8) return '••••'
  return `${v.slice(0, 4)}••••${v.slice(-4)}`
}

export async function integrationStatus() {
  const out = {
    apollo: { configured: !!process.env.APOLLO_API_KEY, key: mask(process.env.APOLLO_API_KEY), ok: null as boolean | null, detail: '' },
    manyreach: { configured: !!process.env.MANYREACH_API_KEY, key: mask(process.env.MANYREACH_API_KEY), ok: null as boolean | null, detail: '' },
    anthropic: { configured: aiConfigured(), key: mask(process.env.ANTHROPIC_API_KEY), model: modelId(), ok: aiConfigured() },
    database: { configured: !!process.env.DATABASE_URL, url: (process.env.DATABASE_URL ?? '').replace(/\/\/([^:]+):([^@]+)@/, '//$1:••••@'), ok: true },
  }
  if (out.apollo.configured) {
    try {
      const h = await getApollo().health()
      out.apollo.ok = h.is_logged_in
      out.apollo.detail = h.is_logged_in ? 'Key accepted' : 'Key rejected by Apollo (is_logged_in=false). Check the key or plan API access.'
    } catch (e) {
      out.apollo.ok = false
      out.apollo.detail = String((e as Error).message)
    }
  }
  if (out.manyreach.configured) {
    try {
      await getManyreach().listCampaigns({ limit: 1 })
      out.manyreach.ok = true
      out.manyreach.detail = 'Key accepted'
    } catch (e) {
      out.manyreach.ok = false
      out.manyreach.detail = String((e as Error).message)
    }
  }
  return out
}
