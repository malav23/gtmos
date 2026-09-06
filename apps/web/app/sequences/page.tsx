'use client'
import * as React from 'react'
import { ListOrdered, Plus, Trash2, Save, Mail, Phone, Clock } from 'lucide-react'
import { Linkedin } from '@/components/ui/icons'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { Switch } from '@/components/ui/misc'
import { Empty, Skeleton } from '@/components/ui/table'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { cn } from '@/lib/utils'
import type { Sequence, SequenceStep } from '@/lib/types'

const TYPES: { v: string; label: string; channel: string }[] = [{ v: 'email', label: 'Email', channel: 'email' }, { v: 'linkedin_research', label: 'LinkedIn research', channel: 'linkedin' }, { v: 'linkedin_connect', label: 'LinkedIn connect', channel: 'linkedin' }, { v: 'linkedin_message', label: 'LinkedIn message', channel: 'linkedin' }, { v: 'call', label: 'Call', channel: 'call' }, { v: 'wait', label: 'Wait', channel: 'email' }]
const ICON: Record<string, React.ReactNode> = { email: <Mail />, linkedin: <Linkedin />, call: <Phone /> }

export default function SequencesPage() {
  const { data, isLoading, error, refetch } = useGet<Sequence[]>(qk.sequences, '/v1/sequences')
  const [sel, setSel] = React.useState<string | null>(null)
  const [creating, setCreating] = React.useState(false)
  React.useEffect(() => { if (data?.length && !sel && !creating) setSel(data[0]!.id) }, [data, sel, creating])
  const cur = data?.find((s) => s.id === sel)
  return (
    <>
      <PageHeader title="Sequences" description="Email and LinkedIn as one coordinated sequence. Email steps become Manyreach merge fields; LinkedIn steps become dated tasks for you." actions={<Button variant="accent" size="sm" onClick={() => { setCreating(true); setSel(null) }}><Plus /> New sequence</Button>} />
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <div className="space-y-1.5">{isLoading ? <Skeleton className="h-32" /> : data?.map((s) => <button key={s.id} onClick={() => { setSel(s.id); setCreating(false) }} className={cn('card w-full px-3 py-2.5 text-left hover:border-border-strong', sel === s.id && !creating && 'border-accent/50 ring-2 ring-accent/15')}><div className="text-[13px] font-medium">{s.name}</div><div className="mt-0.5 text-[11px] text-fg-subtle">{s.steps.length} steps · {Math.max(0, ...s.steps.map((x) => x.day_offset))} days</div></button>)}{!isLoading && !data?.length && !creating ? <Empty icon={<ListOrdered />} title="No sequences" /> : null}</div>
        <div>{creating ? <Editor key="new" onDone={(id) => { setCreating(false); setSel(id) }} /> : cur ? <Editor key={cur.id} seq={cur} onDone={() => {}} /> : null}</div>
      </div>
    </>
  )
}

function Editor({ seq, onDone }: { seq?: Sequence; onDone: (id: string) => void }) {
  const [name, setName] = React.useState(seq?.name ?? '')
  const [desc, setDesc] = React.useState(seq?.description ?? '')
  const [stopOnReply, setStopOnReply] = React.useState(seq?.stopOnReply ?? true)
  const [stopOnLi, setStopOnLi] = React.useState(seq?.stopOnLinkedinAccept ?? true)
  const [steps, setSteps] = React.useState<SequenceStep[]>(seq?.steps ?? [{ position: 1, day_offset: 0, type: 'email', channel: 'email', label: 'Email 1 — observation + hypothesis', template: null, stop_on_reply: true }])
  const inv = [qk.sequences, qk.campaigns]
  const save = useAction(() => (seq ? req<Sequence>(`/v1/sequences/${seq.id}`, { method: 'PATCH', json: { name, description: desc, steps: norm(steps), stopOnReply, stopOnLinkedinAccept: stopOnLi } }) : req<Sequence>('/v1/sequences', { method: 'POST', json: { name, description: desc, steps: norm(steps), stopOnReply, stopOnLinkedinAccept: stopOnLi } })), { success: 'Sequence saved', invalidate: inv, onSuccess: (s) => onDone(s.id) })
  const del = useAction(() => req(`/v1/sequences/${seq!.id}`, { method: 'DELETE' }), { success: 'Deleted', invalidate: inv, onSuccess: () => onDone('') })
  const upd = (i: number, p: Partial<SequenceStep>) => setSteps(steps.map((s, j) => (j === i ? { ...s, ...p, channel: p.type ? (TYPES.find((t) => t.v === p.type)?.channel ?? s.channel) : s.channel } : s)))
  const emails = steps.filter((s) => s.type === 'email').length
  return (
    <Card>
      <CardHeader title={seq ? 'Edit sequence' : 'New sequence'} description={`${steps.length} steps · ${emails} emails · ${steps.length - emails} tasks`} action={<div className="flex gap-2">{seq && <Button size="xs" variant="ghost" className="text-danger" onClick={() => del.mutate()}><Trash2 /></Button>}<Button size="sm" variant="accent" loading={save.isPending} disabled={!name.trim()} onClick={() => save.mutate()}><Save /> Save</Button></div>} />
      <CardBody className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field><Field label="Description"><Input value={desc} onChange={(e) => setDesc(e.target.value)} /></Field></div>
        <div className="flex flex-wrap gap-6 text-xs"><label className="flex items-center gap-2">Stop on reply <Switch checked={stopOnReply} onCheckedChange={setStopOnReply} /></label><label className="flex items-center gap-2">On LinkedIn accept, replace scheduled message with a contextual one <Switch checked={stopOnLi} onCheckedChange={setStopOnLi} /></label></div>
        <ol className="relative ml-3 space-y-2 border-l border-border pl-6">
          {steps.map((s, i) => (
            <li key={i} className="relative">
              <span className={cn('absolute -left-[33px] top-2 flex size-6 items-center justify-center rounded-full border border-border bg-surface [&_svg]:size-3', s.channel === 'linkedin' ? 'text-info' : s.channel === 'call' ? 'text-warning' : 'text-accent')}>{s.type === 'wait' ? <Clock /> : ICON[s.channel]}</span>
              <div className="grid grid-cols-[90px_170px_1fr_auto] items-end gap-2 rounded-md border border-border p-2">
                <Field label="Day"><Input type="number" min={0} value={s.day_offset} onChange={(e) => upd(i, { day_offset: Number(e.target.value) })} /></Field>
                <Field label="Type"><NativeSelect value={s.type} onChange={(e) => upd(i, { type: e.target.value })}>{TYPES.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}</NativeSelect></Field>
                <Field label="Label / intent"><Input value={s.label} onChange={(e) => upd(i, { label: e.target.value })} placeholder="Email 2 — proof point" /></Field>
                <Button size="icon" variant="ghost" onClick={() => setSteps(steps.filter((_, j) => j !== i))} disabled={steps.length === 1}><Trash2 /></Button>
              </div>
            </li>
          ))}
        </ol>
        <Button size="sm" variant="ghost" onClick={() => setSteps([...steps, { position: steps.length + 1, day_offset: (steps[steps.length - 1]?.day_offset ?? 0) + 3, type: 'email', channel: 'email', label: `Email ${emails + 1}`, template: null, stop_on_reply: true }])}><Plus /> Add step</Button>
        <p className="text-[11px] text-fg-subtle">Email steps are drafted per contact at enrollment (Messaging → QA) and sent to Manyreach as merge fields <Badge tone="outline">EMAIL1_SUBJECT</Badge> <Badge tone="outline">EMAIL1_BODY</Badge> … Use them in your Manyreach campaign steps. LinkedIn/call steps create tasks due on their day.</p>
      </CardBody>
    </Card>
  )
}
function norm(steps: SequenceStep[]) {
  return [...steps].sort((a, b) => a.day_offset - b.day_offset).map((s, i) => ({ ...s, position: i + 1 }))
}
