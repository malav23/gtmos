'use client'
import * as React from 'react'
import Link from 'next/link'
import { Bot, Sparkles, Check, X, Play, Cpu } from 'lucide-react'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Table, THead, TBody, TR, TH, TD, Empty, Skeleton } from '@/components/ui/table'
import { NativeSelect } from '@/components/ui/input'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { useQueryFlag } from '@/lib/hooks'
import { fmt, cn } from '@/lib/utils'
import type { AgentRun, Recommendation } from '@/lib/types'

interface AgentInfo { name: string; goal: string; tools: readonly string[]; policies: readonly string[]; allowedActions: readonly string[]; escalation: readonly string[]; evaluation: readonly string[]; kind: 'llm' | 'system'; stats: { runs: number; failed: number; tokens: number; avgMs: number; last: string | null } | null }

export default function AgentsPage() {
  const tabFlag = useQueryFlag('tab')
  const [tab, setTab] = React.useState('agents')
  React.useEffect(() => { if (tabFlag) setTab(tabFlag) }, [tabFlag])
  const { data, isLoading, error, refetch } = useGet<{ llm: AgentInfo[]; system: AgentInfo[] }>(qk.agents, '/v1/agents')
  const optimize = useAction(() => req<Recommendation[]>('/v1/agents/optimize', { method: 'POST' }), { success: (d) => `${d.length} recommendation${d.length === 1 ? '' : 's'} generated`, invalidate: [qk.recommendations, qk.home], onSuccess: () => setTab('recommendations') })
  return (
    <>
      <PageHeader title="Agents" description="Every agent has a contract: goal, input, tools, policies, structured output, allowed actions, escalation, evaluation. Agents never mutate state directly — workers apply outputs after policy checks." actions={<Button variant="accent" size="sm" loading={optimize.isPending} onClick={() => optimize.mutate()}><Sparkles /> Run Optimization Agent</Button>} />
      {error ? <ErrorState error={error as Error} retry={refetch} /> : null}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList><TabsTrigger value="agents"><Bot /> Agents</TabsTrigger><TabsTrigger value="runs">Runs</TabsTrigger><TabsTrigger value="recommendations"><Sparkles /> Recommendations</TabsTrigger><TabsTrigger value="jobs"><Cpu /> Jobs</TabsTrigger></TabsList>
        <TabsContent value="agents">
          {isLoading || !data ? <Skeleton className="h-64" /> : (
            <div className="space-y-5">
              <div className="rounded-lg border border-border bg-surface-2/40 p-3 font-mono text-[11.5px] text-fg-muted">EVENT → WORKFLOW → AGENT REASONING → POLICY CHECK → ACTION → VERIFICATION → STATE UPDATE</div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{[...data.system, ...data.llm].map((a) => <AgentCard key={a.name} a={a} />)}</div>
            </div>
          )}
        </TabsContent>
        <TabsContent value="runs"><Runs /></TabsContent>
        <TabsContent value="recommendations"><Recommendations /></TabsContent>
        <TabsContent value="jobs"><Jobs /></TabsContent>
      </Tabs>
    </>
  )
}

function AgentCard({ a }: { a: AgentInfo }) {
  const [open, setOpen] = React.useState(false)
  return (
    <Card className="flex flex-col">
      <CardHeader title={<span className="flex items-center gap-2">{fmt.title(a.name)}<Badge tone={a.kind === 'llm' ? 'accent' : 'outline'}>{a.kind === 'llm' ? 'Claude' : 'deterministic'}</Badge></span>} description={a.goal} />
      <CardBody className="mt-auto space-y-2">
        <div className="flex gap-4 text-[11px] text-fg-muted"><span><b className="tnum text-fg">{a.stats?.runs ?? 0}</b> runs</span><span><b className={cn('tnum', a.stats?.failed ? 'text-danger' : 'text-fg')}>{a.stats?.failed ?? 0}</b> failed</span>{a.kind === 'llm' ? <span><b className="tnum text-fg">{fmt.num(a.stats?.tokens ?? 0)}</b> tokens</span> : null}<span><b className="tnum text-fg">{a.stats?.avgMs ?? 0}</b> ms avg</span></div>
        <button onClick={() => setOpen(!open)} className="text-[11px] text-accent hover:underline">{open ? 'Hide' : 'Show'} contract</button>
        {open && (
          <dl className="space-y-1.5 text-[11.5px]">
            {([['Tools', a.tools], ['Policies', a.policies], ['Allowed actions', a.allowedActions], ['Escalation', a.escalation], ['Evaluation', a.evaluation]] as const).map(([k, v]) => v.length ? <div key={k}><dt className="text-[10px] uppercase tracking-wide text-fg-subtle">{k}</dt><dd><ul className="list-disc pl-4 text-fg-muted">{v.map((x, i) => <li key={i}>{x}</li>)}</ul></dd></div> : null)}
          </dl>
        )}
      </CardBody>
    </Card>
  )
}

function Runs() {
  const [agent, setAgent] = React.useState('')
  const { data, isLoading } = useGet<AgentRun[]>(qk.agentRuns({ agent }), `/v1/agents/runs?limit=100${agent ? `&agent=${agent}` : ''}`, { refetchInterval: 15_000 })
  const [open, setOpen] = React.useState<string | null>(null)
  return (
    <Card>
      <CardHeader title="Agent runs" description="Inputs, outputs, tokens and latency for every reasoning step." action={<NativeSelect value={agent} onChange={(e) => setAgent(e.target.value)} className="w-40"><option value="">All agents</option>{['icp', 'signal', 'research', 'strategy', 'messaging', 'qa', 'reply', 'next_best_action', 'optimization'].map((a) => <option key={a} value={a}>{fmt.title(a)}</option>)}</NativeSelect>} />
      <CardBody>
        {isLoading ? <Skeleton className="h-48" /> : !data?.length ? <Empty title="No runs yet" description="Runs appear when you parse an ICP, research an account, enroll a contact, or classify a reply." /> : (
          <Table>
            <THead><TR><TH>Agent</TH><TH>Account</TH><TH>Trigger</TH><TH>Status</TH><TH>Model</TH><TH>Tokens</TH><TH>Latency</TH><TH>When</TH></TR></THead>
            <TBody>{data.map((r) => (
              <React.Fragment key={r.id}>
                <TR className="cursor-pointer" onClick={() => setOpen(open === r.id ? null : r.id)}>
                  <TD className="font-medium">{fmt.title(r.agent)}</TD>
                  <TD>{r.account ? <Link href={`/accounts/${r.account.id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>{r.account.name}</Link> : <span className="text-fg-subtle">—</span>}</TD>
                  <TD className="text-xs text-fg-muted">{r.trigger ?? '—'}</TD>
                  <TD><Badge tone={r.status === 'succeeded' ? 'success' : r.status === 'failed' ? 'danger' : 'warning'}>{r.status}</Badge></TD>
                  <TD className="text-xs text-fg-muted">{r.model ?? '—'}</TD><TD className="tnum text-xs">{r.tokensIn + r.tokensOut ? `${fmt.num(r.tokensIn)} → ${fmt.num(r.tokensOut)}` : '—'}</TD><TD className="tnum text-xs">{r.durationMs} ms</TD><TD className="text-xs text-fg-subtle whitespace-nowrap">{fmt.ago(r.createdAt)}</TD>
                </TR>
                {open === r.id && <TR><TD colSpan={8} className="bg-surface-2/30"><div className="grid gap-3 py-2 lg:grid-cols-2">{r.error ? <pre className="col-span-2 whitespace-pre-wrap rounded bg-danger-soft/50 p-2 text-[11px] text-danger">{r.error}</pre> : null}<div><div className="mb-1 text-[10px] uppercase tracking-wide text-fg-subtle">Input</div><pre className="max-h-72 overflow-auto rounded bg-surface p-2 font-mono text-[11px]">{JSON.stringify(r.input, null, 2)}</pre></div><div><div className="mb-1 text-[10px] uppercase tracking-wide text-fg-subtle">Output</div><pre className="max-h-72 overflow-auto rounded bg-surface p-2 font-mono text-[11px]">{JSON.stringify(r.output, null, 2)}</pre></div></div></TD></TR>}
              </React.Fragment>
            ))}</TBody>
          </Table>
        )}
      </CardBody>
    </Card>
  )
}

function Recommendations() {
  const { data, isLoading } = useGet<Recommendation[]>(qk.recommendations, '/v1/agents/recommendations')
  const decide = useAction((v: { id: string; status: string }) => req(`/v1/agents/recommendations/${v.id}`, { method: 'POST', json: { status: v.status } }), { invalidate: [qk.recommendations, qk.home] })
  if (isLoading) return <Skeleton className="h-48" />
  if (!data?.length) return <Empty icon={<Sparkles />} title="No recommendations yet" description="The Optimization Agent runs weekly (Mondays) or on demand. It needs outreach data to find patterns." />
  return (
    <div className="space-y-2">{data.map((r) => (
      <Card key={r.id} className={cn(r.status !== 'pending' && 'opacity-70')}>
        <CardBody className="pt-3">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><Badge tone={r.impact === 'high' ? 'accent' : r.impact === 'medium' ? 'info' : 'muted'}>{r.impact ?? 'impact'}</Badge><Badge tone="outline">{r.kind}</Badge><span className="text-[13px] font-semibold">{r.title}</span><Badge tone={r.status === 'approved' || r.status === 'applied' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'} className="ml-auto">{r.status}</Badge></div>
              <p className="mt-2 text-xs"><span className="text-fg-subtle">Observation</span> · {r.observation}</p>
              <p className="mt-1 text-xs"><span className="text-fg-subtle">Recommendation</span> · {r.recommendation}</p>
              <p className="mt-1 text-[11px] text-fg-subtle">{fmt.ago(r.createdAt)}{typeof r.evidence?.confidence === 'number' ? ` · confidence ${fmt.pct(r.evidence.confidence as number, 0)}` : ''}</p>
            </div>
            {r.status === 'pending' && <div className="flex shrink-0 gap-1"><Button size="sm" variant="success" onClick={() => decide.mutate({ id: r.id, status: 'approved' })}><Check /> Approve</Button><Button size="sm" variant="ghost" onClick={() => decide.mutate({ id: r.id, status: 'rejected' })}><X /></Button></div>}
          </div>
        </CardBody>
      </Card>
    ))}</div>
  )
}

function Jobs() {
  const { data, isLoading } = useGet<{ ok: boolean; error?: string; queues: { name: string; queued: number; active: number; failed: number; total: number }[] }>(qk.jobs, '/v1/agents/jobs', { refetchInterval: 10_000 })
  const run = useAction((name: string) => req(`/v1/agents/jobs/${name}`, { method: 'POST', json: {} }), { success: 'Job queued', invalidate: [qk.jobs] })
  if (isLoading) return <Skeleton className="h-48" />
  return (
    <Card>
      <CardHeader title="Worker queues (pg-boss)" description={data?.ok ? 'Queues live in Postgres. Schedules: Manyreach sync every 15 min · LinkedIn drafts hourly · maintenance 03:00 · optimisation Mondays 06:00.' : `Queue unavailable: ${data?.error ?? 'unknown'}`} />
      <CardBody>
        <Table>
          <THead><TR><TH>Queue</TH><TH>Queued</TH><TH>Active</TH><TH>Failed</TH><TH>Total</TH><TH /></TR></THead>
          <TBody>{(data?.queues ?? []).map((q) => (
            <TR key={q.name}><TD className="font-mono text-xs">{q.name}</TD><TD className="tnum">{q.queued}</TD><TD className="tnum">{q.active}</TD><TD className={cn('tnum', q.failed && 'text-danger')}>{q.failed}</TD><TD className="tnum text-fg-muted">{q.total}</TD><TD>{['sync-manyreach', 'daily-maintenance', 'sequence-step', 'optimize'].includes(q.name) ? <Button size="xs" variant="ghost" onClick={() => run.mutate(q.name)}><Play /> Run now</Button> : null}</TD></TR>
          ))}</TBody>
        </Table>
      </CardBody>
    </Card>
  )
}
