import type { CommitteeRole } from '@gtmos/shared'

const RULES: { test: RegExp; role: CommitteeRole; persona: string; priority: number }[] = [
  { test: /\b(chief revenue officer|cro)\b/i, role: 'economic_buyer', persona: 'CRO', priority: 9 },
  { test: /\b(ceo|founder|co-founder|owner|president)\b/i, role: 'economic_buyer', persona: 'CEO / Founder', priority: 7 },
  { test: /\b(cfo|finance)\b/i, role: 'blocker', persona: 'Finance', priority: 3 },
  { test: /\b(vp|vice president|head|director)\b.*\b(rev ?ops|revenue operations|sales operations|sales ops|gtm operations)\b/i, role: 'champion', persona: 'VP Revenue Operations', priority: 10 },
  { test: /\b(rev ?ops|revenue operations|sales operations)\b/i, role: 'operational_owner', persona: 'RevOps', priority: 8 },
  { test: /\b(vp|vice president|head|director|svp|evp)\b.*\bsales\b/i, role: 'influencer', persona: 'VP Sales', priority: 8 },
  { test: /\b(sdr|bdr|business development|sales development)\b.*\b(manager|lead|head|director)\b/i, role: 'user', persona: 'Head of SDR', priority: 7 },
  { test: /\b(head|director|manager)\b.*\b(sdr|bdr|business development|sales development)\b/i, role: 'user', persona: 'Head of SDR', priority: 7 },
  { test: /\b(cmo|chief marketing|vp marketing|head of marketing|demand gen)\b/i, role: 'influencer', persona: 'Marketing', priority: 5 },
  { test: /\b(cto|cio|vp engineering|head of engineering|it director|security)\b/i, role: 'technical_buyer', persona: 'Technical', priority: 3 },
  { test: /\b(account executive|ae|sales rep|sdr|bdr)\b/i, role: 'user', persona: 'Seller', priority: 2 },
  { test: /\b(coo|chief operating|operations)\b/i, role: 'operational_owner', persona: 'Operations', priority: 6 },
]

export function inferCommitteeRole(title: string | null | undefined): {
  role: CommitteeRole
  persona: string
  priority: number
} {
  const t = title ?? ''
  for (const r of RULES) if (r.test.test(t)) return { role: r.role, persona: r.persona, priority: r.priority }
  return { role: 'influencer', persona: 'Other', priority: 1 }
}

export function inferSeniority(title: string | null | undefined): string {
  const t = (title ?? '').toLowerCase()
  if (/\b(ceo|cro|cfo|coo|cto|cmo|cio|chief)\b/.test(t)) return 'c_suite'
  if (/\b(founder|co-founder|owner)\b/.test(t)) return 'founder'
  if (/\b(svp|evp|vp|vice president)\b/.test(t)) return 'vp'
  if (/\b(head|director)\b/.test(t)) return 'director'
  if (/\b(manager|lead)\b/.test(t)) return 'manager'
  if (/\b(senior|sr\.?)\b/.test(t)) return 'senior'
  return 'entry'
}

/** Order contacts for outreach: persona priority desc, then verified email first. */
export function rankContacts<T extends { title: string | null; emailStatus?: string | null }>(contacts: T[]): T[] {
  return [...contacts].sort((a, b) => {
    const pa = inferCommitteeRole(a.title).priority
    const pb = inferCommitteeRole(b.title).priority
    if (pb !== pa) return pb - pa
    const ea = a.emailStatus === 'verified' ? 1 : 0
    const eb = b.emailStatus === 'verified' ? 1 : 0
    return eb - ea
  })
}
