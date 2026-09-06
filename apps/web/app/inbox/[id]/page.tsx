'use client'
import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Check, Copy, Sparkles, CalendarPlus, Ban, ListPlus, ExternalLink } from 'lucide-react'
import { ErrorState } from '@/components/shell/page'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge, StateBadge } from '@/components/ui/badge'
import { Textarea, Field, Input, NativeSelect } from '@/components/ui/input'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/table'
import { ScoreStrip } from '@/components/accounts/bits'
import { CLASS_TONE } from '../page'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { useCopy } from '@/lib/hooks'
import { fmt, STATE_TONE, cn } from '@/lib/utils'
import type { ReplyDetail } from '@/lib/types'

const CLASSES = ['positive', 'interested', 'meeting_request', 'question', 'referral', 'not_now', 'send_info', 'wrong_person', 'already_solved', 'not_interested', 'unsubscribe', 'ooo', 'bounce', 'auto_reply']

export default function ReplyPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: r, isLoading, error, refetch } = useGet<ReplyDetail>(qk.reply(id), `/v1/inbox/${id}`)
  const inv = [qk.reply(id), qk.inbox(), qk.home, qk.tasks(), qk.meetings]
  const classify = useAction(() => req(`/v1/inbox/${id}/classify`, { method: 'POST' }), { success: 'Re-classified', invalidate: inv })
  const patch = useAction((b: Record<string, unknown>) => req(`/v1/inbox/${id}`, { method: 'PATCH', json: b }), { invalidate: inv })
  const suppress = useAction(() => req(`/v1/contacts/${r!.contactId}/suppress`, { method: 'POST', json: { reason: 'from inbox' } }), { success: 'Contact suppressed', invalidate: inv })
  const [draft, setDraft] = React.useState('')
  const { copied, copy } = useCopy()
  React.useEffect(() => { if (r?.classificationResult?.suggested_reply) setDraft(r.classificationResult.suggested_reply) }, [r])
  const [meet, setMeet] = React.useState(false)
  const [task, setTask] = React.useState(false)
  if (error) return <ErrorState error={error as Error} retry={refetch} />
  if (isLoading || !r) return <Skeleton className="h-64" />
  const cr = r.classificationResult
  const thread = [...r.thread.map((m) => ({ kind: 'out' as const, at: m.sentAt ?? m.createdAt, subject: m.subject, body: m.body, meta: `${m.channel} · step ${m.stepPosition} · ${m.status}` })), ...r.otherReplies.map((x) => ({ kind: 'in' as const, at: x.receivedAt, subject: x.subject, body: x.body, meta: `${x.channel}${x.classification ? ` · ${x.classification}` : ''}`, id: x.id }))].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
  return (
    <>
      <div className="mb-4 flex items-center gap-2 text-xs text-fg-muted"><button onClick={() => router.back()} className="inline-flex items-center gap-1 hover:text-fg"><ArrowLeft className="size-3.5" /> Inbox</button></div>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card>
            <CardHeader title={<span className="flex items-center gap-2">{r.contact ? fmt.name(r.contact) : r.fromEmail}{r.classification ? <Badge tone={CLASS_TONE[r.classification] ?? 'muted'}>{r.classification.replace(/_/g, ' ')}</Badge> : null}{cr ? <span className="text-[11px] font-normal text-fg-subtle">confidence {fmt.pct(cr.confidence, 0)}</span> : null}</span>} description={`${r.contact?.title ?? ''}${r.account ? ` · ${r.account.name}` : ''}${r.campaign ? ` · ${r.campaign.name}` : ''}`} action={<div className="flex gap-1"><Button size="xs" variant="ghost" loading={classify.isPending} onClick={() => classify.mutate()}><Sparkles /> Re-classify</Button>{r.status !== 'handled' ? <Button size="xs" variant="success" onClick={() => patch.mutate({ status: 'handled' })}><Check /> Mark handled</Button> : <Badge tone="success">handled</Badge>}</div>} />
            <CardBody className="space-y-3">
              {thread.map((m, i) => (
                <div key={i} className={cn('rounded-lg border p-3', m.kind === 'in' ? 'border-accent/30 bg-accent-soft/20' : 'border-border bg-surface-2/40')}>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-fg-subtle"><span>{m.kind === 'in' ? 'Them' : 'You'} · {m.meta}</span><span>{fmt.dateTime(m.at)}</span></div>
                  {m.subject ? <div className="text-[13px] font-medium">{m.subject}</div> : null}
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{m.body}</p>
                </div>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Suggested reply" description={cr ? `Summary: ${cr.summary}` : 'Classify to get a draft'} action={<Button size="xs" variant="ghost" onClick={() => copy(draft)}>{copied ? <Check /> : <Copy />} Copy</Button>} />
            <CardBody className="space-y-2">
              <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="min-h-[110px]" placeholder="No suggested reply for this classification." />
              <p className="text-[11px] text-fg-subtle">Manyreach's API does not send replies — copy this into Manyreach's inbox or your mail client. Positive replies stop the sequence automatically.</p>
            </CardBody>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Next action" />
            <CardBody className="space-y-2">
              {cr ? <div className="rounded-md bg-surface-2 p-2.5 text-xs"><div className="font-medium">{fmt.title(cr.next_action)}</div>{cr.referral?.name ? <div className="mt-1 text-fg-muted">Referral: {cr.referral.name}{cr.referral.title ? `, ${cr.referral.title}` : ''}{cr.referral.email ? ` · ${cr.referral.email}` : ''}</div> : null}</div> : null}
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" variant="accent" onClick={() => setMeet(true)} disabled={!r.accountId}><CalendarPlus /> Book meeting</Button>
                <Button size="sm" onClick={() => setTask(true)}><ListPlus /> Create task</Button>
                <Button size="sm" variant="ghost" onClick={() => patch.mutate({ status: 'snoozed' })}>Snooze</Button>
                <Button size="sm" variant="ghost" className="text-danger" disabled={!r.contactId} onClick={() => suppress.mutate()}><Ban /> Suppress</Button>
              </div>
              <Field label="Override classification"><NativeSelect value={r.classification ?? ''} onChange={(e) => patch.mutate({ classification: e.target.value })}><option value="">—</option>{CLASSES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}</NativeSelect></Field>
            </CardBody>
          </Card>
          {r.account && (
            <Card>
              <CardHeader title="Account" action={<Button size="xs" variant="ghost" asChild><Link href={`/accounts/${r.account.id}`}>Open <ExternalLink /></Link></Button>} />
              <CardBody className="space-y-2">
                <div className="flex items-center gap-2"><span className="font-medium">{r.account.name}</span><StateBadge state={r.account.state} tones={STATE_TONE} /></div>
                <ScoreStrip score={r.account.score} compact />
                {r.account.whyNow ? <p className="text-xs text-fg-muted"><span className="text-fg-subtle">Why now:</span> {r.account.whyNow}</p> : null}
                {r.account.salesHypothesis?.best_angle ? <p className="text-xs text-fg-muted"><span className="text-fg-subtle">Angle:</span> {r.account.salesHypothesis.best_angle}</p> : null}
              </CardBody>
            </Card>
          )}
          {r.contact && (
            <Card>
              <CardHeader title="Contact" />
              <CardBody className="space-y-1 text-xs">
                <div className="font-medium text-[13px]">{fmt.name(r.contact)}</div><div className="text-fg-muted">{r.contact.title}</div>
                {r.contact.email ? <div className="text-fg-muted">{r.contact.email}</div> : null}
                {r.contact.linkedinUrl ? <a href={r.contact.linkedinUrl} target="_blank" rel="noreferrer" className="text-info hover:underline">LinkedIn profile</a> : null}
                <div className="flex gap-1 pt-1">{r.contact.committeeRole ? <Badge tone="info">{r.contact.committeeRole.replace(/_/g, ' ')}</Badge> : null}<Badge tone={r.contact.state === 'active' ? 'success' : 'danger'}>{r.contact.state}</Badge></div>
              </CardBody>
            </Card>
          )}
          {r.tasks.length > 0 && <Card><CardHeader title="Tasks from this reply" /><CardBody className="space-y-1">{r.tasks.map((t) => <div key={t.id} className="flex items-center justify-between text-xs"><span className={cn(t.status === 'done' && 'line-through text-fg-subtle')}>{t.title}</span><Badge tone={t.status === 'done' ? 'success' : 'muted'}>{t.status}</Badge></div>)}</CardBody></Card>}
        </div>
      </div>
      <BookMeeting open={meet} onOpenChange={setMeet} reply={r} />
      <CreateTask open={task} onOpenChange={setTask} reply={r} />
    </>
  )
}

function BookMeeting({ open, onOpenChange, reply }: { open: boolean; onOpenChange: (o: boolean) => void; reply: ReplyDetail }) {
  const [f, setF] = React.useState({ title: `Intro call — ${reply.account?.name ?? ''}`, scheduledAt: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 16), estimatedValue: '' })
  const create = useAction(() => req('/v1/meetings', { method: 'POST', json: { accountId: reply.accountId, contactId: reply.contactId ?? undefined, campaignId: reply.campaignId ?? undefined, replyId: reply.id, title: f.title, scheduledAt: new Date(f.scheduledAt).toISOString(), estimatedValue: f.estimatedValue ? Number(f.estimatedValue) : undefined } }), { success: 'Meeting booked', invalidate: [qk.reply(reply.id), qk.inbox(), qk.meetings, qk.home], onSuccess: () => onOpenChange(false) })
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent title="Book meeting"><div className="space-y-3"><Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><Field label="When"><Input type="datetime-local" value={f.scheduledAt} onChange={(e) => setF({ ...f, scheduledAt: e.target.value })} /></Field><Field label="Estimated value ($)"><Input type="number" value={f.estimatedValue} onChange={(e) => setF({ ...f, estimatedValue: e.target.value })} /></Field></div><div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="accent" loading={create.isPending} onClick={() => create.mutate()}>Book</Button></div></DialogContent></Dialog>
}
function CreateTask({ open, onOpenChange, reply }: { open: boolean; onOpenChange: (o: boolean) => void; reply: ReplyDetail }) {
  const [f, setF] = React.useState({ title: `Follow up with ${reply.contact ? fmt.name(reply.contact) : reply.fromEmail ?? 'prospect'}`, type: 'follow_up', dueAt: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16), priority: 'medium' })
  const create = useAction(() => req('/v1/tasks', { method: 'POST', json: { accountId: reply.accountId ?? undefined, contactId: reply.contactId ?? undefined, title: f.title, type: f.type, priority: f.priority, dueAt: new Date(f.dueAt).toISOString() } }), { success: 'Task created', invalidate: [qk.reply(reply.id), qk.tasks(), qk.home], onSuccess: () => onOpenChange(false) })
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent title="Create task"><div className="space-y-3"><Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><div className="grid grid-cols-3 gap-2"><Field label="Type"><NativeSelect value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{['follow_up', 'reply_to_prospect', 'call', 'research', 'prepare_meeting', 'qualify_meeting'].map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}</NativeSelect></Field><Field label="Priority"><NativeSelect value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>{['low', 'medium', 'high', 'urgent'].map((t) => <option key={t} value={t}>{t}</option>)}</NativeSelect></Field><Field label="Due"><Input type="datetime-local" value={f.dueAt} onChange={(e) => setF({ ...f, dueAt: e.target.value })} /></Field></div></div><div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="accent" loading={create.isPending} onClick={() => create.mutate()}>Create</Button></div></DialogContent></Dialog>
}
