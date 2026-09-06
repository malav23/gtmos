'use client'
import * as React from 'react'
import { BarChart3 } from 'lucide-react'
import { BarChart, Bar as RBar, XAxis, YAxis, ResponsiveContainer, Tooltip as RTooltip, Cell } from 'recharts'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Table, THead, TBody, TR, TH, TD, Empty, Skeleton } from '@/components/ui/table'
import { Stat, Bar, Switch } from '@/components/ui/misc'
import { Badge } from '@/components/ui/badge'
import { NativeSelect } from '@/components/ui/input'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { useQueryFlag } from '@/lib/hooks'
import { fmt, cn } from '@/lib/utils'
import type { Summary, FunnelStage, SegmentRow, Mailbox } from '@/lib/types'

export default function AnalyticsPage() {
  const tabFlag = useQueryFlag('tab')
  const [tab, setTab] = React.useState('overview')
  React.useEffect(() => { if (tabFlag) setTab(tabFlag) }, [tabFlag])
  const [period, setPeriod] = React.useState('30d')
  const { data: s, isLoading, error, refetch } = useGet<Summary>(qk.analytics('summary', { period }), `/v1/analytics/summary?period=${period}`)
  const { data: funnel } = useGet<FunnelStage[]>(qk.analytics('funnel', { period }), `/v1/analytics/funnel?period=${period}`)
  return (
    <>
      <PageHeader title="Analytics" description="Optimised around revenue outcomes: which segments, signals, messages and channels actually produce pipeline." actions={<NativeSelect value={period} onChange={(e) => setPeriod(e.target.value)} className="w-36"><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="mtd">Month to date</option><option value="all">All time</option></NativeSelect>} />
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        {isLoading || !s ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-[84px]" />) : <>
          <Stat label="Accounts sourced" value={fmt.num(s.accountsSourced)} sub={`${fmt.num(s.totalAccounts)} total`} />
          <Stat label="Activated" value={fmt.num(s.accountsActivated)} />
          <Stat label="Contacts contacted" value={fmt.num(s.contactsContacted)} sub={`${fmt.num(s.emailsSent)} emails`} />
          <Stat label="Positive conversations" value={fmt.num(s.positiveReplies)} sub={fmt.pct(s.rates.positiveReplyRate)} tone="accent" />
          <Stat label="Meetings" value={fmt.num(s.meetings)} sub={fmt.pct(s.rates.meetingRate)} />
          <Stat label="Qualified meetings" value={fmt.num(s.qualifiedMeetings)} sub={fmt.pct(s.rates.qualifiedMeetingRate)} tone="success" />
          <Stat label="Opportunities" value={fmt.num(s.opportunities)} sub={fmt.pct(s.rates.opportunityRate)} />
          <Stat label="Pipeline generated" value={fmt.money(s.pipeline)} sub={`${fmt.money(s.rates.pipelinePer1kAccounts)} / 1k accounts`} tone="success" />
        </>}
      </div>
      <Tabs value={tab} onValueChange={setTab} className="mt-5">
        <TabsList><TabsTrigger value="overview">Funnel</TabsTrigger><TabsTrigger value="segments">Segments</TabsTrigger><TabsTrigger value="signals">Signals</TabsTrigger><TabsTrigger value="messaging">Messaging</TabsTrigger><TabsTrigger value="personas">Personas</TabsTrigger><TabsTrigger value="channels">Channels</TabsTrigger><TabsTrigger value="deliverability">Deliverability</TabsTrigger></TabsList>
        <TabsContent value="overview"><Funnel data={funnel} /></TabsContent>
        <TabsContent value="segments"><SegmentTable path="/v1/analytics/segments" k="segments" label="Company size" hint="Statistically meaningful only with ≥30 contacted per row." /></TabsContent>
        <TabsContent value="signals"><SegmentTable path="/v1/analytics/signals" k="signals" label="Activation signal" hint="Which buying windows are actually producing pipeline?" /></TabsContent>
        <TabsContent value="messaging"><SegmentTable path="/v1/analytics/angles" k="angles" label="Messaging angle" hint="Positive reply rate by the angle used in the first email." /></TabsContent>
        <TabsContent value="personas"><SegmentTable path="/v1/analytics/personas" k="personas" label="Persona" /></TabsContent>
        <TabsContent value="channels"><SegmentTable path="/v1/analytics/channels" k="channels" label="Channel sequence" /></TabsContent>
        <TabsContent value="deliverability"><Deliverability /></TabsContent>
      </Tabs>
    </>
  )
}

function Funnel({ data }: { data?: FunnelStage[] }) {
  if (!data) return <Skeleton className="h-72" />
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <Card>
      <CardHeader title="Funnel" description="Target accounts → activated → contacted → engaged → positive → meeting → qualified → opportunity" />
      <CardBody>
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ left: 0, right: 8 }}><XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} interval={0} angle={-15} textAnchor="end" height={48} /><YAxis tick={{ fontSize: 10, fill: 'var(--fg-muted)' }} width={36} /><RTooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)' }} cursor={{ fill: 'var(--surface-2)' }} /><RBar dataKey="value" radius={[4, 4, 0, 0]}>{data.map((_, i) => <Cell key={i} fill={i >= 5 ? 'var(--success)' : 'var(--accent)'} />)}</RBar></BarChart></ResponsiveContainer></div>
          <div className="space-y-2">{data.map((d) => <div key={d.key}><div className="flex items-center justify-between text-xs"><span>{d.label}</span><span className="tnum"><b>{fmt.num(d.value)}</b>{d.conversion != null ? <span className="ml-2 text-fg-subtle">{fmt.pct(d.conversion, 0)}</span> : null}</span></div><Bar value={d.value} max={max} tone={d.key === 'opportunity' || d.key === 'qualified' ? 'success' : 'accent'} className="mt-1" /></div>)}</div>
        </div>
      </CardBody>
    </Card>
  )
}

function SegmentTable({ path, k, label, hint }: { path: string; k: string; label: string; hint?: string }) {
  const { data, isLoading } = useGet<SegmentRow[]>(qk.analytics(k), path)
  if (isLoading) return <Skeleton className="h-64" />
  if (!data?.length) return <Empty icon={<BarChart3 />} title="Not enough data yet" description="Run outreach and this fills in automatically." />
  const best = Math.max(...data.map((d) => d.positiveRate))
  return (
    <Card>
      {hint ? <CardHeader description={hint} /> : null}
      <CardBody className="pt-1">
        <Table>
          <THead><TR><TH>{label}</TH><TH>Accounts</TH><TH>Contacted</TH><TH>Positive reply</TH><TH>Meetings</TH><TH>Opportunities</TH><TH className="w-40">Positive rate</TH></TR></THead>
          <TBody>{data.map((r) => (
            <TR key={r.segment}>
              <TD className="font-medium">{r.segment.replace(/_/g, ' ')}{r.positiveRate === best && best > 0 && r.contacted >= 30 ? <Badge tone="success" className="ml-2">best</Badge> : null}{r.contacted > 0 && r.contacted < 30 ? <Badge tone="outline" className="ml-2">n&lt;30</Badge> : null}</TD>
              <TD className="tnum">{fmt.num(r.accounts)}</TD><TD className="tnum">{fmt.num(r.contacted)}</TD>
              <TD className="tnum">{fmt.num(r.positive)} <span className="text-fg-subtle">({fmt.pct(r.positiveRate)})</span></TD>
              <TD className="tnum">{fmt.num(r.meetings)} <span className="text-fg-subtle">({fmt.pct(r.meetingRate)})</span></TD>
              <TD className="tnum">{fmt.num(r.opportunities)} <span className="text-fg-subtle">({fmt.pct(r.opportunityRate)})</span></TD>
              <TD><Bar value={r.positiveRate} max={Math.max(best, 0.01)} tone="accent" /></TD>
            </TR>
          ))}</TBody>
        </Table>
      </CardBody>
    </Card>
  )
}

function Deliverability() {
  const { data, isLoading } = useGet<Mailbox[]>(qk.mailboxes, '/v1/settings/mailboxes')
  const patch = useAction((v: { id: string; paused: boolean }) => req(`/v1/settings/mailboxes/${v.id}`, { method: 'PATCH', json: { paused: v.paused } }), { invalidate: [qk.mailboxes, qk.home] })
  const sync = useAction(() => req('/v1/campaigns/sync', { method: 'POST' }), { success: 'Synced', invalidate: [qk.mailboxes] })
  if (isLoading) return <Skeleton className="h-48" />
  return (
    <Card>
      <CardHeader title="Mailboxes" description="Synced from Manyreach senders. Health drops with errors and bounce rate. Pausing here is a local flag — pause in Manyreach too." action={<button onClick={() => sync.mutate()} className="text-xs text-accent hover:underline">Sync now</button>} />
      <CardBody>
        {!data?.length ? <Empty title="No mailboxes synced yet" description="Sync Manyreach to pull senders." /> : (
          <Table>
            <THead><TR><TH>Mailbox</TH><TH>Provider</TH><TH>Daily cap</TH><TH className="w-48">Health</TH><TH>Status</TH><TH>Paused (local)</TH></TR></THead>
            <TBody>{data.map((m) => (
              <TR key={m.id}>
                <TD><div className="font-medium">{m.email}</div>{m.displayName ? <div className="text-xs text-fg-muted">{m.displayName}</div> : null}</TD>
                <TD className="text-xs text-fg-muted">{m.provider ?? '—'}</TD><TD className="tnum text-xs">{m.dailyCap}/day</TD>
                <TD><div className="flex items-center gap-2"><Bar value={m.healthScore} tone={m.healthScore >= 85 ? 'success' : m.healthScore >= 70 ? 'warning' : 'danger'} /><span className={cn('w-8 text-right text-xs font-semibold tnum', m.healthScore < 70 && 'text-danger')}>{m.healthScore}</span></div></TD>
                <TD>{m.hasErrors ? <Badge tone="danger">errors</Badge> : <Badge tone="success">ok</Badge>}{m.warning ? <div className="mt-0.5 text-[11px] text-fg-muted">{m.warning}</div> : null}</TD>
                <TD><Switch checked={m.paused} onCheckedChange={(v) => patch.mutate({ id: m.id, paused: v })} /></TD>
              </TR>
            ))}</TBody>
          </Table>
        )}
      </CardBody>
    </Card>
  )
}
