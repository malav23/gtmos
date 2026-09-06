'use client'
import * as React from 'react'
import Link from 'next/link'
import { Search, Users, Star } from 'lucide-react'
import { Linkedin } from '@/components/ui/icons'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Input, NativeSelect } from '@/components/ui/input'
import { Table, THead, TBody, TR, TH, TD, Empty, TableSkeleton } from '@/components/ui/table'
import { Badge, StateBadge } from '@/components/ui/badge'
import { useGet, qk, qs } from '@/lib/queries'
import { fmt, STATE_TONE, cn } from '@/lib/utils'
import type { Contact } from '@/lib/types'

const ROLES = ['economic_buyer', 'champion', 'operational_owner', 'user', 'influencer', 'technical_buyer', 'blocker']
export default function ContactsPage() {
  const [q, setQ] = React.useState('')
  const [role, setRole] = React.useState('')
  const params = { q: q || undefined, role: role || undefined, limit: 300 }
  const { data, isLoading, error, refetch } = useGet<{ items: Contact[] }>(qk.contacts(params), `/v1/contacts${qs(params)}`)
  return (
    <>
      <PageHeader title="Contacts" description="Buying-committee members across all accounts. Contacts belong to accounts — add them from an account workspace.">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64"><Search className="pointer-events-none absolute left-2 top-2 size-3.5 text-fg-subtle" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, title, email" className="pl-7" /></div>
          <NativeSelect value={role} onChange={(e) => setRole(e.target.value)} className="w-44"><option value="">All committee roles</option>{ROLES.map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}</NativeSelect>
          {data ? <span className="ml-auto text-xs text-fg-subtle">{data.items.length} contacts</span> : null}
        </div>
      </PageHeader>
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      <div className="card overflow-hidden">
        {isLoading ? <TableSkeleton /> : !data?.items.length ? <Empty icon={<Users />} title="No contacts yet" description="Activate an account and run Discover contacts, or add contacts manually from the account page." /> : (
          <Table>
            <THead><TR><TH>Contact</TH><TH>Title</TH><TH>Account</TH><TH>Persona</TH><TH>Role</TH><TH>Email</TH><TH>LinkedIn</TH><TH>State</TH><TH>Last contacted</TH></TR></THead>
            <TBody>{data.items.map((c) => (
              <TR key={c.id}>
                <TD><Link href={`/accounts/${c.accountId}?tab=people`} className="flex items-center gap-2 font-medium hover:underline"><span className="inline-flex size-6 items-center justify-center rounded-full bg-surface-2 text-[10px] font-semibold text-fg-muted">{fmt.initials(fmt.name(c))}</span>{fmt.name(c)}{c.isPrimary ? <Star className="size-3 fill-warning text-warning" /> : null}</Link></TD>
                <TD className="max-w-[220px] truncate text-fg-muted">{c.title ?? '—'}</TD>
                <TD>{c.account ? <Link href={`/accounts/${c.account.id}`} className="flex items-center gap-2 hover:underline"><span>{c.account.name}</span><StateBadge state={c.account.state} tones={STATE_TONE} /></Link> : '—'}</TD>
                <TD className="text-xs">{c.persona ?? '—'}</TD>
                <TD>{c.committeeRole ? <Badge tone="info">{c.committeeRole.replace(/_/g, ' ')}</Badge> : '—'}</TD>
                <TD className="text-xs">{c.email ? <span className="inline-flex items-center gap-1"><span className={cn('size-1.5 rounded-full', c.emailStatus === 'verified' ? 'bg-success' : 'bg-fg-subtle')} />{c.email}</span> : <span className="text-fg-subtle">—</span>}</TD>
                <TD>{c.linkedinUrl ? <a href={c.linkedinUrl} target="_blank" rel="noreferrer" className={cn('inline-flex items-center gap-1 text-xs hover:underline', c.linkedinConnected ? 'text-info' : 'text-fg-muted')}><Linkedin className="size-3.5" />{c.linkedinConnected ? 'connected' : 'profile'}</a> : <span className="text-xs text-fg-subtle">—</span>}</TD>
                <TD><Badge tone={c.state === 'active' ? 'success' : 'danger'}>{c.state}</Badge></TD>
                <TD className="text-xs text-fg-subtle">{fmt.ago(c.lastContactedAt)}</TD>
              </TR>
            ))}</TBody>
          </Table>
        )}
      </div>
    </>
  )
}
