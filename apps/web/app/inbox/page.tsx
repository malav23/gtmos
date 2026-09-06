'use client'
import * as React from 'react'
import Link from 'next/link'
import { Inbox, Plus, RefreshCw } from 'lucide-react'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Empty, Skeleton } from '@/components/ui/table'
import { Score } from '@/components/ui/misc'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { useQueryFlag } from '@/lib/hooks'
import { fmt, cn } from '@/lib/utils'
import type { Reply, Contact } from '@/lib/types'

export const CLASS_TONE: Record<string, 'success' | 'accent' | 'warning' | 'muted' | 'danger' | 'info'> = { positive: 'success', interested: 'success', meeting_request: 'success', referral: 'accent', question: 'accent', not_now: 'warning', send_info: 'warning', wrong_person: 'warning', already_solved: 'muted', not_interested: 'danger', unsubscribe: 'danger', bounce: 'danger', ooo: 'muted', auto_reply: 'muted' }
const FILTERS = [{ k: 'new', label: 'Needs attention' }, { k: 'positive', label: 'Positive', cls: 'positive,interested,meeting_request,referral' }, { k: 'handled', label: 'Handled' }, { k: 'all', label: 'All' }]

export default function InboxPage() {
  const clsFlag = useQueryFlag('classification')
  const [filter, setFilter] = React.useState('new')
  React.useEffect(() => { if (clsFlag) setFilter('positive') }, [clsFlag])
  const f = FILTERS.find((x) => x.k === filter)!
  const path = filter === 'positive' ? `/v1/inbox?status=all&classification=${f.cls}` : `/v1/inbox?status=${filter}`
  const { data, isLoading, error, refetch } = useGet<Reply[]>(qk.inbox({ filter }), path, { refetchInterval: 30_000 })
  const sync = useAction(() => req('/v1/campaigns/sync', { method: 'POST' }), { success: 'Synced with Manyreach', invalidate: [qk.inbox(), qk.home] })
  const [log, setLog] = React.useState(false)
  return (
    <>
      <PageHeader title="Inbox" description="Email replies (Manyreach) and logged LinkedIn conversations, classified by the Reply Agent with a suggested next action." actions={<><Button size="sm" loading={sync.isPending} onClick={() => sync.mutate()}><RefreshCw /> Sync replies</Button><Button size="sm" variant="accent" onClick={() => setLog(true)}><Plus /> Log LinkedIn reply</Button></>}>
        <div className="flex items-center gap-1 rounded-lg bg-surface-2 p-0.5 w-fit">{FILTERS.map((x) => <button key={x.k} onClick={() => setFilter(x.k)} className={cn('h-7 rounded-md px-2.5 text-xs font-medium', filter === x.k ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg')}>{x.label}</button>)}</div>
      </PageHeader>
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      <div className="card overflow-hidden">
        {isLoading ? <Skeleton className="h-64" /> : !data?.length ? <Empty icon={<Inbox />} title={filter === 'new' ? 'Inbox zero' : 'Nothing here'} description="Replies arrive via Manyreach webhooks or the 15-minute sync. Log LinkedIn replies manually." /> : (
          <ul className="divide-y divide-border/60">{data.map((r) => (
            <li key={r.id}><Link href={`/inbox/${r.id}`} className="flex items-start gap-3 px-4 py-3 row-hover">
              <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-fg-muted">{fmt.initials(r.contact ? fmt.name(r.contact) : r.fromEmail)}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><span className={cn('truncate text-[13px]', r.status === 'new' ? 'font-semibold' : 'font-medium')}>{r.contact ? fmt.name(r.contact) : r.fromEmail ?? 'Unknown'}</span>{r.account ? <span className="truncate text-xs text-fg-muted">· {r.account.name}</span> : null}{r.classification ? <Badge tone={CLASS_TONE[r.classification] ?? 'muted'}>{r.classification.replace(/_/g, ' ')}</Badge> : <Badge tone="outline">unclassified</Badge>}<Badge tone="outline">{r.channel}</Badge></div>
                <div className="mt-0.5 truncate text-xs text-fg">{r.subject ?? ''}{r.subject ? ' — ' : ''}<span className="text-fg-muted">{r.classificationResult?.summary ?? r.body.slice(0, 160)}</span></div>
                {r.classificationResult?.next_action ? <div className="mt-0.5 text-[11px] text-fg-subtle">Next: {fmt.title(r.classificationResult.next_action)}{r.campaign ? ` · ${r.campaign.name}` : ''}</div> : null}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1"><span className="text-[11px] text-fg-subtle">{fmt.ago(r.receivedAt)}</span>{r.account?.score ? <Score value={r.account.score.opportunity} size="sm" /> : null}</div>
            </Link></li>
          ))}</ul>
        )}
      </div>
      <LogReplyDialog open={log} onOpenChange={setLog} />
    </>
  )
}

function LogReplyDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = React.useState('')
  const { data } = useGet<{ items: Contact[] }>(qk.contacts({ q, li: 1 }), `/v1/contacts?limit=20${q ? `&q=${encodeURIComponent(q)}` : ''}`, { enabled: open })
  const [contactId, setContactId] = React.useState('')
  const [body, setBody] = React.useState('')
  const create = useAction(() => req('/v1/inbox', { method: 'POST', json: { contactId, channel: 'linkedin', body } }), { success: 'Logged and classified', invalidate: [qk.inbox(), qk.home, qk.tasks()], onSuccess: () => { onOpenChange(false); setBody('') } })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Log a LinkedIn reply" description="Paste what they said. The Reply Agent classifies it and proposes the next action.">
        <div className="space-y-3">
          <Field label="Find contact"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or company" /></Field>
          <Field label="Contact"><NativeSelect value={contactId} onChange={(e) => setContactId(e.target.value)}><option value="">—</option>{(data?.items ?? []).map((c) => <option key={c.id} value={c.id}>{fmt.name(c)} — {c.account?.name}</option>)}</NativeSelect></Field>
          <Field label="Their message"><Textarea value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[100px]" /></Field>
        </div>
        <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="accent" disabled={!contactId || !body.trim()} loading={create.isPending} onClick={() => create.mutate()}>Log reply</Button></div>
      </DialogContent>
    </Dialog>
  )
}
