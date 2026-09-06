'use client'
import * as React from 'react'
import Link from 'next/link'
import { CheckSquare, Check, Copy, ThumbsUp, ThumbsDown } from 'lucide-react'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Card, CardBody } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Empty, Skeleton } from '@/components/ui/table'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { useCopy, useQueryFlag } from '@/lib/hooks'
import { fmt, cn } from '@/lib/utils'
import type { Task } from '@/lib/types'

const GROUPS = [{ k: 'review_account', label: 'Approvals' }, { k: 'reply_to_prospect,follow_up,call', label: 'Follow-ups' }, { k: 'research,prepare_meeting,qualify_meeting', label: 'Prep & research' }, { k: '', label: 'All open' }, { k: 'done', label: 'Done' }]

export default function TasksPage() {
  const typeFlag = useQueryFlag('type')
  const [g, setG] = React.useState(1)
  React.useEffect(() => { if (typeFlag) { const i = GROUPS.findIndex((x) => x.k === typeFlag); if (i >= 0) setG(i) } }, [typeFlag])
  const grp = GROUPS[g]!
  const path = grp.k === 'done' ? '/v1/tasks?status=done&limit=100' : `/v1/tasks?status=open${grp.k ? `&type=${grp.k}` : ''}`
  const { data, isLoading, error, refetch } = useGet<Task[]>(qk.tasks({ g }), path)
  return (
    <>
      <PageHeader title="Tasks" description="Human work the system needs from you, in priority order. Approvals push QA'd drafts to Manyreach.">
        <div className="flex items-center gap-1 rounded-lg bg-surface-2 p-0.5 w-fit">{GROUPS.map((x, i) => <button key={x.label} onClick={() => setG(i)} className={cn('h-7 rounded-md px-2.5 text-xs font-medium', g === i ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg')}>{x.label}</button>)}</div>
      </PageHeader>
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      {isLoading ? <Skeleton className="h-64" /> : !data?.length ? <Empty icon={<CheckSquare />} title="Nothing here" description="Tasks are created by replies, activation pipelines, sequences and QA." /> : (
        <div className="space-y-2">{data.map((t) => <TaskCard key={t.id} t={t} />)}</div>
      )}
    </>
  )
}

function TaskCard({ t }: { t: Task }) {
  const { copied, copy } = useCopy()
  const inv = [qk.tasks(), qk.home, qk.enrollments(), qk.campaigns, qk.account(t.accountId ?? '')]
  const done = useAction((outcome?: string) => req(`/v1/tasks/${t.id}`, { method: 'PATCH', json: { status: 'done', outcome } }), { success: 'Done', invalidate: inv })
  const approve = useAction(() => req(`/v1/enrollments/${t.enrollmentId}/approve`, { method: 'POST' }), { success: 'Approved & pushed to Manyreach', invalidate: inv })
  const reject = useAction(() => req(`/v1/enrollments/${t.enrollmentId}/reject`, { method: 'POST', json: { reason: 'rejected by operator' } }), { success: 'Rejected', invalidate: inv })
  const [showCopy, setShowCopy] = React.useState(t.type === 'review_account')
  const overdue = t.status === 'open' && t.dueAt && new Date(t.dueAt) < new Date()
  return (
    <Card className={cn(overdue && 'border-warning/40', t.status === 'done' && 'opacity-70')}>
      <CardBody className="pt-3">
        <div className="flex items-start gap-3">
          {t.status === 'open' && t.type !== 'review_account' && <Button size="icon-sm" variant="ghost" className="mt-0.5" onClick={() => done.mutate(undefined)}><Check /></Button>}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><Badge tone={t.priority === 'urgent' ? 'danger' : t.priority === 'high' ? 'warning' : 'muted'}>{t.priority}</Badge><Badge tone="outline">{t.type.replace(/_/g, ' ')}</Badge><span className="text-[13px] font-medium">{t.title}</span><span className={cn('ml-auto text-[11px]', overdue ? 'text-warning' : 'text-fg-subtle')}>{t.dueAt ? `due ${fmt.date(t.dueAt)}` : ''}</span></div>
            <div className="mt-0.5 text-xs text-fg-muted">{t.account ? <Link href={`/accounts/${t.account.id}`} className="hover:underline">{t.account.name}</Link> : null}{t.contact ? <span> · {fmt.name(t.contact)}{t.contact.title ? `, ${t.contact.title}` : ''}</span> : null}{t.sourceEvent ? <span className="text-fg-subtle"> · from {t.sourceEvent}</span> : null}</div>
            {t.description ? <p className="mt-1.5 whitespace-pre-wrap text-xs text-fg-muted">{t.description}</p> : null}
            {t.suggestedCopy ? (
              <div className="mt-2">
                <button onClick={() => setShowCopy(!showCopy)} className="text-[11px] text-accent hover:underline">{showCopy ? 'Hide' : 'Show'} suggested copy</button>
                {showCopy && <div className="mt-1 rounded-md border border-border bg-surface-2/40 p-2.5"><pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed">{t.suggestedCopy}</pre><Button size="xs" variant="ghost" className="mt-1" onClick={() => copy(t.suggestedCopy!)}>{copied ? <Check /> : <Copy />} Copy</Button></div>}
              </div>
            ) : null}
            {t.status === 'open' && t.type === 'review_account' && t.enrollmentId && (
              <div className="mt-2 flex gap-2"><Button size="sm" variant="success" loading={approve.isPending} onClick={() => approve.mutate()}><ThumbsUp /> Approve & send</Button><Button size="sm" variant="ghost" loading={reject.isPending} onClick={() => reject.mutate()}><ThumbsDown /> Reject</Button>{t.account ? <Button size="sm" variant="ghost" asChild><Link href={`/accounts/${t.account.id}?tab=outreach`}>Edit drafts</Link></Button> : null}</div>
            )}
            {t.status === 'open' && t.type === 'review_account' && !t.enrollmentId && t.account && (
              <div className="mt-2 flex gap-2"><Button size="sm" variant="accent" asChild><Link href={`/accounts/${t.account.id}`}>Review account</Link></Button><Button size="sm" variant="ghost" onClick={() => done.mutate('reviewed')}>Mark reviewed</Button></div>
            )}
            {t.outcome ? <p className="mt-1 text-[11px] text-fg-subtle">Outcome: {t.outcome}</p> : null}
          </div>
        </div>
      </CardBody>
    </Card>
  )
}
