'use client'
import * as React from 'react'
import Link from 'next/link'
import { ExternalLink, Check, Copy, Sparkles, SkipForward } from 'lucide-react'
import { Linkedin } from '@/components/ui/icons'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Card, CardBody } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea, NativeSelect } from '@/components/ui/input'
import { Empty, Skeleton } from '@/components/ui/table'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { useCopy } from '@/lib/hooks'
import { fmt, cn } from '@/lib/utils'
import type { Task } from '@/lib/types'

export default function LinkedInPage() {
  const { data, isLoading, error, refetch } = useGet<Task[]>(qk.tasks({ li: 1 }), '/v1/tasks?status=open&type=linkedin_connect,linkedin_message,linkedin_research')
  const due = (data ?? []).filter((t) => !t.dueAt || new Date(t.dueAt) <= new Date(Date.now() + 86_400_000))
  const later = (data ?? []).filter((t) => t.dueAt && new Date(t.dueAt) > new Date(Date.now() + 86_400_000))
  return (
    <>
      <PageHeader title="LinkedIn Tasks" description="LinkedIn is a coordinated channel you execute by hand — no automation, no scraping. Copy the draft, act in LinkedIn, log the outcome. Replies and accepts feed scoring and stop the sequence." />
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      {isLoading ? <Skeleton className="h-64" /> : !data?.length ? <Empty icon={<Linkedin />} title="No LinkedIn tasks" description="Tasks are created when a contact is enrolled in a sequence with LinkedIn steps." /> : (
        <div className="space-y-6">
          <section><h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Due now · {due.length}</h2><div className="grid gap-3 lg:grid-cols-2">{due.map((t) => <LiTask key={t.id} t={t} />)}</div>{due.length === 0 && <p className="text-xs text-fg-muted">All caught up.</p>}</section>
          {later.length > 0 && <section><h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">Scheduled · {later.length}</h2><div className="grid gap-3 lg:grid-cols-2">{later.map((t) => <LiTask key={t.id} t={t} />)}</div></section>}
        </div>
      )}
    </>
  )
}

function LiTask({ t }: { t: Task }) {
  const { copied, copy } = useCopy()
  const [outcome, setOutcome] = React.useState(t.type === 'linkedin_connect' ? 'sent' : 'sent')
  const [copyText, setCopyText] = React.useState(t.suggestedCopy ?? '')
  React.useEffect(() => setCopyText(t.suggestedCopy ?? ''), [t.suggestedCopy])
  const inv = [qk.tasks(), qk.home, qk.account(t.accountId ?? '')]
  const draft = useAction(() => req<{ copy: string }>(`/v1/tasks/${t.id}/draft`, { method: 'POST' }), { success: 'Draft ready', invalidate: inv, onSuccess: (d) => setCopyText(d.copy) })
  const done = useAction((o: string) => req(`/v1/tasks/${t.id}`, { method: 'PATCH', json: { status: 'done', outcome: o, suggestedCopy: copyText || null } }), { success: 'Logged', invalidate: inv })
  const skip = useAction(() => req(`/v1/tasks/${t.id}`, { method: 'PATCH', json: { status: 'skipped' } }), { success: 'Skipped', invalidate: inv })
  const markConnected = useAction(() => req(`/v1/contacts/${t.contactId}`, { method: 'PATCH', json: { linkedinConnected: true } }), { invalidate: inv })
  const overdue = t.dueAt && new Date(t.dueAt) < new Date()
  const limit = t.type === 'linkedin_connect' ? 300 : 1000
  return (
    <Card className={cn(overdue && 'border-warning/40')}>
      <CardBody className="space-y-3 pt-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><div className="flex items-center gap-2"><Badge tone={t.type === 'linkedin_connect' ? 'info' : t.type === 'linkedin_message' ? 'accent' : 'muted'}>{t.type.replace('linkedin_', '')}</Badge><span className="truncate text-[13px] font-medium">{fmt.name(t.contact)}</span><span className="truncate text-xs text-fg-muted">{t.contact?.title}</span></div>{t.account ? <Link href={`/accounts/${t.account.id}`} className="mt-0.5 block text-xs text-fg-muted hover:underline">{t.account.name}</Link> : null}</div>
          <span className={cn('shrink-0 text-[11px]', overdue ? 'text-warning' : 'text-fg-subtle')}>{fmt.date(t.dueAt)}</span>
        </div>
        {t.contact?.linkedinUrl ? <a href={t.contact.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-info hover:underline"><Linkedin className="size-3.5" /> Open profile <ExternalLink className="size-3" /></a> : <p className="text-xs text-warning">No LinkedIn URL on file — find the profile and add it on the contact.</p>}
        {t.type !== 'linkedin_research' && (
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] text-fg-subtle"><span>Drafted copy {copyText ? `· ${copyText.length}/${limit}` : ''}</span><span className="flex gap-1"><Button size="xs" variant="ghost" loading={draft.isPending} onClick={() => draft.mutate()}><Sparkles /> {copyText ? 'Redraft' : 'Draft with agent'}</Button>{copyText && <Button size="xs" variant="ghost" onClick={() => copy(copyText)}>{copied ? <Check /> : <Copy />} Copy</Button>}</span></div>
            <Textarea value={copyText} onChange={(e) => setCopyText(e.target.value)} placeholder="No draft yet — generate one or write your own." className="min-h-[72px] text-[13px]" />
          </div>
        )}
        <div className="flex items-center gap-2">
          <NativeSelect value={outcome} onChange={(e) => setOutcome(e.target.value)} className="w-40">
            {t.type === 'linkedin_connect' ? <><option value="sent">Request sent</option><option value="accepted">Already connected</option><option value="not_found">Profile not found</option></> : t.type === 'linkedin_message' ? <><option value="sent">Message sent</option><option value="replied">They replied</option><option value="not_connected">Not connected yet</option></> : <><option value="done">Research done</option></>}
          </NativeSelect>
          <Button size="sm" variant="accent" loading={done.isPending} onClick={() => { if (outcome === 'accepted' && t.contactId) markConnected.mutate(); done.mutate(outcome) }}><Check /> Log & complete</Button>
          <Button size="sm" variant="ghost" onClick={() => skip.mutate()}><SkipForward /> Skip</Button>
        </div>
      </CardBody>
    </Card>
  )
}
