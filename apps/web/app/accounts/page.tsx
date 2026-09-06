'use client'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Search, Building2, Filter } from 'lucide-react'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Button } from '@/components/ui/button'
import { Input, NativeSelect } from '@/components/ui/input'
import { Table, THead, TBody, TR, TH, TD, Empty, TableSkeleton } from '@/components/ui/table'
import { Badge, StateBadge } from '@/components/ui/badge'
import { Score } from '@/components/ui/misc'
import { AccountActionsMenu, AccountLink, AddAccountDialog, TierBadge } from '@/components/accounts/bits'
import { useGet, qk, qs } from '@/lib/queries'
import { useQueryFlag } from '@/lib/hooks'
import { fmt, STATE_TONE, cn } from '@/lib/utils'
import type { Account } from '@/lib/types'

const STATE_GROUPS: { label: string; states: string[] }[] = [
  { label: 'All', states: [] },
  { label: 'Monitoring', states: ['discovered', 'enriched', 'monitoring'] },
  { label: 'Activated', states: ['activated', 'researched', 'ready'] },
  { label: 'In outreach', states: ['contacted', 'engaged'] },
  { label: 'Pipeline', states: ['qualified', 'meeting', 'opportunity', 'customer'] },
  { label: 'Parked', states: ['nurture', 'disqualified', 'unsubscribed', 'suppressed', 'lost'] },
]

export default function AccountsPage() {
  const router = useRouter()
  const newFlag = useQueryFlag('new')
  const stateFlag = useQueryFlag('state')
  const sortFlag = useQueryFlag('sort')
  const [q, setQ] = React.useState('')
  const [group, setGroup] = React.useState(0)
  const [sort, setSort] = React.useState('opportunity')
  const [add, setAdd] = React.useState(false)
  React.useEffect(() => { if (newFlag) setAdd(true) }, [newFlag])
  React.useEffect(() => { if (sortFlag) setSort(sortFlag) }, [sortFlag])
  React.useEffect(() => { if (stateFlag) { const i = STATE_GROUPS.findIndex((g) => g.states.join(',') === stateFlag); if (i >= 0) setGroup(i) } }, [stateFlag])
  const params = { q: q || undefined, state: STATE_GROUPS[group]!.states.join(',') || undefined, sort, limit: 200 }
  const { data, isLoading, error, refetch } = useGet<{ items: Account[]; total: number; counts: Record<string, number> }>(qk.accounts(params), `/v1/accounts${qs(params)}`)
  const countFor = (states: string[]) => (states.length ? states.reduce((n, s) => n + (data?.counts[s] ?? 0), 0) : Object.values(data?.counts ?? {}).reduce((a, b) => a + b, 0))
  return (
    <>
      <PageHeader title="Accounts" description="Account-first target universe. Scores explain themselves — click a row for the full workspace." actions={<><Button size="sm" onClick={() => router.push('/icps')}><Filter /> Source from ICP</Button><Button variant="accent" size="sm" onClick={() => setAdd(true)}><Plus /> Add account</Button></>}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-surface-2 p-0.5">
            {STATE_GROUPS.map((g, i) => (
              <button key={g.label} onClick={() => setGroup(i)} className={cn('h-7 rounded-md px-2.5 text-xs font-medium transition-all', group === i ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg')}>{g.label} <span className="ml-1 text-[10.5px] text-fg-subtle tnum">{countFor(g.states)}</span></button>
            ))}
          </div>
          <div className="relative ml-auto w-64"><Search className="pointer-events-none absolute left-2 top-2 size-3.5 text-fg-subtle" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or domain" className="pl-7" /></div>
          <NativeSelect value={sort} onChange={(e) => setSort(e.target.value)} className="w-40">
            <option value="opportunity">Sort: Opportunity</option><option value="velocity">Sort: Velocity</option><option value="fit">Sort: Fit</option><option value="recent">Sort: Recently updated</option><option value="name">Sort: Name</option>
          </NativeSelect>
        </div>
      </PageHeader>
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      <div className="card overflow-hidden">
        {isLoading ? <TableSkeleton /> : !data?.items.length ? (
          <Empty icon={<Building2 />} title="No accounts here yet" description="Build an ICP and source accounts from Apollo, or add one manually. Accounts move from monitoring to active outreach when activation rules fire." action={<div className="flex gap-2"><Button onClick={() => router.push('/icps')}>Go to ICPs</Button><Button variant="accent" onClick={() => setAdd(true)}><Plus /> Add account</Button></div>} />
        ) : (
          <Table>
            <THead><TR><TH>Account</TH><TH>State</TH><TH>Fit</TH><TH>Intent</TH><TH>Timing</TH><TH>Eng</TH><TH>Opportunity</TH><TH>Why now</TH><TH>Size</TH><TH>Contacts</TH><TH>Last activity</TH><TH /></TR></THead>
            <TBody>
              {data.items.map((a) => (
                <TR key={a.id} className="cursor-pointer" onClick={() => router.push(`/accounts/${a.id}`)}>
                  <TD className="max-w-[260px]"><div className="flex items-center gap-2"><AccountLink account={a} /><TierBadge tier={a.tier} /></div></TD>
                  <TD><StateBadge state={a.state} tones={STATE_TONE} /></TD>
                  <TD><Score value={a.score?.fit} size="sm" /></TD>
                  <TD><Score value={a.score?.intent} size="sm" /></TD>
                  <TD><Score value={a.score?.timing} size="sm" /></TD>
                  <TD><Score value={a.score?.engagement} size="sm" /></TD>
                  <TD><Score value={a.score?.opportunity} delta={a.score?.velocity} size="md" /></TD>
                  <TD className="max-w-[240px]"><span className="line-clamp-1 text-xs text-fg-muted">{a.whyNow ?? (a.nextBestAction?.reasons?.[0] ?? '—')}</span></TD>
                  <TD className="text-xs text-fg-muted tnum">{a.employeeCount ? fmt.num(a.employeeCount) : '—'}</TD>
                  <TD className="text-xs text-fg-muted tnum">{a.contactCount ?? 0}</TD>
                  <TD className="text-xs text-fg-subtle whitespace-nowrap">{fmt.ago(a.lastActivityAt ?? a.updatedAt)}</TD>
                  <TD onClick={(e) => e.stopPropagation()}><AccountActionsMenu account={a} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </div>
      {data ? <p className="mt-2 text-[11px] text-fg-subtle">{data.items.length} of {data.total} accounts</p> : null}
      <AddAccountDialog open={add} onOpenChange={setAdd} />
      <span className="hidden"><Badge /></span>
    </>
  )
}
