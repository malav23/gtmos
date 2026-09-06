export interface HttpLog {
  provider: string
  operation: string
  request?: unknown
  responseStatus?: number
  responseSummary?: string
  creditsEstimate: number
  durationMs: number
  error?: string
}
export type Logger = (entry: HttpLog) => void | Promise<void>

export class IntegrationError extends Error {
  constructor(
    public provider: string,
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(`${provider}: ${status} ${message}`)
  }
  get isAuth() {
    return this.status === 401 || this.status === 403
  }
  get isRateLimit() {
    return this.status === 429
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  headers?: Record<string, string>
  query?: Record<string, string | number | boolean | undefined | string[]>
  body?: unknown
  operation: string
  creditsEstimate?: number
  retries?: number
  timeoutMs?: number
  /** keys to strip from the logged request */
  redact?: string[]
}

export function buildUrl(base: string, path: string, query?: RequestOptions['query']): string {
  const url = new URL(path.replace(/^\//, ''), base.endsWith('/') ? base : base + '/')
  if (query)
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined) continue
      if (Array.isArray(v)) v.forEach((x) => url.searchParams.append(k, String(x)))
      else url.searchParams.set(k, String(v))
    }
  return url.toString()
}

export async function request<T>(
  provider: string,
  base: string,
  path: string,
  opts: RequestOptions,
  log?: Logger,
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  const url = buildUrl(base, path, opts.query)
  const method = opts.method ?? 'GET'
  const retries = opts.retries ?? 2
  const started = Date.now()
  let attempt = 0
  let lastErr: unknown
  while (attempt <= retries) {
    attempt++
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 30_000)
    try {
      const res = await fetchImpl(url, {
        method,
        headers: { Accept: 'application/json', ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...opts.headers },
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        signal: ctrl.signal,
      })
      clearTimeout(timer)
      const text = await res.text()
      let json: unknown = null
      try {
        json = text ? JSON.parse(text) : null
      } catch {
        json = text
      }
      if (res.status === 429 || res.status >= 500) {
        if (attempt <= retries) {
          await sleep(backoff(attempt, res.headers.get('retry-after')))
          continue
        }
      }
      await log?.({
        provider,
        operation: opts.operation,
        request: redact({ method, path, query: opts.query, body: opts.body }, opts.redact),
        responseStatus: res.status,
        responseSummary: summarize(json),
        creditsEstimate: res.ok ? (opts.creditsEstimate ?? 0) : 0,
        durationMs: Date.now() - started,
        error: res.ok ? undefined : summarize(json),
      })
      if (!res.ok) throw new IntegrationError(provider, res.status, summarize(json), json)
      return json as T
    } catch (err) {
      clearTimeout(timer)
      lastErr = err
      if (err instanceof IntegrationError) throw err
      if (attempt <= retries) {
        await sleep(backoff(attempt, null))
        continue
      }
    }
  }
  await log?.({
    provider,
    operation: opts.operation,
    request: redact({ method, path, query: opts.query }, opts.redact),
    creditsEstimate: 0,
    durationMs: Date.now() - started,
    error: String(lastErr),
  })
  throw new IntegrationError(provider, 0, `network error: ${String(lastErr)}`)
}

function backoff(attempt: number, retryAfter: string | null) {
  if (retryAfter && !Number.isNaN(Number(retryAfter))) return Number(retryAfter) * 1000
  return Math.min(8000, 500 * 2 ** attempt) + Math.random() * 250
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function summarize(json: unknown): string {
  if (json == null) return ''
  if (typeof json === 'string') return json.slice(0, 300)
  const o = json as Record<string, unknown>
  if (typeof o.error === 'string') return o.error.slice(0, 300)
  if (typeof o.message === 'string') return o.message.slice(0, 300)
  return JSON.stringify(json).slice(0, 300)
}

export function redact(obj: unknown, keys: string[] = []): unknown {
  const secret = new Set([...keys, 'apikey', 'api_key', 'x-api-key', 'authorization', 'pass', 'password', 'token'].map((k) => k.toLowerCase()))
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk)
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {}
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) out[k] = secret.has(k.toLowerCase()) ? '***' : walk(val)
      return out
    }
    return v
  }
  return walk(obj)
}
