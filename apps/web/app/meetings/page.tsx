'use client'
import * as React from 'react'
import { CalendarCheck, Plus, Check, X } from 'lucide-react'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Table, THead, TBody, TR, TH, TD, Empty, TableSkeleton } from '@/components/ui/table'
import { AccountLink } from '@/components/accounts/bits'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { useQueryFlag } from '@/lib/hooks'
import { fmt } from '@/lib/utils'
import type { Meeting, Account, Contact } from '@/lib/types'

export default function MeetingsPage() {
  const newFlag = useQueryFlag('new')
  const accountFlag = useQueryFlag('accountId')
  const { data, isLoading, error, refetch } = useGet<Meeting[]>(qk.meetings, '/v1/meetings')
  const [open, setOpen] = React.useState(false)
  const [qualify, setQualify] = React.useState<Meeting | null>(null)
  React.useEffect(() => { if (newFlag) setOpen(true) }, [newFlag])
  const upcoming = (data ?? []).filter((m) => m.status === 'scheduled' && new Date(m.scheduledAt) >= new Date(Date.now() - 3_600_000))
  const past = (data ?? []).filter((m) => !upcoming.includes(m))
  return (
    <>
      <PageHeader title="Meetings" description="Every meeting records its source campaign and signal. Qualifying a meeting creates an opportunity." actions={<Button variant="accent" size="sm" onClick={() => setOpen(true)}><Plus /> Book meeting</Button>} />
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      {isLoading ? <TableSkeleton /> : !data?.length ? <Empty icon={<CalendarCheck />} title="No meetings yet" description="Book meetings from positive replies in the inbox or from an account." action={<Button variant="accent" onClick={() => setOpen(true)}><Plus /> Book meeting</Button>} /> : (
        <div className="space-y-6">
          <MeetingTable title={`Upcoming · ${upcoming.length}`} rows={upcoming} onQualify={setQualify} />
          <MeetingTable title={`Past · ${past.length}`} rows={past} onQualify={setQualify} />
        </div>
      )}
      <BookDialog open={open} onOpenChange={setOpen} defaultAccountId={accountFlag ?? undefined} />
      {qualify && <QualifyDialog m={qualify} onClose={() => setQualify(null)} />}
    </>
  )
}
function MeetingTable({ title, rows, onQualify }: { title: string; rows: Meeting[]; onQualify: (m: Meeting) => void }) {
  const patch = useAction((v: { id: string; status: string }) => req(`/v1/meetings/${v.id}`, { method: 'PATCH', json: { status: v.status } }), { invalidate: [qk.meetings, qk.home] })
  if (!rows.length) return null
  return (
    <section><h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">{title}</h2>
      <div className="card overflow-hidden"><Table>
        <THead><TR><TH>When</TH><TH>Meeting</TH><TH>Account</TH><TH>Contact</TH><TH>Source</TH><TH>Status</TH><TH>Qualified</TH><TH>Value</TH><TH /></TR></THead>
        <TBody>{rows.map((m) => (
          <TR key={m.id}>
            <TD className="whitespace-nowrap text-xs tnum">{fmt.dateTime(m.scheduledAt)}</TD>
            <TD><div className="font-medium">{m.title}</div>{m.nextStep ? <div className="text-xs text-fg-muted">Next: {m.nextStep}</div> : null}</TD>
            <TD><AccountLink account={m.account} showDomain={false} /></TD>
            <TD className="text-xs">{m.contact ? fmt.name(m.contact) : '—'}</TD>
            <TD className="space-x-1">{m.campaign ? <Badge tone="outline">{m.campaign.name}</Badge> : null}{m.sourceSignalType ? <Badge tone="info">{m.sourceSignalType.replace(/_/g, ' ')}</Badge> : null}</TD>
            <TD><NativeSelect value={m.status} onChange={(e) => patch.mutate({ id: m.id, status: e.target.value })} className="h-7 w-32 text-xs">{['scheduled', 'completed', 'no_show', 'cancelled', 'rescheduled'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</NativeSelect></TD>
            <TD>{m.qualified == null ? <span className="text-xs text-fg-subtle">—</span> : m.qualified ? <Badge tone="success">qualified</Badge> : <Badge tone="danger">not qualified</Badge>}</TD>
            <TD className="tnum text-xs">{m.estimatedValue ? fmt.money(m.estimatedValue) : '—'}</TD>
            <TD>{m.qualified == null ? <Button size="xs" variant="accent" onClick={() => onQualify(m)}>Qualify</Button> : m.opportunity ? <Badge tone="success">opportunity</Badge> : null}</TD>
          </TR>
        ))}</TBody>
      </Table></div>
    </section>
  )
}
function BookDialog({ open, onOpenChange, defaultAccountId }: { open: boolean; onOpenChange: (o: boolean) => void; defaultAccountId?: string }) {
  const [q, setQ] = React.useState('')
  const { data: accts } = useGet<{ items: Account[] }>(qk.accounts({ q, mt: 1 }), `/v1/accounts?limit=20${q ? `&q=${encodeURIComponent(q)}` : ''}`, { enabled: open })
  const [accountId, setAccountId] = React.useState(defaultAccountId ?? '')
  React.useEffect(() => { if (defaultAccountId) setAccountId(defaultAccountId) }, [defaultAccountId])
  const { data: contacts } = useGet<{ items: Contact[] }>(qk.contacts({ accountId }), `/v1/contacts?accountId=${accountId}`, { enabled: open && !!accountId })
  const [f, setF] = React.useState({ title: 'Discovery call', scheduledAt: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16), contactId: '', estimatedValue: '' })
  const create = useAction(() => req('/v1/meetings', { method: 'POST', json: { accountId, contactId: f.contactId || undefined, title: f.title, scheduledAt: new Date(f.scheduledAt).toISOString(), estimatedValue: f.estimatedValue ? Number(f.estimatedValue) : undefined } }), { success: 'Meeting booked', invalidate: [qk.meetings, qk.home, qk.accounts()], onSuccess: () => onOpenChange(false) })
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent title="Book meeting"><div className="space-y-3"><Field label="Find account"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" /></Field><Field label="Account"><NativeSelect value={accountId} onChange={(e) => setAccountId(e.target.value)}><option value="">—</option>{(accts?.items ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</NativeSelect></Field><Field label="Contact"><NativeSelect value={f.contactId} onChange={(e) => setF({ ...f, contactId: e.target.value })}><option value="">—</option>{(contacts?.items ?? []).map((c) => <option key={c.id} value={c.id}>{fmt.name(c)} — {c.title}</option>)}</NativeSelect></Field><Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><div className="grid grid-cols-2 gap-2"><Field label="When"><Input type="datetime-local" value={f.scheduledAt} onChange={(e) => setF({ ...f, scheduledAt: e.target.value })} /></Field><Field label="Estimated value ($)"><Input type="number" value={f.estimatedValue} onChange={(e) => setF({ ...f, estimatedValue: e.target.value })} /></Field></div></div><div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="accent" disabled={!accountId} loading={create.isPending} onClick={() => create.mutate()}>Book</Button></div></DialogContent></Dialog>
}
function QualifyDialog({ m, onClose }: { m: Meeting; onClose: () => void }) {
  const [f, setF] = React.useState({ qualified: true, notes: '', nextStep: '', value: m.estimatedValue?.toString() ?? '', createOpportunity: true, opportunityName: `${m.account.name} — ${m.title}` })
  const q = useAction(() => req(`/v1/meetings/${m.id}/qualify`, { method: 'POST', json: { ...f, value: f.value ? Number(f.value) : undefined } }), { success: f.qualified ? 'Qualified — opportunity created' : 'Marked not qualified', invalidate: [qk.meetings, qk.opportunities, qk.home, qk.accounts()], onSuccess: onClose })
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent title={`Qualify: ${m.title}`} description="Qualification creates the opportunity and moves the account to Opportunity."><div className="space-y-3"><div className="flex gap-2"><Button variant={f.qualified ? 'success' : 'outline'} size="sm" onClick={() => setF({ ...f, qualified: true })}><Check /> Qualified</Button><Button variant={!f.qualified ? 'danger' : 'outline'} size="sm" onClick={() => setF({ ...f, qualified: false })}><X /> Not qualified</Button></div>{f.qualified && <><Field label="Opportunity name"><Input value={f.opportunityName} onChange={(e) => setF({ ...f, opportunityName: e.target.value })} /></Field><Field label="Estimated value ($)"><Input type="number" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field></>}<Field label="Notes"><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field><Field label="Next step"><Input value={f.nextStep} onChange={(e) => setF({ ...f, nextStep: e.target.value })} /></Field></div><div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="accent" loading={q.isPending} onClick={() => q.mutate()}>Save</Button></div></DialogContent></Dialog>
}
