'use client'
import Link from 'next/link'
import { ArrowRight, Inbox, CalendarCheck, AlertTriangle, Sparkles, Zap, Flame, Clock, ShieldAlert } from 'lucide-react'
import { Linkedin } from '@/components/ui/icons'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Stat, Score, Bar } from '@/components/ui/misc'
import { Badge, StateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, Skeleton } from '@/components/ui/table'
import { AccountLink } from '@/components/accounts/bits'
import { useGet, qk } from '@/lib/queries'
import { fmt, STATE_TONE } from '@/lib/utils'
import type { HomePayload, HomeTask } from '@/lib/types'
import { useRouter } from 'next/navigation'

export default function HomePage() {
  const router = useRouter()
  const { data, isLoading, error, refetch } = useGet<HomePayload>(qk.home, '/v1/home', { refetchInterval: 30_000 })
  const k = data?.kpis
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  return (
    <>
      <PageHeader title="Command Center" description={today} actions={<Button variant="accent" size="sm" onClick={() => router.push('/inbox')}><Inbox /> Open inbox {k?.inboxNew ? `(${k.inboxNew})` : ''}</Button>} />
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        {isLoading || !k ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-[84px]" />) : (
          <>
            <Stat label="Qualified meetings" value={k.qualifiedMeetingsMonth} sub={`${k.meetingsMonth} booked this month`} tone="success" onClick={() => router.push('/meetings')} />
            <Stat label="Pipeline" value={fmt.money(k.pipelineMonth)} sub={`${fmt.money(k.pipelineWeek)} this week`} tone="success" onClick={() => router.push('/pipeline')} />
            <Stat label="Positive replies" value={k.positiveRepliesMonth} sub={`${k.positiveRepliesWeek} this week`} tone="accent" onClick={() => router.push('/inbox?classification=positive,interested,meeting_request,referral')} />
            <Stat label="High-intent accounts" value={k.highIntentCount} sub={`${k.totalAccounts} in universe`} tone="accent" onClick={() => router.push('/accounts?sort=velocity')} />
            <Stat label="Activated (7d)" value={k.accountsActivatedWeek} sub={`${k.emailsSentWeek} emails sent`} onClick={() => router.push('/accounts?state=activated,researched,ready')} />
            <Stat label="LinkedIn tasks" value={k.linkedinTasks} sub="due today" onClick={() => router.push('/linkedin')} />
            <Stat label="Follow-ups due" value={k.followUpsDue} sub={`${k.meetingsToday} meeting${k.meetingsToday === 1 ? '' : 's'} today`} tone={k.followUpsDue ? 'warning' : undefined} onClick={() => router.push('/tasks')} />
            <Stat label="Attention" value={k.deliverabilityWarnings + k.recommendations} sub={`${k.deliverabilityWarnings} mailbox · ${k.recommendations} recs`} tone={k.deliverabilityWarnings ? 'danger' : undefined} onClick={() => router.push('/agents?tab=recommendations')} />
          </>
        )}
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card>
            <CardHeader title="Today" description="Priority order: positive replies → approvals → follow-ups → LinkedIn" />
            <CardBody className="space-y-4">
              <QueueBlock icon={<Flame className="text-success" />} title="Positive replies" count={data?.positiveReplies.length} href="/inbox" empty="No unhandled positive replies.">
                {data?.positiveReplies.map((r) => (
                  <Link key={r.id} href={`/inbox/${r.id}`} className="flex items-start gap-3 rounded-md px-2 py-2 row-hover">
                    <Badge tone="success" className="mt-0.5 shrink-0">{fmt.title(r.classification)}</Badge>
                    <div className="min-w-0 flex-1"><div className="truncate text-[13px]"><span className="font-medium">{r.contact ?? 'Unknown'}</span>{r.account ? <span className="text-fg-muted"> · {r.account}</span> : null}</div><div className="truncate text-xs text-fg-muted">{r.subject ? `${r.subject} — ` : ''}{r.snippet}</div></div>
                    <span className="shrink-0 text-[11px] text-fg-subtle">{fmt.ago(r.receivedAt)}</span>
                  </Link>
                ))}
              </QueueBlock>
              <QueueBlock icon={<ShieldAlert className="text-accent" />} title="Awaiting your approval" count={data?.reviewTasks.length} href="/tasks?type=review_account" empty="Nothing to approve.">
                {data?.reviewTasks.map((t) => <TaskRow key={t.id} t={t} />)}
              </QueueBlock>
              <QueueBlock icon={<Clock className="text-warning" />} title="Follow-ups due" count={data?.followUps.length} href="/tasks" empty="No follow-ups due today.">
                {data?.followUps.map((t) => <TaskRow key={t.id} t={t} />)}
              </QueueBlock>
              <QueueBlock icon={<Linkedin className="text-info" />} title="LinkedIn tasks" count={data?.linkedinTasks.length} href="/linkedin" empty="No LinkedIn tasks due.">
                {data?.linkedinTasks.slice(0, 6).map((t) => <TaskRow key={t.id} t={t} />)}
              </QueueBlock>
              <QueueBlock icon={<CalendarCheck className="text-success" />} title="Meetings today" count={data?.meetingsToday.length} href="/meetings" empty="No meetings today.">
                {data?.meetingsToday.map((m) => (
                  <Link key={m.id} href={`/meetings`} className="flex items-center gap-3 rounded-md px-2 py-2 row-hover">
                    <span className="w-14 shrink-0 text-xs font-medium tnum">{new Date(m.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <div className="min-w-0 flex-1 truncate text-[13px]"><span className="font-medium">{m.title}</span><span className="text-fg-muted"> · {m.account}{m.contact ? ` · ${m.contact}` : ''}</span></div>
                  </Link>
                ))}
              </QueueBlock>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="High-intent accounts" description="Rising opportunity + velocity" action={<Button variant="ghost" size="xs" asChild><Link href="/accounts?sort=velocity">All <ArrowRight /></Link></Button>} />
            <CardBody className="space-y-1">
              {!data ? <Skeleton className="h-32" /> : data.highIntent.length === 0 ? <p className="py-4 text-center text-xs text-fg-muted">No high-intent accounts yet. Source accounts from an ICP and poll signals.</p> : data.highIntent.map((a) => (
                <div key={a.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 row-hover">
                  <AccountLink account={a} className="flex-1" showDomain={false} />
                  <StateBadge state={a.state} tones={STATE_TONE} />
                  <Score value={a.opportunity} delta={a.velocity} size="sm" />
                </div>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Newly activated" description="Last 7 days" action={<Zap className="size-4 text-accent" />} />
            <CardBody className="space-y-1">
              {!data ? <Skeleton className="h-24" /> : data.newlyActivated.length === 0 ? <p className="py-4 text-center text-xs text-fg-muted">No activations this week.</p> : data.newlyActivated.map((a) => (
                <div key={a.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 row-hover">
                  <AccountLink account={a} className="flex-1" showDomain={false} />
                  <span className="truncate text-[11px] text-fg-subtle">{a.activatedBy?.replace('rule:', '')}</span>
                  <Score value={a.opportunity} size="sm" />
                </div>
              ))}
            </CardBody>
          </Card>
          {data && data.deliverability.length > 0 && (
            <Card className="border-danger/30">
              <CardHeader title={<span className="flex items-center gap-1.5"><AlertTriangle className="size-3.5 text-danger" /> Deliverability warnings</span>} action={<Button variant="ghost" size="xs" asChild><Link href="/analytics?tab=deliverability">Details</Link></Button>} />
              <CardBody className="space-y-2">
                {data.deliverability.map((m) => (
                  <div key={m.id}><div className="flex items-center justify-between text-xs"><span className="font-medium">{m.email}</span><span className="text-danger">Health {m.healthScore}</span></div><Bar value={m.healthScore} tone="danger" className="mt-1" /><p className="mt-1 text-[11px] text-fg-muted">{m.warning}</p></div>
                ))}
              </CardBody>
            </Card>
          )}
          <Card>
            <CardHeader title={<span className="flex items-center gap-1.5"><Sparkles className="size-3.5 text-accent" /> Agent recommendations</span>} action={<Button variant="ghost" size="xs" asChild><Link href="/agents?tab=recommendations">Review</Link></Button>} />
            <CardBody className="space-y-2">
              {!data ? <Skeleton className="h-16" /> : data.recommendations.length === 0 ? <p className="py-3 text-center text-xs text-fg-muted">The Optimization Agent runs weekly. Run it now from ⌘K.</p> : data.recommendations.map((r) => (
                <div key={r.id} className="rounded-md border border-border p-2.5"><div className="flex items-center gap-2"><Badge tone={r.impact === 'high' ? 'accent' : 'muted'}>{r.impact ?? 'rec'}</Badge><span className="truncate text-xs font-medium">{r.title}</span></div><p className="mt-1 line-clamp-2 text-[11.5px] text-fg-muted">{r.recommendation}</p></div>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Recent activity" />
            <CardBody className="space-y-1.5">
              {data?.recentActivity.map((a) => (
                <Link key={a.id} href={`/accounts/${a.accountId}?tab=activity`} className="flex items-center gap-2 text-xs row-hover rounded px-1 py-0.5"><span className="size-1.5 shrink-0 rounded-full bg-fg-subtle" /><span className="truncate"><span className="text-fg">{a.title}</span>{a.account ? <span className="text-fg-subtle"> · {a.account}</span> : null}</span><span className="ml-auto shrink-0 text-[10.5px] text-fg-subtle">{fmt.ago(a.occurredAt)}</span></Link>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  )
}

function QueueBlock({ icon, title, count, href, empty, children }: { icon: React.ReactNode; title: string; count?: number; href: string; empty: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 flex items-center gap-2 px-2"><span className="[&_svg]:size-3.5">{icon}</span><span className="text-xs font-semibold">{title}</span>{count ? <Badge tone="muted">{count}</Badge> : null}<Link href={href} className="ml-auto text-[11px] text-fg-subtle hover:text-fg">View all</Link></div>
      {count === 0 ? <p className="px-2 py-2 text-xs text-fg-subtle">{empty}</p> : count == null ? <Skeleton className="h-10" /> : <div className="divide-y divide-border/60">{children}</div>}
    </div>
  )
}
function TaskRow({ t }: { t: HomeTask }) {
  const href = t.type.startsWith('linkedin') ? '/linkedin' : t.type === 'review_account' ? '/tasks?type=review_account' : t.accountId ? `/accounts/${t.accountId}` : '/tasks'
  const overdue = t.dueAt && new Date(t.dueAt) < new Date()
  return (
    <Link href={href} className="flex items-center gap-3 rounded-md px-2 py-2 row-hover">
      <Badge tone={t.priority === 'urgent' ? 'danger' : t.priority === 'high' ? 'warning' : 'muted'}>{t.priority}</Badge>
      <div className="min-w-0 flex-1"><div className="truncate text-[13px]">{t.title}</div><div className="truncate text-[11px] text-fg-muted">{[t.account, t.contact].filter(Boolean).join(' · ')}</div></div>
      <span className={`shrink-0 text-[11px] ${overdue ? 'text-danger' : 'text-fg-subtle'}`}>{t.dueAt ? fmt.date(t.dueAt) : ''}</span>
    </Link>
  )
}
