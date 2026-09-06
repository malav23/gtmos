import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { formatDistanceToNowStrict, format, isToday, isYesterday } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const fmt = {
  num: (n: number | null | undefined, d = 0) => (n == null ? '—' : new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n)),
  money: (n: number | null | undefined) => (n == null ? '—' : n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${Math.round(n)}`),
  pct: (n: number | null | undefined, d = 1) => (n == null || Number.isNaN(n) ? '—' : `${(n * 100).toFixed(d)}%`),
  ago: (d: string | Date | null | undefined) => (d ? formatDistanceToNowStrict(new Date(d), { addSuffix: true }) : '—'),
  date: (d: string | Date | null | undefined) => {
    if (!d) return '—'
    const x = new Date(d)
    if (isToday(x)) return `Today ${format(x, 'HH:mm')}`
    if (isYesterday(x)) return `Yesterday ${format(x, 'HH:mm')}`
    return format(x, 'MMM d')
  },
  dateTime: (d: string | Date | null | undefined) => (d ? format(new Date(d), 'MMM d, HH:mm') : '—'),
  title: (s: string | null | undefined) => (s ? s.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()) : '—'),
  name: (c: { firstName?: string | null; lastName?: string | null; email?: string | null } | null | undefined) => (c ? [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || 'Unknown' : '—'),
  initials: (s: string | null | undefined) => (s ? s.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') : '?'),
}

export function scoreTone(n: number) {
  if (n >= 80) return 'success'
  if (n >= 60) return 'accent'
  if (n >= 40) return 'warning'
  return 'muted'
}

export const STATE_TONE: Record<string, string> = {
  discovered: 'muted', enriched: 'muted', monitoring: 'info', activated: 'accent', researched: 'accent', ready: 'accent', contacted: 'warning', engaged: 'warning',
  qualified: 'success', meeting: 'success', opportunity: 'success', customer: 'success', nurture: 'muted', disqualified: 'danger', unsubscribed: 'danger', suppressed: 'danger', lost: 'danger',
}
