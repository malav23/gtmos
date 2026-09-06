'use client'
import * as React from 'react'
import Link from 'next/link'
import { Radio, Plus, Trash2, Zap, Play } from 'lucide-react'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Table, THead, TBody, TR, TH, TD, Empty, TableSkeleton } from '@/components/ui/table'
import { Switch } from '@/components/ui/misc'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { fmt, cn } from '@/lib/utils'
import type { Rule, Signal } from '@/lib/types'

const CATS = ['', 'company_change', 'leadership', 'hiring', 'technology', 'first_party_intent', 'engagement', 'negative']
const FIELDS = ['fit_score', 'intent_score', 'timing_score', 'engagement_score', 'opportunity_score', 'signal_velocity', 'pricing_page_visits', 'employee_count', 'signal_count', 'has_signal', 'days_since_signal']
const OPS = ['gte', 'gt', 'lte', 'lt', 'eq', 'neq']

export default function SignalsPage() {
  const [cat, setCat] = React.useState('')
  const { data, isLoading, error, refetch } = useGet<Signal[]>(qk.signals({ cat }), `/v1/signals?limit=300${cat ? `&category=${cat}` : ''}`)
  const { data: stats } = useGet<{ type: string; category: string; n: number; last: string }[]>(qk.signalStats, '/v1/signals/stats')
  const del = useAction((id: string) => req(`/v1/signals/${id}`, { method: 'DELETE' }), { success: 'Signal removed', invalidate: [qk.signals(), qk.signalStats, qk.home] })
  return (
    <>
      <PageHeader title="Signals" description="Buying-window evidence across the account universe, and the rules that turn evidence into activation." />
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      <Tabs defaultValue="feed">
        <TabsList><TabsTrigger value="feed"><Radio /> Feed</TabsTrigger><TabsTrigger value="rules"><Zap /> Activation rules</TabsTrigger></TabsList>
        <TabsContent value="feed">
          <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
            <div>
              <div className="mb-2 flex flex-wrap gap-1">{CATS.map((c) => <button key={c} onClick={() => setCat(c)} className={cn('h-7 rounded-md px-2.5 text-xs font-medium', cat === c ? 'bg-fg text-bg' : 'bg-surface-2 text-fg-muted hover:text-fg')}>{c ? c.replace(/_/g, ' ') : 'All'}</button>)}</div>
              <div className="card overflow-hidden">
                {isLoading ? <TableSkeleton /> : !data?.length ? <Empty icon={<Radio />} title="No signals yet" description="Signals arrive from Apollo polling (news, hiring, funding, tech), Manyreach engagement, website intent webhooks, and manual logging." /> : (
                  <Table>
                    <THead><TR><TH>Signal</TH><TH>Account</TH><TH>Type</TH><TH>Impact</TH><TH>Source</TH><TH>Detected</TH><TH /></TR></THead>
                    <TBody>{data.map((s) => (
                      <TR key={s.id}>
                        <TD className="max-w-[320px]"><div className="truncate font-medium">{s.title}</div>{s.description ? <div className="truncate text-xs text-fg-muted">{s.description}</div> : null}</TD>
                        <TD>{s.account ? <Link href={`/accounts/${s.account.id}?tab=signals`} className="hover:underline">{s.account.name}</Link> : '—'}</TD>
                        <TD><Badge tone={s.isNegative ? 'danger' : s.category === 'first_party_intent' ? 'success' : s.category === 'engagement' ? 'accent' : 'info'}>{s.type.replace(/_/g, ' ')}</Badge></TD>
                        <TD><span className={cn('tnum font-semibold', s.scoreImpact < 0 ? 'text-danger' : 'text-success')}>{s.scoreImpact > 0 ? '+' : ''}{s.scoreImpact}</span></TD>
                        <TD className="text-xs text-fg-muted">{s.source}</TD>
                        <TD className="text-xs text-fg-subtle whitespace-nowrap">{fmt.date(s.detectedAt)}</TD>
                        <TD><Button size="icon-sm" variant="ghost" onClick={() => del.mutate(s.id)}><Trash2 /></Button></TD>
                      </TR>
                    ))}</TBody>
                  </Table>
                )}
              </div>
            </div>
            <Card className="self-start">
              <CardHeader title="By type" description="All time" />
              <CardBody className="space-y-1.5">{!stats?.length ? <p className="text-xs text-fg-muted">No data.</p> : stats.map((s) => <div key={s.type} className="flex items-center justify-between text-xs"><span className="truncate">{s.type.replace(/_/g, ' ')}</span><span className="tnum text-fg-muted">{s.n}</span></div>)}</CardBody>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="rules"><Rules /></TabsContent>
      </Tabs>
    </>
  )
}

function Rules() {
  const { data, isLoading } = useGet<Rule[]>(qk.rules, '/v1/rules')
  const inv = [qk.rules, qk.home, qk.accounts()]
  const patch = useAction((v: { id: string; body: Record<string, unknown> }) => req(`/v1/rules/${v.id}`, { method: 'PATCH', json: v.body }), { invalidate: inv })
  const del = useAction((id: string) => req(`/v1/rules/${id}`, { method: 'DELETE' }), { success: 'Rule deleted', invalidate: inv })
  const evaluate = useAction(() => req<{ evaluated: number; activated: number }>('/v1/rules/evaluate', { method: 'POST' }), { success: (d) => `Evaluated ${d.evaluated} accounts · activated ${d.activated}`, invalidate: inv })
  const [open, setOpen] = React.useState(false)
  const [f, setF] = React.useState<{ name: string; tier: 'A' | 'B'; priority: number; conds: { field: string; op: string; value: string; signal_type: string }[] }>({ name: '', tier: 'B', priority: 50, conds: [{ field: 'fit_score', op: 'gte', value: '80', signal_type: '' }] })
  const create = useAction(() => req('/v1/rules', { method: 'POST', json: { name: f.name, tier: f.tier, priority: f.priority, conditions: { all: f.conds.map((c) => ({ field: c.field, op: c.op, value: c.field === 'has_signal' ? true : Number.isNaN(Number(c.value)) ? c.value : Number(c.value), signal_type: c.signal_type || undefined })) } } }), { success: 'Rule created', invalidate: inv, onSuccess: () => setOpen(false) })
  const { data: taxonomy } = useGet<string[]>(['taxonomy'], '/v1/signals/taxonomy', { staleTime: Infinity })
  return (
    <Card>
      <CardHeader title="Activation rules" description="Rules are OR'd; conditions within a rule are AND'd. When one matches, the account activates and the pipeline runs." action={<div className="flex gap-2"><Button size="sm" loading={evaluate.isPending} onClick={() => evaluate.mutate()}><Play /> Evaluate now</Button><Button size="sm" variant="accent" onClick={() => setOpen(true)}><Plus /> New rule</Button></div>} />
      <CardBody>
        {isLoading ? <TableSkeleton rows={3} /> : !data?.length ? <Empty title="No rules" /> : (
          <div className="divide-y divide-border/60">{data.map((r) => (
            <div key={r.id} className="flex items-center gap-4 py-3">
              <Switch checked={r.isActive} onCheckedChange={(v) => patch.mutate({ id: r.id, body: { isActive: v } })} />
              <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="font-medium">{r.name}</span><Badge tone={r.tier === 'A' ? 'accent' : 'outline'}>Tier {r.tier}</Badge><span className="text-[11px] text-fg-subtle">priority {r.priority}</span></div><code className="mt-0.5 block truncate font-mono text-[11.5px] text-fg-muted">IF {r.summary} THEN activate</code></div>
              <Button size="icon-sm" variant="ghost" onClick={() => del.mutate(r.id)}><Trash2 /></Button>
            </div>
          ))}</div>
        )}
      </CardBody>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="New activation rule" wide>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3"><Field label="Name" className="col-span-2"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Pricing intent + fit" /></Field><Field label="Tier on activation"><NativeSelect value={f.tier} onChange={(e) => setF({ ...f, tier: e.target.value as 'A' | 'B' })}><option value="B">B — standard</option><option value="A">A — high-touch</option></NativeSelect></Field></div>
            <div className="space-y-2">{f.conds.map((c, i) => (
              <div key={i} className="grid grid-cols-[1fr_100px_1fr_1fr_auto] items-end gap-2">
                <Field label={i === 0 ? 'Field' : ''}><NativeSelect value={c.field} onChange={(e) => setF({ ...f, conds: f.conds.map((x, j) => (j === i ? { ...x, field: e.target.value } : x)) })}>{FIELDS.map((x) => <option key={x} value={x}>{x.replace(/_/g, ' ')}</option>)}</NativeSelect></Field>
                <Field label={i === 0 ? 'Op' : ''}><NativeSelect value={c.op} onChange={(e) => setF({ ...f, conds: f.conds.map((x, j) => (j === i ? { ...x, op: e.target.value } : x)) })}>{OPS.map((x) => <option key={x} value={x}>{x}</option>)}</NativeSelect></Field>
                <Field label={i === 0 ? 'Value' : ''}><Input value={c.value} disabled={c.field === 'has_signal'} onChange={(e) => setF({ ...f, conds: f.conds.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} /></Field>
                <Field label={i === 0 ? 'Signal type' : ''}><NativeSelect value={c.signal_type} disabled={!['has_signal', 'days_since_signal'].includes(c.field)} onChange={(e) => setF({ ...f, conds: f.conds.map((x, j) => (j === i ? { ...x, signal_type: e.target.value } : x)) })}><option value="">—</option>{(taxonomy ?? []).map((t) => <option key={t} value={t}>{t}</option>)}</NativeSelect></Field>
                <Button size="icon" variant="ghost" onClick={() => setF({ ...f, conds: f.conds.filter((_, j) => j !== i) })} disabled={f.conds.length === 1}><Trash2 /></Button>
              </div>
            ))}</div>
            <Button size="sm" variant="ghost" onClick={() => setF({ ...f, conds: [...f.conds, { field: 'opportunity_score', op: 'gte', value: '75', signal_type: '' }] })}><Plus /> AND condition</Button>
          </div>
          <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="accent" disabled={!f.name.trim()} loading={create.isPending} onClick={() => create.mutate()}>Create rule</Button></div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
