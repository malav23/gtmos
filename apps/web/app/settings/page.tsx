'use client'
import * as React from 'react'
import { Settings as SettingsIcon, Save, Plus, Trash2, CheckCircle2, XCircle, AlertCircle } from 'lucide-react'
import { PageHeader, ErrorState } from '@/components/shell/page'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Field, Input, Textarea, NativeSelect } from '@/components/ui/input'
import { Switch } from '@/components/ui/misc'
import { Table, THead, TBody, TR, TH, TD, Empty, Skeleton } from '@/components/ui/table'
import { req, API_URL } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { fmt, cn } from '@/lib/utils'
import type { Settings, IntegrationStatus } from '@/lib/types'

export default function SettingsPage() {
  const { data, isLoading, error, refetch } = useGet<{ settings: Settings; integrations: IntegrationStatus }>(qk.settings, '/v1/settings', { staleTime: 60_000 })
  if (error) return <ErrorState error={error as Error} retry={refetch} />
  return (
    <>
      <PageHeader title="Settings" description="Integrations, offer context for agents, guardrails and scoring." />
      {isLoading || !data ? <Skeleton className="h-64" /> : (
        <Tabs defaultValue="integrations">
          <TabsList><TabsTrigger value="integrations">Integrations</TabsTrigger><TabsTrigger value="offer">Offer & sender</TabsTrigger><TabsTrigger value="policies">Guardrails</TabsTrigger><TabsTrigger value="scoring">Scoring</TabsTrigger><TabsTrigger value="suppressions">Suppressions</TabsTrigger><TabsTrigger value="logs">Integration logs</TabsTrigger></TabsList>
          <TabsContent value="integrations"><Integrations s={data.integrations} /></TabsContent>
          <TabsContent value="offer"><OfferForm s={data.settings} /></TabsContent>
          <TabsContent value="policies"><PoliciesForm s={data.settings} /></TabsContent>
          <TabsContent value="scoring"><ScoringForm s={data.settings} /></TabsContent>
          <TabsContent value="suppressions"><Suppressions /></TabsContent>
          <TabsContent value="logs"><Logs /></TabsContent>
        </Tabs>
      )}
    </>
  )
}

function StatusIcon({ ok }: { ok: boolean | null }) {
  return ok === true ? <CheckCircle2 className="size-4 text-success" /> : ok === false ? <XCircle className="size-4 text-danger" /> : <AlertCircle className="size-4 text-fg-subtle" />
}
function Integrations({ s }: { s: IntegrationStatus }) {
  const rows = [
    { name: 'Apollo', desc: 'Company & contact discovery, enrichment, job postings, news → signals.', key: s.apollo.key, ok: s.apollo.configured ? s.apollo.ok : null, detail: s.apollo.configured ? s.apollo.detail : 'Set APOLLO_API_KEY in .env.local', env: 'APOLLO_API_KEY' },
    { name: 'Manyreach', desc: 'Email execution layer: campaigns, prospects, senders, replies. Auth via apikey query param.', key: s.manyreach.key, ok: s.manyreach.configured ? s.manyreach.ok : null, detail: s.manyreach.configured ? s.manyreach.detail : 'Set MANYREACH_API_KEY in .env.local', env: 'MANYREACH_API_KEY' },
    { name: 'Claude (Anthropic)', desc: `Agent layer · model ${s.anthropic.model}`, key: s.anthropic.key, ok: s.anthropic.configured ? true : null, detail: s.anthropic.configured ? 'Key present' : 'Set ANTHROPIC_API_KEY in .env.local', env: 'ANTHROPIC_API_KEY' },
    { name: 'Postgres', desc: 'Core state, CRM and job queue (pg-boss).', key: s.database.url, ok: s.database.ok, detail: 'Connected', env: 'DATABASE_URL' },
  ]
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Connections" description="Credentials live in environment variables only and are shown masked. Rotate a key by editing .env.local and restarting the API." />
        <CardBody className="divide-y divide-border/60">
          {rows.map((r) => (
            <div key={r.name} className="flex items-start gap-3 py-3">
              <StatusIcon ok={r.ok} />
              <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="font-medium">{r.name}</span><code className="rounded bg-surface-2 px-1.5 font-mono text-[11px] text-fg-muted">{r.env}</code>{r.key ? <code className="font-mono text-[11px] text-fg-subtle">{r.key}</code> : null}</div><p className="mt-0.5 text-xs text-fg-muted">{r.desc}</p><p className={cn('mt-0.5 text-xs', r.ok === false ? 'text-danger' : 'text-fg-subtle')}>{r.detail}</p></div>
            </div>
          ))}
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Webhooks" description="Point Manyreach and your website at these endpoints. Set MANYREACH_WEBHOOK_SECRET to require an HMAC signature." />
        <CardBody className="space-y-2 text-xs">
          <div><div className="text-fg-subtle">Manyreach reply / bounce / open events</div><code className="block rounded bg-surface-2 px-2 py-1 font-mono">{API_URL}/webhooks/manyreach</code></div>
          <div><div className="text-fg-subtle">First-party intent (website visits, pricing page, demo request)</div><code className="block rounded bg-surface-2 px-2 py-1 font-mono">POST {API_URL}/webhooks/intent {'{ "domain": "acme.com", "type": "pricing_page_visit", "url": "/pricing" }'}</code></div>
        </CardBody>
      </Card>
    </div>
  )
}

function OfferForm({ s }: { s: Settings }) {
  const [o, setO] = React.useState(s.offer)
  const save = useAction(() => req('/v1/settings', { method: 'PATCH', json: { offer: o } }), { success: 'Saved', invalidate: [qk.settings] })
  return (
    <Card>
      <CardHeader title="Offer & sender" description="Agents ground every hypothesis and message in this. No proof point → no claims." action={<Button size="sm" variant="accent" loading={save.isPending} onClick={() => save.mutate()}><Save /> Save</Button>} />
      <CardBody className="grid gap-3 sm:grid-cols-2">
        <Field label="Product"><Input value={o.product} onChange={(e) => setO({ ...o, product: e.target.value })} /></Field>
        <Field label="Company"><Input value={o.company} onChange={(e) => setO({ ...o, company: e.target.value })} /></Field>
        <Field label="Sender name"><Input value={o.senderName} onChange={(e) => setO({ ...o, senderName: e.target.value })} /></Field>
        <Field label="Sender title"><Input value={o.senderTitle} onChange={(e) => setO({ ...o, senderTitle: e.target.value })} /></Field>
        <Field label="Value proposition" className="sm:col-span-2"><Textarea value={o.valueProposition} onChange={(e) => setO({ ...o, valueProposition: e.target.value })} /></Field>
        <Field label="Proof points (one per line)" hint="Customer outcomes, numbers you can defend. Messaging may only cite these."><Textarea value={o.proofPoints.join('\n')} onChange={(e) => setO({ ...o, proofPoints: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} className="min-h-[100px]" /></Field>
        <Field label="Competitors (one per line)" hint="Detected in account tech stacks → competitor_installed signal."><Textarea value={o.competitors.join('\n')} onChange={(e) => setO({ ...o, competitors: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} className="min-h-[100px]" /></Field>
      </CardBody>
    </Card>
  )
}

function PoliciesForm({ s }: { s: Settings }) {
  const [p, setP] = React.useState(s.policies)
  const [l, setL] = React.useState(s.pressureLimits)
  const [a, setA] = React.useState(s.apollo)
  const save = useAction(() => req('/v1/settings', { method: 'PATCH', json: { policies: p, pressureLimits: l, apollo: a } }), { success: 'Saved', invalidate: [qk.settings] })
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button size="sm" variant="accent" loading={save.isPending} onClick={() => save.mutate()}><Save /> Save all</Button></div>
      <Card>
        <CardHeader title="Human handoff" description="What runs autonomously vs. waits for you." />
        <CardBody className="space-y-3">
          <Row label="Auto-enroll Tier B accounts after activation" hint="Off = the pipeline creates a review task instead of enrolling."><Switch checked={p.autoEnroll} onCheckedChange={(v) => setP({ ...p, autoEnroll: v })} /></Row>
          <Row label="Tier A messages always require human review"><Switch checked={p.requireHumanReviewTierA} onCheckedChange={(v) => setP({ ...p, requireHumanReviewTierA: v })} /></Row>
          <Row label="Generate all email follow-ups at enrollment" hint="Off = only Email 1 is drafted; Manyreach's own follow-up steps handle the rest."><Switch checked={p.generateFollowUps} onCheckedChange={(v) => setP({ ...p, generateFollowUps: v })} /></Row>
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Max email words"><Input type="number" value={p.maxEmailWords} onChange={(e) => setP({ ...p, maxEmailWords: Number(e.target.value) })} /></Field><Field label="Max LinkedIn characters"><Input type="number" value={p.maxLinkedInChars} onChange={(e) => setP({ ...p, maxLinkedInChars: Number(e.target.value) })} /></Field></div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Contact pressure" description="Hard limits enforced by QA before any send." />
        <CardBody className="grid gap-3 sm:grid-cols-4">
          <Field label="Per person: max touches"><Input type="number" value={l.perContactTouches} onChange={(e) => setL({ ...l, perContactTouches: Number(e.target.value) })} /></Field><Field label="…per days"><Input type="number" value={l.perContactWindowDays} onChange={(e) => setL({ ...l, perContactWindowDays: Number(e.target.value) })} /></Field>
          <Field label="Per account: max touches"><Input type="number" value={l.perAccountTouches} onChange={(e) => setL({ ...l, perAccountTouches: Number(e.target.value) })} /></Field><Field label="…per days"><Input type="number" value={l.perAccountWindowDays} onChange={(e) => setL({ ...l, perAccountWindowDays: Number(e.target.value) })} /></Field>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Apollo budget" description="Nightly signal polling costs ~2 credits per account. Enrichment 1 credit, contact reveal 1–9." />
        <CardBody className="grid gap-3 sm:grid-cols-2">
          <Field label="Daily credit budget"><Input type="number" value={a.dailyCreditBudget} onChange={(e) => setA({ ...a, dailyCreditBudget: Number(e.target.value) })} /></Field>
          <Row label="Nightly signal polling"><Switch checked={a.signalPollEnabled} onCheckedChange={(v) => setA({ ...a, signalPollEnabled: v })} /></Row>
        </CardBody>
      </Card>
    </div>
  )
}
function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-4"><div><div className="text-[13px]">{label}</div>{hint ? <div className="text-[11px] text-fg-subtle">{hint}</div> : null}</div>{children}</div>
}

function ScoringForm({ s }: { s: Settings }) {
  const [w, setW] = React.useState(s.scoreWeights)
  const total = Object.values(w).reduce((a, b) => a + b, 0)
  const save = useAction(() => req('/v1/settings', { method: 'PATCH', json: { scoreWeights: w } }), { success: 'Saved — rescore accounts to apply', invalidate: [qk.settings] })
  return (
    <Card>
      <CardHeader title="Opportunity score weights" description={`Fit + Intent + Timing + Engagement + Relationship. Currently sums to ${Math.round(total * 100)}%.`} action={<Button size="sm" variant="accent" disabled={Math.abs(total - 1) > 0.001} loading={save.isPending} onClick={() => save.mutate()}><Save /> Save</Button>} />
      <CardBody className="grid gap-3 sm:grid-cols-5">
        {(['fit', 'intent', 'timing', 'engagement', 'relationship'] as const).map((k) => <Field key={k} label={`${fmt.title(k)} %`}><Input type="number" min={0} max={100} value={Math.round((w[k] ?? 0) * 100)} onChange={(e) => setW({ ...w, [k]: Number(e.target.value) / 100 })} /></Field>)}
      </CardBody>
    </Card>
  )
}

function Suppressions() {
  const { data, isLoading } = useGet<{ id: string; scope: string; value: string; reason: string; createdAt: string }[]>(qk.suppressions, '/v1/settings/suppressions')
  const [f, setF] = React.useState({ scope: 'domain', value: '', reason: 'manual' })
  const add = useAction(() => req('/v1/settings/suppressions', { method: 'POST', json: f }), { success: 'Added', invalidate: [qk.suppressions], onSuccess: () => setF({ ...f, value: '' }) })
  const del = useAction((id: string) => req(`/v1/settings/suppressions/${id}`, { method: 'DELETE' }), { invalidate: [qk.suppressions] })
  return (
    <Card>
      <CardHeader title="Suppression list" description="Emails, domains, contacts and accounts that must never be contacted. Unsubscribes and bounces land here automatically." />
      <CardBody className="space-y-3">
        <div className="flex items-end gap-2"><Field label="Scope"><NativeSelect value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value })} className="w-28"><option value="domain">domain</option><option value="email">email</option></NativeSelect></Field><Field label="Value" className="flex-1"><Input value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} placeholder="competitor.com or person@acme.com" /></Field><Field label="Reason"><Input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} className="w-40" /></Field><Button variant="accent" disabled={!f.value.trim()} loading={add.isPending} onClick={() => add.mutate()}><Plus /> Add</Button></div>
        {isLoading ? <Skeleton className="h-24" /> : !data?.length ? <Empty title="No suppressions" /> : (
          <Table><THead><TR><TH>Scope</TH><TH>Value</TH><TH>Reason</TH><TH>Added</TH><TH /></TR></THead><TBody>{data.map((x) => <TR key={x.id}><TD><Badge tone="outline">{x.scope}</Badge></TD><TD className="font-mono text-xs">{x.value}</TD><TD className="text-xs text-fg-muted">{x.reason}</TD><TD className="text-xs text-fg-subtle">{fmt.ago(x.createdAt)}</TD><TD><Button size="icon-sm" variant="ghost" onClick={() => del.mutate(x.id)}><Trash2 /></Button></TD></TR>)}</TBody></Table>
        )}
      </CardBody>
    </Card>
  )
}

function Logs() {
  const [provider, setProvider] = React.useState('')
  const { data, isLoading } = useGet<{ id: string; provider: string; operation: string; responseStatus: number | null; responseSummary: string | null; creditsEstimate: number; durationMs: number; error: string | null; createdAt: string }[]>(qk.integrationLogs(provider), `/v1/settings/integration-logs?limit=100${provider ? `&provider=${provider}` : ''}`, { refetchInterval: 15_000 })
  return (
    <Card>
      <CardHeader title="Integration logs" description="Every outbound API call with status, latency and estimated credit cost. Secrets are redacted." action={<NativeSelect value={provider} onChange={(e) => setProvider(e.target.value)} className="w-36"><option value="">All providers</option><option value="apollo">Apollo</option><option value="manyreach">Manyreach</option></NativeSelect>} />
      <CardBody>
        {isLoading ? <Skeleton className="h-48" /> : !data?.length ? <Empty title="No calls yet" /> : (
          <Table><THead><TR><TH>Provider</TH><TH>Operation</TH><TH>Status</TH><TH>Credits</TH><TH>Latency</TH><TH>Summary</TH><TH>When</TH></TR></THead>
            <TBody>{data.map((l) => <TR key={l.id}><TD><Badge tone="outline">{l.provider}</Badge></TD><TD className="font-mono text-xs">{l.operation}</TD><TD><span className={cn('tnum text-xs font-medium', (l.responseStatus ?? 0) >= 400 || l.error ? 'text-danger' : 'text-success')}>{l.responseStatus ?? 'ERR'}</span></TD><TD className="tnum text-xs">{l.creditsEstimate || '—'}</TD><TD className="tnum text-xs">{l.durationMs} ms</TD><TD className="max-w-md truncate text-xs text-fg-muted">{l.error ?? l.responseSummary ?? ''}</TD><TD className="text-xs text-fg-subtle whitespace-nowrap">{fmt.ago(l.createdAt)}</TD></TR>)}</TBody>
          </Table>
        )}
      </CardBody>
    </Card>
  )
}
export const _i = SettingsIcon
