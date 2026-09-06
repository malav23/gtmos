'use client'
import * as React from 'react'
import { Crosshair, Plus, Sparkles, Copy, Download, Calculator, Trash2, Save } from 'lucide-react'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/misc'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, Textarea, NativeSelect } from '@/components/ui/input'
import { Empty, Skeleton } from '@/components/ui/table'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { useQueryFlag } from '@/lib/hooks'
import { fmt, cn } from '@/lib/utils'
import type { Icp, IcpDefinition } from '@/lib/types'

const EMPTY: IcpDefinition = { company: { industries: [], keywords: [], employees: {}, revenue: {}, geography: [], technologies: { include: [], exclude: [] }, funding_stages: [], sales_team_size: {}, business_models: [], exclude_domains: [] }, personas: [], offer: { proof_points: [], competitors: [] } }

export default function IcpsPage() {
  const newFlag = useQueryFlag('new')
  const { data, isLoading, error, refetch } = useGet<Icp[]>(qk.icps, '/v1/icps')
  const [selected, setSelected] = React.useState<string | null>(null)
  const [creating, setCreating] = React.useState(false)
  React.useEffect(() => { if (newFlag) setCreating(true) }, [newFlag])
  React.useEffect(() => { if (data?.length && !selected && !creating) setSelected(data.find((i) => i.isActive)?.id ?? data[0]!.id) }, [data, selected, creating])
  const current = data?.find((i) => i.id === selected) ?? null
  return (
    <>
      <PageHeader title="ICP Builder" description="Describe who could buy in plain English. The ICP Agent turns it into structured filters; Apollo turns filters into a target universe." actions={<Button variant="accent" size="sm" onClick={() => { setCreating(true); setSelected(null) }}><Plus /> New ICP</Button>} />
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="space-y-1.5">
          {isLoading ? <Skeleton className="h-40" /> : data?.map((i) => (
            <button key={i.id} onClick={() => { setSelected(i.id); setCreating(false) }} className={cn('card w-full px-3 py-2.5 text-left transition-all hover:border-border-strong', selected === i.id && !creating && 'border-accent/50 ring-2 ring-accent/15')}>
              <div className="flex items-center gap-2"><span className="truncate text-[13px] font-medium">{i.name}</span>{i.isActive ? <Badge tone="success">active</Badge> : null}</div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-fg-subtle"><span>v{i.version}</span><span>·</span><span>{i.accountCount ?? 0} accounts</span>{i.estimatedTam != null ? <><span>·</span><span>TAM {fmt.num(i.estimatedTam)}</span></> : null}</div>
            </button>
          ))}
          {!isLoading && !data?.length && !creating ? <Empty icon={<Crosshair />} title="No ICPs" action={<Button onClick={() => setCreating(true)}>Create one</Button>} /> : null}
        </div>
        <div>{creating ? <IcpEditor key="new" onSaved={(id) => { setCreating(false); setSelected(id) }} onCancel={() => setCreating(false)} /> : current ? <IcpEditor key={current.id} icp={current} onSaved={() => {}} onCancel={() => {}} /> : null}</div>
      </div>
    </>
  )
}

function ListField({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [v, setV] = React.useState('')
  return (
    <Field label={label}>
      <div className="flex flex-wrap gap-1 rounded-md border border-border bg-surface p-1.5 min-h-8">
        {values.map((x, i) => <span key={i} className="inline-flex items-center gap-1 rounded bg-surface-2 px-1.5 py-0.5 text-xs">{x}<button onClick={() => onChange(values.filter((_, j) => j !== i))} className="text-fg-subtle hover:text-danger">×</button></span>)}
        <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ',') && v.trim()) { e.preventDefault(); onChange([...values, v.trim()]); setV('') } if (e.key === 'Backspace' && !v && values.length) onChange(values.slice(0, -1)) }} placeholder={values.length ? '' : placeholder ?? 'Type and press Enter'} className="min-w-[120px] flex-1 bg-transparent px-1 text-xs outline-none placeholder:text-fg-subtle" />
      </div>
    </Field>
  )
}

function IcpEditor({ icp, onSaved, onCancel }: { icp?: Icp; onSaved: (id: string) => void; onCancel: () => void }) {
  const [name, setName] = React.useState(icp?.name ?? '')
  const [text, setText] = React.useState(icp?.description ?? '')
  const [def, setDef] = React.useState<IcpDefinition>(icp?.definition ?? EMPTY)
  const [assumptions, setAssumptions] = React.useState<string[]>([])
  const [sourceOpen, setSourceOpen] = React.useState(false)
  const [pages, setPages] = React.useState(1)
  const [perPage, setPerPage] = React.useState(25)
  const inv = [qk.icps, qk.accounts(), qk.home]
  const parse = useAction(() => req<{ name: string; definition: IcpDefinition; summary: string; assumptions: string[] }>('/v1/icps/parse', { method: 'POST', json: { text, existing: icp ? def : undefined } }), {
    success: 'ICP drafted by the ICP Agent — review and save', onSuccess: (d) => { setDef(d.definition); if (!name) setName(d.name); setAssumptions(d.assumptions) },
  })
  const save = useAction(() => (icp ? req<Icp>(`/v1/icps/${icp.id}`, { method: 'PATCH', json: { name, description: text, definition: def } }) : req<Icp>('/v1/icps', { method: 'POST', json: { name, description: text, definition: def } })), { success: icp ? 'ICP saved (new version)' : 'ICP created', invalidate: inv, onSuccess: (d) => onSaved(d.id) })
  const toggle = useAction((v: boolean) => req(`/v1/icps/${icp!.id}`, { method: 'PATCH', json: { isActive: v } }), { invalidate: inv })
  const clone = useAction(() => req<Icp>(`/v1/icps/${icp!.id}/clone`, { method: 'POST' }), { success: 'Cloned', invalidate: inv, onSuccess: (d) => onSaved(d.id) })
  const del = useAction(() => req(`/v1/icps/${icp!.id}`, { method: 'DELETE' }), { success: 'Deleted', invalidate: inv, onSuccess: onCancel })
  const preview = useAction(() => req<{ total: number }>(`/v1/icps/${icp!.id}/preview`, { method: 'POST' }), { success: (d) => `Apollo estimates ${fmt.num(d.total)} matching companies`, invalidate: inv })
  const source = useAction(() => req<{ created: number; updated: number; total: number }>(`/v1/icps/${icp!.id}/source`, { method: 'POST', json: { pages, perPage } }), { success: (d) => `Sourced ${d.created} new accounts (${d.updated} updated) of ~${fmt.num(d.total)}`, invalidate: inv, onSuccess: () => setSourceOpen(false) })
  const rescore = useAction(() => req<{ rescored: number }>(`/v1/icps/${icp!.id}/rescore`, { method: 'POST' }), { success: (d) => `Rescored ${d.rescored} accounts`, invalidate: inv })
  const c = def.company
  const setC = (patch: Partial<IcpDefinition['company']>) => setDef({ ...def, company: { ...c, ...patch } })
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title={icp ? `Edit ICP · v${icp.version}` : 'New ICP'} description="Start from a sentence. The agent fills the structured fields; you can edit everything." action={icp ? <div className="flex items-center gap-3"><span className="flex items-center gap-2 text-xs text-fg-muted">Active <Switch checked={icp.isActive} onCheckedChange={(v) => toggle.mutate(v)} /></span><Button size="xs" variant="ghost" onClick={() => clone.mutate()}><Copy /> Clone</Button><Button size="xs" variant="ghost" className="text-danger" onClick={() => del.mutate()}><Trash2 /></Button></div> : null} />
        <CardBody className="space-y-3">
          <Field label="Strategy in plain English">
            <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Target US-based B2B SaaS companies with 100–500 employees, 20+ sellers, Salesforce installed, and target CRO, VP Sales and VP RevOps." className="min-h-[72px]" />
          </Field>
          <div className="flex items-center gap-2"><Button variant="accent" size="sm" loading={parse.isPending} disabled={text.trim().length < 3} onClick={() => parse.mutate()}><Sparkles /> {icp ? 'Refine with ICP Agent' : 'Draft with ICP Agent'}</Button><span className="text-[11px] text-fg-subtle">Uses Claude · ~1s</span></div>
          {assumptions.length > 0 && <div className="rounded-md bg-accent-soft/50 p-2.5 text-xs"><div className="mb-1 font-medium text-accent">Agent assumptions</div><ul className="list-disc pl-4 text-fg-muted">{assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul></div>}
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Company filters" description="Mapped to Apollo organization search." />
        <CardBody className="grid gap-3 sm:grid-cols-2">
          <Field label="ICP name" className="sm:col-span-2"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="US B2B SaaS 100–500" /></Field>
          <ListField label="Industries / keyword tags" values={c.industries} onChange={(v) => setC({ industries: v })} placeholder="B2B SaaS, Software" />
          <ListField label="Geography" values={c.geography} onChange={(v) => setC({ geography: v })} placeholder="United States" />
          <div className="grid grid-cols-2 gap-2"><Field label="Employees min"><Input type="number" value={c.employees.min ?? ''} onChange={(e) => setC({ employees: { ...c.employees, min: e.target.value ? Number(e.target.value) : undefined } })} /></Field><Field label="Employees max"><Input type="number" value={c.employees.max ?? ''} onChange={(e) => setC({ employees: { ...c.employees, max: e.target.value ? Number(e.target.value) : undefined } })} /></Field></div>
          <div className="grid grid-cols-2 gap-2"><Field label="Sales team min"><Input type="number" value={c.sales_team_size.min ?? ''} onChange={(e) => setC({ sales_team_size: { ...c.sales_team_size, min: e.target.value ? Number(e.target.value) : undefined } })} /></Field><Field label="Sales team max"><Input type="number" value={c.sales_team_size.max ?? ''} onChange={(e) => setC({ sales_team_size: { ...c.sales_team_size, max: e.target.value ? Number(e.target.value) : undefined } })} /></Field></div>
          <ListField label="Technologies (must use any)" values={c.technologies.include} onChange={(v) => setC({ technologies: { ...c.technologies, include: v } })} placeholder="Salesforce" />
          <ListField label="Technologies (exclude)" values={c.technologies.exclude} onChange={(v) => setC({ technologies: { ...c.technologies, exclude: v } })} />
          <ListField label="Funding stages" values={c.funding_stages} onChange={(v) => setC({ funding_stages: v })} placeholder="Series A, Series B" />
          <ListField label="Exclude domains" values={c.exclude_domains} onChange={(v) => setC({ exclude_domains: v })} placeholder="competitor.com" />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Personas" description="Buying committee to discover and prioritise (10 = contact first)." action={<Button size="xs" variant="ghost" onClick={() => setDef({ ...def, personas: [...def.personas, { title: '', titles: [], seniorities: [], priority: 5 }] })}><Plus /> Add persona</Button>} />
        <CardBody className="space-y-2">
          {def.personas.length === 0 ? <p className="text-xs text-fg-muted">No personas yet.</p> : def.personas.map((p, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_140px_80px_auto] items-end gap-2 rounded-md border border-border p-2">
              <Field label="Title"><Input value={p.title} onChange={(e) => setDef({ ...def, personas: def.personas.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} placeholder="VP Revenue Operations" /></Field>
              <ListField label="Alternative titles" values={p.titles} onChange={(v) => setDef({ ...def, personas: def.personas.map((x, j) => (j === i ? { ...x, titles: v } : x)) })} />
              <Field label="Committee role"><NativeSelect value={p.committee_role ?? ''} onChange={(e) => setDef({ ...def, personas: def.personas.map((x, j) => (j === i ? { ...x, committee_role: e.target.value || undefined } : x)) })}><option value="">—</option>{['economic_buyer', 'champion', 'operational_owner', 'user', 'influencer', 'technical_buyer', 'blocker'].map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}</NativeSelect></Field>
              <Field label="Priority"><Input type="number" min={1} max={10} value={p.priority} onChange={(e) => setDef({ ...def, personas: def.personas.map((x, j) => (j === i ? { ...x, priority: Number(e.target.value) } : x)) })} /></Field>
              <Button size="icon" variant="ghost" onClick={() => setDef({ ...def, personas: def.personas.filter((_, j) => j !== i) })}><Trash2 /></Button>
            </div>
          ))}
        </CardBody>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">{icp && <><Button size="sm" loading={preview.isPending} onClick={() => preview.mutate()}><Calculator /> Preview TAM{icp.estimatedTam != null ? ` (${fmt.num(icp.estimatedTam)})` : ''}</Button><Button size="sm" variant="accent" onClick={() => setSourceOpen(true)}><Download /> Source accounts</Button><Button size="sm" variant="ghost" loading={rescore.isPending} onClick={() => rescore.mutate()}>Rescore accounts</Button></>}</div>
        <div className="flex gap-2">{!icp && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}<Button variant="default" loading={save.isPending} disabled={!name.trim()} onClick={() => save.mutate()}><Save /> {icp ? 'Save as new version' : 'Create ICP'}</Button></div>
      </div>
      {icp && <Dialog open={sourceOpen} onOpenChange={setSourceOpen}><DialogContent title="Source accounts from Apollo" description="1 credit per page. Top-fit accounts are queued for enrichment within your daily budget."><div className="grid grid-cols-2 gap-3"><Field label="Pages"><Input type="number" min={1} max={10} value={pages} onChange={(e) => setPages(Number(e.target.value))} /></Field><Field label="Companies per page"><Input type="number" min={1} max={100} value={perPage} onChange={(e) => setPerPage(Number(e.target.value))} /></Field></div><p className="mt-2 text-xs text-fg-muted">≈ {pages * perPage} companies · {pages} Apollo credit{pages > 1 ? 's' : ''} for search.</p><div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setSourceOpen(false)}>Cancel</Button><Button variant="accent" loading={source.isPending} onClick={() => source.mutate()}>Source now</Button></div></DialogContent></Dialog>}
    </div>
  )
}
