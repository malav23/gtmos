import { createHmac, timingSafeEqual } from 'node:crypto'
import type { MrWebhookEvent } from './types'

export type NormalizedMrEvent =
  | { kind: 'reply'; email: string; campaignId: number | null; subject: string | null; body: string; from: string | null; externalId: string | null; at: Date; raw: MrWebhookEvent }
  | { kind: 'sent' | 'opened' | 'clicked' | 'bounced' | 'unsubscribed' | 'interested' | 'unknown'; email: string | null; campaignId: number | null; externalId: string | null; at: Date; raw: MrWebhookEvent }

/** Normalise a Manyreach webhook payload. Field names vary per event template, so we match loosely. */
export function normalizeWebhook(p: MrWebhookEvent): NormalizedMrEvent {
  const evt = String(p.event ?? p.eventType ?? p.type ?? '').toLowerCase()
  const email = str(p.email ?? p.prospectEmail ?? p.to ?? p.prospect_email)
  const campaignId = num(p.campaignID ?? p.campaignId ?? p.campaign_id)
  const externalId = p.messageId != null ? String(p.messageId) : p.emailID != null ? String(p.emailID) : null
  const at = date(p.date ?? p.timestamp ?? p.dateReceived ?? p.date_received) ?? new Date()
  const body = str(p.replyBody ?? p.body ?? p.message ?? p.text ?? p.reply)
  if (evt.includes('repl') || (body && !evt)) {
    return { kind: 'reply', email: email ?? '', campaignId, subject: str(p.subject), body: body ?? '', from: str(p.from ?? p.sender), externalId, at, raw: p }
  }
  const kind: NormalizedMrEvent['kind'] = evt.includes('bounce')
    ? 'bounced'
    : evt.includes('unsub')
      ? 'unsubscribed'
      : evt.includes('open')
        ? 'opened'
        : evt.includes('click')
          ? 'clicked'
          : evt.includes('sent') || evt.includes('send')
            ? 'sent'
            : evt.includes('interest')
              ? 'interested'
              : 'unknown'
  return { kind, email, campaignId, externalId, at, raw: p }
}

/** Optional HMAC verification if the user configures a shared secret in Manyreach's webhook headers. */
export function verifyWebhookSignature(rawBody: string, signature: string | null | undefined, secret: string | undefined): boolean {
  if (!secret) return true
  if (!signature) return false
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(signature.replace(/^sha256=/, ''))
  return a.length === b.length && timingSafeEqual(a, b)
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v : null
}
function num(v: unknown): number | null {
  const n = Number(v)
  return v == null || Number.isNaN(n) ? null : n
}
function date(v: unknown): Date | null {
  if (!v) return null
  const d = new Date(String(v))
  return Number.isNaN(d.getTime()) ? null : d
}
