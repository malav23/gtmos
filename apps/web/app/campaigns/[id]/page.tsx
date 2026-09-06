'use client'
import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Check, Trash2 } from 'lucide-react'
import { ErrorState } from '@/components/shell/page'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Table, THead, TBody, TR, TH, TD, Empty, Skeleton } from '@/components/ui/table'
import { AccountLink } from '@/components/accounts/bits'
import { MessageCard } from '@/app/accounts/[id]/page'
import { STATUS_TONE } from '../page'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { fmt } from '@/lib/utils'
import type { Campaign, Sequence } from '@/lib/types'

export default function CampaignPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: c, isLoading, error, refetch } = useGet<Campaign>(qk.campaign(id), `/v1/campaigns/${id}`)
  const { data: mr } = useGet<{ configured: boolean; campaigns: { id: number; name: string; status: string }[] }>(qk.manyreachCampaigns, '/v1/campaigns/manyreach')
  const { data: seqs } = useGet<Sequence[]>(qk.sequences, '/v1/sequences')
  const inv = [qk.campaign(id), qk.campaigns, qk.enrollments(), qk.tasks(), qk.home]
  const patch = useAction((b: Record<string, unknown>) => req(`/v1/campaigns/${id}`, { method: 'PATCH', json: b }), { success: 'Saved', invalidate: inv })
  const del = useAction(() => req(`/v1/campaigns/${id}`, { method: 'DELETE' }), { success: 'Deleted', invalidate: [qk.campaigns], onSuccess: () => router.push('/campaigns') })
  const approve = useAction((eid: string) => req(`/v1/enrollments/${eid}/approve`, { method: 'POST' }), { success: 'Approved and pushed', invalidate: inv })
  const reject = useAction((eid: string) => req(`/v1/enrollments/${eid}/reject`, { method: 'POST', json: { reason: 'rejected by operator' } }), { success: 'Rejected', invalidate: inv })
  const stop = useAction((eid: string) => req(`/v1/enrollments/${eid}/stop`, { method: 'POST', json: { reason: 'stopped by operator' } }), { success: 'Stopped', invalidate: inv })
  const [h, setH] = React.useState<Campaign['hypothesis'] | null>(null)
  React.useEffect(() => { if (c) setH(c.hypothesis) }, [c])
  const [openEnrollment, setOpenEnrollment] = React.useState<string | null>(null)
  if (error) return <ErrorState error={error as Error} retry={refetch} />
  if (isLoading || !c || !h) return <Skeleton className="h-64" />
  const s = c.stats
  const rate = (n: number) => (s.sent ? fmt.pct(n / s.sent) : '—')
  return (
    <>
      <div className="mb-4 flex items-center gap-2 text-xs text-fg-muted"><Link href="/campaigns" className="inline-flex items-center gap-1 hover:text-fg"><ArrowLeft className="size-3.5" /> Campaigns</Link></div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="flex items-center gap-2"><h1 className="text-xl font-semibold tracking-tight">{c.name}</h1><Badge tone={STATUS_TONE[c.status] ?? 'muted'}>{c.status}</Badge><Badge tone="outline">Tier {c.tier}</Badge></div><p className="mt-1 text-xs text-fg-muted">{c.hypothesis.persona} · {c.hypothesis.segment} · {c.sequence?.name ?? 'no sequence'}{s.syncedAt ? ` · synced ${fmt.ago(s.syncedAt)}` : ''}</p></div>
        <div className="flex items-center gap-2">
          <NativeSelect value={c.status} onChange={(e) => patch.mutate({ status: e.target.value })} className="w-32">{['draft', 'active', 'paused', 'completed', 'archived'].map((x) => <option key={x} value={x}>{x}</option>)}</NativeSelect>
          <Button size="icon" variant="ghost" className="text-danger" onClick={() => del.mutate()}><Trash2 /></Button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        {[['Enrolled', s.enrolled, ''], ['Sent', s.sent, ''], ['Opened', s.opened, rate(s.opened)], ['Clicked', s.clicked, rate(s.clicked)], ['Replied', s.replied, rate(s.replied)], ['Positive', s.positive, rate(s.positive)], ['Meetings', s.meetings, ''], ['Bounced', s.bounced, rate(s.bounced)]].map(([l, v, r]) => <div key={l as string} className="card px-3 py-2.5"><div className="text-[10.5px] uppercase tracking-wide text-fg-subtle">{l}</div><div className="text-lg font-semibold tnum">{v as number}</div>{r ? <div className="text-[11px] text-fg-muted tnum">{r}</div> : null}</div>)}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Commercial hypothesis" action={<Button size="xs" variant="ghost" onClick={() => patch.mutate({ hypothesis: h })}><Check /> Save</Button>} />
          <CardBody className="space-y-2">
            {(['segment', 'persona', 'trigger', 'angle', 'offer', 'cta'] as const).map((k) => <Field key={k} label={k}><Input value={h[k]} onChange={(e) => setH({ ...h, [k]: e.target.value })} /></Field>)}
            <Field label="problem"><Textarea value={h.problem} onChange={(e) => setH({ ...h, problem: e.target.value })} className="min-h-[56px]" /></Field>
            <Field label="Manyreach campaign"><NativeSelect value={c.manyreachCampaignId ?? ''} onChange={(e) => patch.mutate({ manyreachCampaignId: e.target.value ? Number(e.target.value) : null })}><option value="">— not linked —</option>{(mr?.campaigns ?? []).map((m) => <option key={m.id} value={m.id}>{m.name} · {m.status}</option>)}</NativeSelect></Field>
            <Field label="Sequence"><NativeSelect value={c.sequenceId ?? ''} onChange={(e) => patch.mutate({ sequenceId: e.target.value || null })}><option value="">—</option>{(seqs ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</NativeSelect></Field>
          </CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Enrollments" description="Each row is a contact moving through this hypothesis. Expand to review drafts and QA verdicts." />
          <CardBody>
            {!c.enrollments?.length ? <Empty title="No enrollments yet" description="Enroll contacts from an account workspace, or turn on auto-enroll in Settings → Policies." /> : (
              <Table>
                <THead><TR><TH>Account</TH><TH>Contact</TH><TH>Status</TH><TH>Tier</TH><TH>Step</TH><TH>Enrolled</TH><TH /></TR></THead>
                <TBody>{c.enrollments.map((e) => (
                  <React.Fragment key={e.id}>
                    <TR className="cursor-pointer" onClick={() => setOpenEnrollment(openEnrollment === e.id ? null : e.id)}>
                      <TD>{e.account ? <AccountLink account={e.account} showDomain={false} /> : '—'}</TD>
                      <TD><div className="text-[13px]">{fmt.name(e.contact)}</div><div className="text-[11px] text-fg-muted">{e.contact.title}</div></TD>
                      <TD><Badge tone={e.status === 'active' ? 'success' : e.status === 'qa' ? 'warning' : ['rejected', 'stopped'].includes(e.status) ? 'danger' : 'muted'}>{e.status}</Badge></TD>
                      <TD><Badge tone="outline">{e.tier}</Badge></TD><TD className="tnum text-xs">{e.currentStep}</TD><TD className="text-xs text-fg-subtle">{fmt.ago(e.enrolledAt ?? e.createdAt)}</TD>
                      <TD onClick={(ev) => ev.stopPropagation()}><div className="flex justify-end gap-1">{e.status === 'qa' && <><Button size="xs" variant="success" onClick={() => approve.mutate(e.id)}>Approve</Button><Button size="xs" variant="ghost" onClick={() => reject.mutate(e.id)}>Reject</Button></>}{['active', 'paused'].includes(e.status) && <Button size="xs" variant="ghost" className="text-danger" onClick={() => stop.mutate(e.id)}>Stop</Button>}</div></TD>
                    </TR>
                    {openEnrollment === e.id && <TR><TD colSpan={7} className="bg-surface-2/30"><div className="space-y-2 py-1">{e.stopReason ? <p className="text-xs text-fg-muted">{e.stopReason}</p> : null}{e.messages.sort((a, b) => a.stepPosition - b.stepPosition).map((m) => <MessageCard key={m.id} m={m} editable={e.status === 'qa'} accountId={e.accountId} />)}</div></TD></TR>}
                  </React.Fragment>
                ))}</TBody>
              </Table>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  )
}
