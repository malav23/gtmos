import { hc } from 'hono/client'
import type { AppType } from './app'

export type ApiClient = ReturnType<typeof hc<AppType>>
export function createApiClient(baseUrl: string, init?: RequestInit): ApiClient {
  return hc<AppType>(baseUrl, { init })
}
export type { AppType }
