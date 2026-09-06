import { request, type Logger } from '../http'
import type { MrCampaign, MrCampaignProspect, MrEnvelope, MrList, MrMessage, MrProspectInput, MrSender } from './types'

const BASE = 'https://app.manyreach.com/api'

export interface ManyreachClientOptions {
  apiKey: string
  log?: Logger
  fetch?: typeof fetch
  baseUrl?: string
}

/**
 * Manyreach REST client (Swagger: https://app.manyreach.com/swagger/docs/v1).
 * Auth is a required `apikey` query parameter on every call.
 */
export class ManyreachClient {
  private key: string
  private log?: Logger
  private fetchImpl?: typeof fetch
  private base: string
  constructor(o: ManyreachClientOptions) {
    this.key = o.apiKey
    this.log = o.log
    this.fetchImpl = o.fetch
    this.base = o.baseUrl ?? BASE
  }
  get configured() {
    return !!this.key
  }
  private async call<T>(path: string, opts: Parameters<typeof request>[3]): Promise<T> {
    const res = await request<MrEnvelope<T> | T>(
      'manyreach',
      this.base,
      path,
      { ...opts, query: { ...opts.query, apikey: this.key }, redact: ['apikey', 'pass'] },
      this.log,
      this.fetchImpl,
    )
    if (res && typeof res === 'object' && 'code' in (res as MrEnvelope<T>) && 'data' in (res as MrEnvelope<T>)) {
      const env = res as MrEnvelope<T>
      if (env.code !== 1 && env.code !== 200 && env.code !== 0) throw new Error(`manyreach: ${env.message}`)
      return env.data
    }
    return res as T
  }

  me() {
    return this.call<unknown>('zapier/me', { operation: 'me' })
  }

  listCampaigns(opts: { includeArchived?: boolean; status?: string; limit?: number } = {}) {
    return this.call<MrCampaign[]>('campaigns', {
      operation: 'campaigns_list',
      query: { include_archived: opts.includeArchived, status: opts.status, limit: opts.limit },
    })
  }

  getCampaign(campaignId: number) {
    return this.call<MrCampaign>(`campaigns/${campaignId}`, { operation: 'campaign_get' })
  }

  campaignProspects(campaignId: number) {
    return this.call<MrCampaignProspect[]>(`campaigns/${campaignId}/prospects`, { operation: 'campaign_prospects' })
  }

  /** POST /campaigns/prospects/add — single prospect. */
  addProspect(campaignId: number, prospect: MrProspectInput, opts: { listId?: number; newListName?: string; addOnlyIfNew?: boolean; notInOtherCampaign?: boolean; sendQuickly?: boolean } = {}) {
    return this.call<unknown>('campaigns/prospects/add', {
      method: 'POST',
      operation: 'prospect_add',
      query: { campaignid: campaignId, listid: opts.listId, newListName: opts.newListName, addOnlyIfNew: opts.addOnlyIfNew, notInOtherCampaign: opts.notInOtherCampaign, sendQuickly: opts.sendQuickly },
      body: prospect,
    })
  }

  /** POST /campaigns/prospects/add/bulk — many prospects. */
  addProspectsBulk(campaignId: number, prospects: MrProspectInput[], opts: { listId?: number; newListName?: string; addOnlyIfNew?: boolean; notInOtherCampaign?: boolean } = {}) {
    return this.call<unknown>('campaigns/prospects/add/bulk', {
      method: 'POST',
      operation: 'prospect_add_bulk',
      query: { campaignid: campaignId, listid: opts.listId, newListName: opts.newListName ?? 'GTMOS', addOnlyIfNew: opts.addOnlyIfNew, notInOtherCampaign: opts.notInOtherCampaign ?? true },
      body: prospects,
    })
  }

  /** POST /campaigns/prospects/stop — stop future sends to a prospect in a campaign. */
  stopProspect(campaignId: number, email: string) {
    return this.call<unknown>('campaigns/prospects/stop', { method: 'POST', operation: 'prospect_stop', query: { campaignid: campaignId, email } })
  }

  /** POST /prospects/status/update — body shape is provider-defined; we pass { apikey, email, status }. */
  updateProspectStatus(email: string, status: string, extra: Record<string, unknown> = {}) {
    return this.call<unknown>('prospects/status/update', { method: 'POST', operation: 'prospect_status', body: { apikey: this.key, email, status, ...extra } })
  }

  addTags(email: string, tags: string[]) {
    return this.call<unknown>('prospects/prospects/tags/add', { method: 'POST', operation: 'prospect_tags', query: { email, tags: tags.join(',') } })
  }

  /** GET /prospects/messages/{email} — sent/received history. Requires startTime or endTime. */
  messageHistory(email: string, range: { startTime?: Date; endTime?: Date }) {
    return this.call<MrMessage[] | { messages?: MrMessage[] }>(`prospects/messages/${encodeURIComponent(email)}`, {
      operation: 'prospect_messages',
      query: { startTime: range.startTime?.toISOString(), endTime: range.endTime?.toISOString() },
    })
  }

  lists() {
    return this.call<MrList[]>('lists', { operation: 'lists' })
  }

  /** Senders = mailboxes. The API returns an OAuth token in `pass`; we strip it. */
  async senders(): Promise<MrSender[]> {
    const raw = await this.call<Array<MrSender & { pass?: unknown }>>('sender', { operation: 'senders' })
    return (raw ?? []).map(({ pass: _pass, ...s }) => s)
  }
}

export function campaignHealth(c: MrCampaign) {
  const sent = c.sents || 0
  const rate = (n: number) => (sent ? n / sent : 0)
  return {
    sent,
    openRate: rate(c.opens || 0),
    clickRate: rate(c.clicks || 0),
    replyRate: rate(c.replies || 0),
    bounceRate: rate(c.bounces || 0),
  }
}

/** Mailbox health 0..100 from bounce/reply behaviour and error flags. */
export function senderHealthScore(s: MrSender, stats?: { sent: number; bounced: number; replied: number }) {
  let score = 100
  if (s.hasErrors) score -= 40
  if (stats && stats.sent > 20) {
    const bounce = stats.bounced / stats.sent
    if (bounce > 0.08) score -= 40
    else if (bounce > 0.04) score -= 20
    else if (bounce > 0.02) score -= 8
    const reply = stats.replied / stats.sent
    if (reply < 0.005) score -= 10
  }
  return Math.max(0, Math.min(100, Math.round(score)))
}
