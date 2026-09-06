'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Megaphone, Plus, RefreshCw, Link2 } from 'lucide-react'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Empty, Skeleton } from '@/components/ui/table'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { useQueryFlag } from '@/lib/hooks'
import { fmt, cn } from '@/lib/utils'
import type { Campaign, Icp, Sequence } from '@/lib/types'

export const STATUS_TONE: Record<string, 'success' | 'warning' | 'muted' | 'danger' | 'accent'> = { active: 'success', paused: 'warning', draft: 'muted', completed: 'accent', archived: 'danger' }

export default function CampaignsPage() {
  const newFlag = useQueryFlag('new')
  const [open, setOpen] = React.useState(false)
  React.useEffect(() => { if (newFlag) setOpen(true) }, [newFlag])
  const { data, isLoading, error, refetch } = useGet<Campaign[]>(qk.campaigns, '/v1/campaigns')
  const sync = useAction(() => req<{ campaigns: number; mailboxes: number; repliesIngested: number; errors: string[] }>('/v1/campaigns/sync', { method: 'POST' }), { success: (d) => `Synced ${d.campaigns} campaigns, ${d.mailboxes} mailboxes, ${d.repliesIngested} replies${d.errors.length ? ` · ${d.errors.length} errors` : ''}`, invalidate: [qk.campaigns, qk.home, qk.mailboxes, qk.inbox()] })
  return (
    <>
      <PageHeader title="Campaigns" description="A campaign is a commercial hypothesis — segment × persona × trigger × problem × angle × offer × CTA — linked to a Manyreach campaign for sending." actions={<><Button size="sm" loading={sync.isPending} onClick={() => sync.mutate()}><RefreshCw /> Sync Manyreach</Button><Button variant="accent" size="sm" onClick={() => setOpen(true)}><Plus /> New campaign</Button></>} />
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      {isLoading ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-44" />)}</div> : !data?.length ? <Empty icon={<Megaphone />} title="No campaigns yet" description="Create your first commercial hypothesis and link it to a Manyreach campaign. Enrollment drafts personalised copy into Manyreach merge fields." action={<Button variant="accent" onClick={() => setOpen(true)}><Plus /> New campaign</Button>} /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.map((c) => <CampaignCard key={c.id} c={c} />)}</div>
      )}
      <NewCampaignDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

function CampaignCard({ c }: { c: Campaign }) {
  const s = c.stats
  const rate = (n: number) => (s.sent ? fmt.pct(n / s.sent) : '—')
  const ec = c.enrollmentCounts ?? {}
  return (
    <Link href={`/campaigns/${c.id}`} className="card flex flex-col gap-3 p-4 transition-all hover:border-border-strong hover:shadow-pop/30">
      <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate text-[13.5px] font-semibold">{c.name}</div><div className="mt-0.5 truncate text-xs text-fg-muted">{c.hypothesis.persona} · {c.hypothesis.segment}</div></div><Badge tone={STATUS_TONE[c.status] ?? 'muted'}>{c.status}</Badge></div>
      <div className="text-xs text-fg-muted"><span className="text-fg-subtle">Trigger</span> {c.hypothesis.trigger} <span className="mx-1 text-fg-subtle">·</span> <span className="text-fg-subtle">Angle</span> {c.hypothesis.angle}</div>
      <div className="grid grid-cols-4 gap-2 text-center">
        {[['Enrolled', (ec.active ?? 0) + (ec.completed ?? 0) + (ec.stopped ?? 0) + (ec.paused ?? 0), ''], ['Sent', s.sent, ''], ['Replies', s.replied, rate(s.replied)], ['Positive', s.positive, rate(s.positive)]].map(([l, v, r]) => <div key={l as string} className="rounded-md bg-surface-2 py-1.5"><div className="text-sm font-semibold tnum">{v as number}</div><div className="text-[10px] uppercase tracking-wide text-fg-subtle">{l}</div>{r ? <div className="text-[10px] text-fg-muted tnum">{r}</div> : null}</div>)}
      </div>
      <div className="flex items-center justify-between text-[11px] text-fg-subtle"><span className="inline-flex items-center gap-1"><Link2 className="size-3" />{c.manyreachCampaignId ? `Manyreach #${c.manyreachCampaignId}` : <span className="text-warning">Not linked to Manyreach</span>}</span><span>{ec.qa ? <Badge tone="warning">{ec.qa} awaiting approval</Badge> : null}</span></div>
    </Link>
  )
}

export function NewCampaignDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter()
  const { data: mr } = useGet<{ configured: boolean; campaigns: { id: number; name: string; status: string; prospects: number; subject: string | null }[] }>(qk.manyreachCampaigns, '/v1/campaigns/manyreach', { enabled: open })
  const { data: icps } = useGet<Icp[]>(qk.icps, '/v1/icps', { enabled: open })
  const { data: seqs } = useGet<Sequence[]>(qk.sequences, '/v1/sequences', { enabled: open })
  const [f, setF] = React.useState({ name: '', segment: '', persona: 'VP Revenue Operations', trigger: 'New CRO or sales hiring', problem: 'Scaling outbound without proportional SDR headcount', angle: 'Pipeline per SDR', offer: 'Agentic GTMOS', cta: '15-minute workflow comparison', manyreachCampaignId: '', icpId: '', sequenceId: '', tier: 'B', status: 'active' })
  React.useEffect(() => { if (icps?.length && !f.icpId) setF((x) => ({ ...x, icpId: icps.find((i) => i.isActive)?.id ?? icps[0]!.id, segment: x.segment || icps.find((i) => i.isActive)?.name || '' })) }, [icps, f.icpId])
  React.useEffect(() => { if (seqs?.length && !f.sequenceId) setF((x) => ({ ...x, sequenceId: seqs[0]!.id })) }, [seqs, f.sequenceId])
  const create = useAction(() => req<Campaign>('/v1/campaigns', { method: 'POST', json: { name: f.name, status: f.status, tier: f.tier, icpId: f.icpId || null, sequenceId: f.sequenceId || null, manyreachCampaignId: f.manyreachCampaignId ? Number(f.manyreachCampaignId) : null, hypothesis: { segment: f.segment, persona: f.persona, trigger: f.trigger, problem: f.problem, angle: f.angle, offer: f.offer, cta: f.cta } } }), { success: 'Campaign created', invalidate: [qk.campaigns], onSuccess: (c) => { onOpenChange(false); router.push(`/campaigns/${c.id}`) } })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="New campaign" description="Define the commercial hypothesis. Copy is generated per contact by the Messaging Agent and QA'd before Manyreach." wide>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" className="sm:col-span-2"><Input value={f.name} onChange={set('name')} placeholder="RevOps · Pipeline productivity · New CRO" autoFocus /></Field>
          <Field label="Segment"><Input value={f.segment} onChange={set('segment')} placeholder="Series A–C B2B SaaS, 100–500" /></Field>
          <Field label="Persona"><Input value={f.persona} onChange={set('persona')} /></Field>
          <Field label="Trigger"><Input value={f.trigger} onChange={set('trigger')} /></Field>
          <Field label="Angle"><Input value={f.angle} onChange={set('angle')} /></Field>
          <Field label="Problem" className="sm:col-span-2"><Textarea value={f.problem} onChange={set('problem')} className="min-h-[56px]" /></Field>
          <Field label="Offer"><Input value={f.offer} onChange={set('offer')} /></Field>
          <Field label="CTA"><Input value={f.cta} onChange={set('cta')} /></Field>
          <Field label="Manyreach campaign" hint={mr && !mr.configured ? 'Manyreach key not configured' : 'Your drafted subject/body flow in as {{ICEBREAKER}} / {{Remarks}} and EMAILn_SUBJECT / EMAILn_BODY merge fields.'} className="sm:col-span-2">
            <NativeSelect value={f.manyreachCampaignId} onChange={set('manyreachCampaignId')}><option value="">— Not linked (drafts only) —</option>{(mr?.campaigns ?? []).map((m) => <option key={m.id} value={m.id}>{m.name} · {m.status} · {m.prospects} prospects{m.subject ? ` · subject ${m.subject}` : ''}</option>)}</NativeSelect>
          </Field>
          <Field label="ICP"><NativeSelect value={f.icpId} onChange={set('icpId')}><option value="">—</option>{(icps ?? []).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</NativeSelect></Field>
          <Field label="Sequence"><NativeSelect value={f.sequenceId} onChange={set('sequenceId')}><option value="">—</option>{(seqs ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></Field>
          <Field label="Default tier"><NativeSelect value={f.tier} onChange={set('tier')}><option value="B">B — standard automation</option><option value="A">A — human review before send</option></NativeSelect></Field>
          <Field label="Status"><NativeSelect value={f.status} onChange={set('status')}><option value="active">active</option><option value="draft">draft</option></NativeSelect></Field>
        </div>
        <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="accent" disabled={!f.name.trim()} loading={create.isPending} onClick={() => create.mutate()}>Create campaign</Button></div>
      </DialogContent>
    </Dialog>
  )
}
export const _cn = cn
