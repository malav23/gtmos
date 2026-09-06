import { DEFAULT_PRESSURE_LIMITS } from '@gtmos/shared'

export interface Touch {
  contactId: string
  accountId: string
  at: Date
}
export interface PressureLimits {
  perContactTouches: number
  perContactWindowDays: number
  perAccountTouches: number
  perAccountWindowDays: number
}

export interface PressureCheck {
  allowed: boolean
  contactTouches: number
  accountTouches: number
  reasons: string[]
}

export function checkContactPressure(
  contactId: string,
  accountId: string,
  touches: Touch[],
  limits: PressureLimits = DEFAULT_PRESSURE_LIMITS,
  now = new Date(),
): PressureCheck {
  const cWin = now.getTime() - limits.perContactWindowDays * 86_400_000
  const aWin = now.getTime() - limits.perAccountWindowDays * 86_400_000
  const contactTouches = touches.filter((t) => t.contactId === contactId && t.at.getTime() >= cWin).length
  const accountTouches = touches.filter((t) => t.accountId === accountId && t.at.getTime() >= aWin).length
  const reasons: string[] = []
  if (contactTouches >= limits.perContactTouches)
    reasons.push(`contact reached ${contactTouches}/${limits.perContactTouches} touches in ${limits.perContactWindowDays}d`)
  if (accountTouches >= limits.perAccountTouches)
    reasons.push(`account reached ${accountTouches}/${limits.perAccountTouches} touches in ${limits.perAccountWindowDays}d`)
  return { allowed: reasons.length === 0, contactTouches, accountTouches, reasons }
}

export interface SuppressionEntry {
  scope: 'email' | 'domain' | 'contact' | 'account'
  value: string
  expiresAt?: Date | null
}

export function isSuppressed(
  target: { email?: string | null; domain?: string | null; contactId?: string; accountId?: string },
  list: SuppressionEntry[],
  now = new Date(),
): { suppressed: boolean; match?: SuppressionEntry } {
  for (const s of list) {
    if (s.expiresAt && s.expiresAt.getTime() <= now.getTime()) continue
    const v = s.value.toLowerCase()
    if (s.scope === 'email' && target.email && target.email.toLowerCase() === v) return { suppressed: true, match: s }
    if (s.scope === 'domain' && target.domain && target.domain.toLowerCase() === v) return { suppressed: true, match: s }
    if (s.scope === 'contact' && target.contactId === s.value) return { suppressed: true, match: s }
    if (s.scope === 'account' && target.accountId === s.value) return { suppressed: true, match: s }
  }
  return { suppressed: false }
}
