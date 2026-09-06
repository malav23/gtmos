import type { AccountState } from '@gtmos/shared'

const ORDER: AccountState[] = [
  'discovered',
  'enriched',
  'monitoring',
  'activated',
  'researched',
  'ready',
  'contacted',
  'engaged',
  'qualified',
  'meeting',
  'opportunity',
  'customer',
]
const SIDE: AccountState[] = ['nurture', 'disqualified', 'unsubscribed', 'suppressed', 'lost']

export const ACCOUNT_TRANSITIONS: Record<AccountState, AccountState[]> = {
  discovered: ['enriched', 'monitoring', 'disqualified', 'suppressed'],
  enriched: ['monitoring', 'activated', 'disqualified', 'suppressed'],
  monitoring: ['activated', 'contacted', 'engaged', 'nurture', 'disqualified', 'suppressed'],
  activated: ['researched', 'ready', 'contacted', 'engaged', 'monitoring', 'nurture', 'disqualified', 'suppressed'],
  researched: ['ready', 'contacted', 'engaged', 'monitoring', 'nurture', 'disqualified', 'suppressed'],
  ready: ['contacted', 'engaged', 'monitoring', 'nurture', 'disqualified', 'suppressed'],
  contacted: ['engaged', 'nurture', 'disqualified', 'unsubscribed', 'suppressed', 'lost', 'qualified', 'meeting'],
  engaged: ['qualified', 'meeting', 'nurture', 'disqualified', 'unsubscribed', 'suppressed', 'lost'],
  qualified: ['meeting', 'opportunity', 'nurture', 'disqualified', 'lost'],
  meeting: ['qualified', 'opportunity', 'nurture', 'disqualified', 'lost'],
  opportunity: ['customer', 'lost', 'nurture'],
  customer: ['lost'],
  nurture: ['monitoring', 'activated', 'engaged', 'disqualified', 'suppressed'],
  disqualified: ['monitoring'],
  unsubscribed: [],
  suppressed: ['monitoring'],
  lost: ['nurture', 'monitoring'],
}

export function canTransition(from: AccountState, to: AccountState): boolean {
  return from === to || ACCOUNT_TRANSITIONS[from].includes(to)
}

export function assertTransition(from: AccountState, to: AccountState): void {
  if (!canTransition(from, to)) throw new Error(`Invalid account transition ${from} → ${to}`)
}

export function isTerminal(state: AccountState): boolean {
  return state === 'unsubscribed'
}
export function isActiveOutbound(state: AccountState): boolean {
  return ['activated', 'researched', 'ready', 'contacted', 'engaged'].includes(state)
}
export function stateRank(state: AccountState): number {
  const i = ORDER.indexOf(state)
  return i >= 0 ? i : ORDER.length + SIDE.indexOf(state)
}
export function isOutreachAllowed(state: AccountState): boolean {
  return !['unsubscribed', 'suppressed', 'disqualified', 'customer', 'lost'].includes(state)
}
