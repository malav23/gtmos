'use client'
import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, Mail, Sparkles, Zap, Send, Star, Plus, Route, Check, Copy } from 'lucide-react'
import { Linkedin } from '@/components/ui/icons'
import { LineChart, Line, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { ErrorState } from '@/components/shell/page'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge, StateBadge } from '@/components/ui/badge'
import { Tabs, TabsLine, TabLine, TabsContent } from '@/components/ui/tabs'
import { Table, THead, TBody, TR, TH, TD, Empty, Skeleton } from '@/components/ui/table'
import { Score, Bar, Tip, Domain } from '@/components/ui/misc'
import { Textarea, Input, Field, NativeSelect } from '@/components/ui/input'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { AccountActionsMenu, EnrollDialog, ScoreStrip, TierBadge, useAccountActions } from '@/components/accounts/bits'
import { req } from '@/lib/api'
import { useGet, qk, useAction } from '@/lib/queries'
import { useCopy, useQueryFlag } from '@/lib/hooks'
import { fmt, STATE_TONE, cn } from '@/lib/utils'
import type { AccountDetail, Activity, Contact } from '@/lib/types'

export default function AccountPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const tabFlag = useQueryFlag('tab')
  const [tab, setTab] = React.useState('overview')
  React.useEffect(() => { if (tabFlag) setTab(tabFlag) }, [tabFlag])
  const { data: a, isLoading, error, refetch } = useGet<AccountDetail>(qk.account(id), `/v1/accounts/${id}`, { refetchInterval: 15_000 })
  const actions = useAccountActions(id)
  const [enroll, setEnroll] = React.useState(false)
  if (error) return <ErrorState error={error as Error} retry={refetch} />
  if (isLoading || !a) return <div className="space-y-3"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-24" /><Skeleton className="h-64" /></div>
  const s = a.score
  const preActivation = ['discovered', 'enriched', 'monitoring', 'nurture'].includes(a.state)
  return (
    <>
      <div className="mb-4 flex items-center gap-2 text-xs text-fg-muted"><button onClick={() => router.back()} className="inline-flex items-center gap-1 hover:text-fg"><ArrowLeft className="size-3.5" /> Back</button><span>/</span><Link href="/accounts" className="hover:text-fg">Accounts</Link></div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <img src={`https://www.google.com/s2/favicons?domain=${a.domain ?? 'example.com'}&sz=64`} alt="" className="mt-0.5 size-10 rounded-lg border border-border bg-surface object-contain p-1" />
          <div>
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-semibold tracking-tight">{a.name}</h1><StateBadge state={a.state} tones={STATE_TONE} /><TierBadge tier={a.tier} /></div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-fg-muted">
              {a.domain ? <a href={`https://${a.domain}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-fg"><Domain domain={a.domain} /><ExternalLink className="size-3" /></a> : null}
              {a.linkedinUrl ? <a href={a.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-fg"><Linkedin className="size-3.5" /> LinkedIn</a> : null}
              {a.industry ? <span>{a.industry}</span> : null}
              {a.employeeCount ? <span>{fmt.num(a.employeeCount)} employees</span> : null}
              {a.salesTeamSize ? <span>{a.salesTeamSize} sellers</span> : null}
              {[a.hqCity, a.hqState, a.hqCountry].filter(Boolean).length ? <span>{[a.hqCity, a.hqState, a.hqCountry].filter(Boolean).join(', ')}</span> : null}
              {a.fundingStage ? <Badge tone="outline">{a.fundingStage}</Badge> : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {preActivation ? <Button variant="accent" size="sm" loading={actions.activate.isPending} onClick={() => actions.activate.mutate('B')}><Zap /> Activate</Button> : null}
          {!preActivation && !a.salesHypothesis ? <Button variant="accent" size="sm" loading={actions.pipeline.isPending} onClick={() => actions.pipeline.mutate()}><Route /> Run pipeline</Button> : null}
          {a.strategy ? <Button variant="accent" size="sm" onClick={() => setEnroll(true)}><Send /> Enroll</Button> : null}
          <Button size="sm" loading={actions.research.isPending} onClick={() => actions.research.mutate()}><Sparkles /> {a.salesHypothesis ? 'Re-research' : 'Research'}</Button>
          <AccountActionsMenu account={a} size="icon" />
        </div>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto]">
        <Card><CardBody className="flex flex-wrap items-center gap-6 py-3">
          <ScoreStrip score={s} size="lg" />
          <div className="ml-auto flex items-center gap-4 text-xs text-fg-muted">
            <span>Velocity <b className={cn('tnum', (s?.velocity ?? 0) > 0 ? 'text-success' : (s?.velocity ?? 0) < 0 ? 'text-danger' : '')}>{(s?.velocity ?? 0) > 0 ? '+' : ''}{s?.velocity ?? 0}</b></span>
            <span>{a.signals.length} signals</span>
            <span>Enriched {fmt.ago(a.lastEnrichedAt)}</span>
            <span>Signals polled {fmt.ago(a.lastSignalPollAt)}</span>
          </div>
        </CardBody></Card>
        <Card className="min-w-[260px]"><CardBody className="py-3"><div className="mb-1 text-[10.5px] font-medium uppercase tracking-wide text-fg-subtle">Score trend (30d)</div><Sparkline data={a.scoreHistory} /></CardBody></Card>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-5">
        <TabsLine>
          <TabLine value="overview">Overview</TabLine>
          <TabLine value="people">People <Count n={a.contacts.length} /></TabLine>
          <TabLine value="signals">Signals <Count n={a.signals.length} /></TabLine>
          <TabLine value="activity">Activity</TabLine>
          <TabLine value="outreach">Outreach <Count n={a.enrollments.length} /></TabLine>
          <TabLine value="crm">CRM <Count n={a.opportunities.length + a.meetings.length + a.tasks.filter((t) => t.status === 'open').length} /></TabLine>
          <TabLine value="notes">Notes <Count n={a.notes.length} /></TabLine>
        </TabsLine>
        <TabsContent value="overview"><Overview a={a} onEnroll={() => setEnroll(true)} /></TabsContent>
        <TabsContent value="people"><People a={a} /></TabsContent>
        <TabsContent value="signals"><Signals a={a} /></TabsContent>
        <TabsContent value="activity"><Timeline accountId={a.id} /></TabsContent>
        <TabsContent value="outreach"><Outreach a={a} onEnroll={() => setEnroll(true)} /></TabsContent>
        <TabsContent value="crm"><Crm a={a} /></TabsContent>
        <TabsContent value="notes"><Notes a={a} /></TabsContent>
      </Tabs>
      <EnrollDialog open={enroll} onOpenChange={setEnroll} accountId={a.id} defaultContactId={a.strategy?.primary_contact_id ?? undefined} />
    </>
  )
}

const Count = ({ n }: { n: number }) => (n ? <span className="ml-1 rounded bg-surface-2 px-1 text-[10px] tnum text-fg-subtle">{n}</span> : null)

function Sparkline({ data }: { data: AccountDetail['scoreHistory'] }) {
  if (data.length < 2) return <p className="py-3 text-xs text-fg-subtle">Not enough history yet.</p>
  return (
    <div className="h-14 w-60">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data.map((d) => ({ ...d, t: fmt.date(d.snapshotDate) }))}>
          <XAxis dataKey="t" hide /><YAxis domain={[0, 100]} hide />
          <RTooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)' }} labelStyle={{ color: 'var(--fg-muted)' }} />
          <Line type="monotone" dataKey="opportunity" stroke="var(--accent)" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="timing" stroke="var(--warning)" strokeWidth={1} dot={false} strokeDasharray="3 3" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function Overview({ a, onEnroll }: { a: AccountDetail; onEnroll: () => void }) {
  const h = a.salesHypothesis
  const st = a.strategy
  const nba = a.nextBestAction
  const actions = useAccountActions(a.id)
  const primary = a.contacts.find((c) => c.isPrimary) ?? a.contacts[0]
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Card>
          <CardHeader title="Why now" description="Buying-window evidence" />
          <CardBody>
            {a.whyNow ? <p className="text-sm">{a.whyNow}</p> : <p className="text-xs text-fg-muted">No research yet. Run Research to generate a why-now and hypothesis from signals.</p>}
            {a.signals.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{a.signals.slice(0, 6).map((s) => <Badge key={s.id} tone={s.isNegative ? 'danger' : 'info'}>{s.title}</Badge>)}</div>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Sales hypothesis" description={h ? `${h.persona ?? ''} · confidence ${fmt.pct(h.confidence ?? 0, 0)}` : undefined} action={<Button size="xs" variant="ghost" loading={actions.research.isPending} onClick={() => actions.research.mutate()}><Sparkles /> {h ? 'Refresh' : 'Generate'}</Button>} />
          <CardBody>
            {!h ? <p className="text-xs text-fg-muted">Research Agent output appears here: likely problem, persona pain, KPI, objection, best angle, proof, CTA.</p> : (
              <dl className="grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
                <KV k="Likely business problem" v={h.problem_hypothesis} wide />
                <KV k="Persona pain" v={h.persona_pain} />
                <KV k="Likely KPI" v={h.likely_kpi} />
                <KV k="Best angle" v={h.best_angle} />
                <KV k="Proof point" v={h.proof_point} />
                <KV k="Likely objection" v={h.likely_objection} />
                <KV k="CTA" v={h.cta} />
              </dl>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Strategy" description={st ? `${st.channel_order.join(' → ')} · Tier ${st.tier}` : undefined} action={<Button size="xs" variant="ghost" loading={actions.strategy.isPending} onClick={() => actions.strategy.mutate()}><Sparkles /> {st ? 'Refresh' : 'Generate'}</Button>} />
          <CardBody>
            {!st ? <p className="text-xs text-fg-muted">Sales Strategy Agent decides primary/secondary persona, channel order, angle, proof, CTA and tier.</p> : (
              <dl className="grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
                <KV k="Primary persona" v={st.primary_persona} /><KV k="Secondary persona" v={st.secondary_persona ?? '—'} />
                <KV k="Angle" v={st.angle} /><KV k="Pain" v={st.pain} />
                <KV k="Personalization anchor" v={st.personalization_anchor} wide />
                <KV k="Proof" v={st.proof} /><KV k="CTA" v={st.cta} />
                <KV k="Rationale" v={st.rationale} wide />
              </dl>
            )}
          </CardBody>
        </Card>
      </div>
      <div className="space-y-4">
        <Card className={cn(nba && 'border-accent/40')}>
          <CardHeader title={<span className="flex items-center gap-1.5"><Zap className="size-3.5 text-accent" /> Next best action</span>} action={<Button size="xs" variant="ghost" loading={actions.nba.isPending} onClick={() => actions.nba.mutate()}>Refresh</Button>} />
          <CardBody>
            {!nba ? <p className="text-xs text-fg-muted">Every active account gets exactly one recommended action.</p> : (
              <>
                <div className="text-sm font-semibold">{fmt.title(nba.action)}{nba.contact_name ? <span className="text-fg-muted"> · {nba.contact_name}</span> : null}</div>
                <div className="mt-1 flex flex-wrap gap-1.5">{nba.channel ? <Badge tone="accent">{nba.channel}</Badge> : null}{nba.angle ? <Badge tone="outline">{nba.angle}</Badge> : null}{nba.due_in_hours != null ? <Badge tone="muted">in {nba.due_in_hours}h</Badge> : null}</div>
                <ul className="mt-3 space-y-1 text-xs text-fg-muted">{nba.reasons.map((r, i) => <li key={i} className="flex gap-1.5"><span className="mt-1.5 size-1 shrink-0 rounded-full bg-fg-subtle" />{r}</li>)}</ul>
                <div className="mt-3 flex gap-2">
                  {['send_email', 'linkedin_connect', 'linkedin_message', 'contact_another_persona'].includes(nba.action) && <Button size="sm" variant="accent" onClick={onEnroll}><Send /> Enroll</Button>}
                  {nba.action === 'book_meeting' && <Button size="sm" variant="accent" asChild><Link href={`/meetings?new=1&accountId=${a.id}`}>Book meeting</Link></Button>}
                  {nba.action === 'research_more' && <Button size="sm" onClick={() => actions.research.mutate()}>Research</Button>}
                </div>
              </>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Buying committee" action={<Button size="xs" variant="ghost" loading={actions.discover.isPending} onClick={() => actions.discover.mutate()}><Plus /> Discover</Button>} />
          <CardBody className="space-y-2">
            {a.contacts.length === 0 ? <p className="text-xs text-fg-muted">No contacts yet. Discover from Apollo based on ICP personas.</p> : a.contacts.slice(0, 6).map((c) => <ContactRow key={c.id} c={c} accountId={a.id} compact />)}
            {primary ? null : null}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Score breakdown" />
          <CardBody className="space-y-2">
            {(['fit', 'intent', 'timing', 'engagement', 'relationship'] as const).map((k) => (
              <div key={k}><div className="flex items-center justify-between text-xs"><span className="capitalize text-fg-muted">{k}</span><span className="tnum font-medium">{a.score?.[k] ?? 0}</span></div><Bar value={a.score?.[k] ?? 0} tone={k === 'fit' ? 'accent' : k === 'timing' ? 'warning' : k === 'intent' ? 'success' : 'muted'} className="mt-1" /></div>
            ))}
            <p className="pt-1 text-[11px] text-fg-subtle">Weights 35 / 25 / 20 / 10 / 10 · negative penalty −{a.score?.negativePenalty ?? 0}</p>
            {Array.isArray(a.score?.breakdown?.fit) && (
              <ul className="mt-2 space-y-0.5 text-[11px]">{(a.score!.breakdown!.fit as { criterion: string; matched: boolean; detail: string }[]).map((r, i) => <li key={i} className={cn('flex gap-1.5', r.matched ? 'text-fg-muted' : 'text-danger/80')}><span>{r.matched ? '✓' : '✗'}</span><span className="capitalize">{r.criterion.replace(/_/g, ' ')}</span><span className="truncate text-fg-subtle">— {r.detail}</span></li>)}</ul>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Firmographics" />
          <CardBody>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <KV k="Industry" v={a.industry ?? '—'} /><KV k="Employees" v={a.employeeCount ? fmt.num(a.employeeCount) : '—'} /><KV k="Revenue" v={a.revenueRange ?? '—'} /><KV k="Sales team" v={a.salesTeamSize?.toString() ?? '—'} /><KV k="Funding" v={a.fundingStage ?? '—'} /><KV k="Potential value" v={a.potentialValue ? fmt.money(a.potentialValue) : '—'} />
            </dl>
            {a.technologies && a.technologies.length > 0 && <div className="mt-3"><div className="mb-1 text-[10.5px] uppercase tracking-wide text-fg-subtle">Technologies</div><div className="flex flex-wrap gap-1">{a.technologies.slice(0, 18).map((t) => <Badge key={t} tone="outline">{t}</Badge>)}{a.technologies.length > 18 ? <Badge tone="muted">+{a.technologies.length - 18}</Badge> : null}</div></div>}
            {a.description ? <p className="mt-3 text-xs text-fg-muted">{a.description}</p> : null}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
function KV({ k, v, wide }: { k: string; v: React.ReactNode; wide?: boolean }) {
  return <div className={wide ? 'sm:col-span-2' : ''}><dt className="text-[10.5px] uppercase tracking-wide text-fg-subtle">{k}</dt><dd className="mt-0.5">{v ?? '—'}</dd></div>
}

const ROLE_TONE: Record<string, 'accent' | 'success' | 'warning' | 'info' | 'muted' | 'danger'> = { economic_buyer: 'accent', champion: 'success', operational_owner: 'info', user: 'muted', influencer: 'warning', technical_buyer: 'info', blocker: 'danger' }

function ContactRow({ c, accountId, compact }: { c: Contact; accountId: string; compact?: boolean }) {
  const inv = [qk.account(accountId), qk.contacts()]
  const patch = useAction((b: Record<string, unknown>) => req(`/v1/contacts/${c.id}`, { method: 'PATCH', json: b }), { invalidate: inv })
  const name = [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || 'Unknown'
  return (
    <div className="flex items-center gap-3 rounded-md px-1 py-1.5 row-hover">
      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-fg-muted">{fmt.initials(name)}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 truncate text-[13px]"><span className="font-medium">{name}</span>{c.isPrimary ? <Tip content="Primary contact"><Star className="size-3 fill-warning text-warning" /></Tip> : null}</div>
        <div className="truncate text-[11px] text-fg-muted">{c.title ?? '—'}</div>
      </div>
      {c.committeeRole ? <Badge tone={ROLE_TONE[c.committeeRole] ?? 'muted'}>{c.committeeRole.replace(/_/g, ' ')}</Badge> : null}
      {!compact && <span className="text-xs text-fg-muted">{c.persona ?? ''}</span>}
      <div className="flex items-center gap-1 text-fg-subtle">
        {c.email ? <Tip content={`${c.email} (${c.emailStatus ?? 'unknown'})`}><Mail className={cn('size-3.5', c.emailStatus === 'verified' ? 'text-success' : '')} /></Tip> : null}
        {c.linkedinUrl ? <a href={c.linkedinUrl} target="_blank" rel="noreferrer"><Linkedin className={cn('size-3.5 hover:text-fg', c.linkedinConnected && 'text-info')} /></a> : null}
      </div>
      {!compact && <Button size="xs" variant="ghost" onClick={() => patch.mutate({ isPrimary: true })} disabled={c.isPrimary}>Set primary</Button>}
    </div>
  )
}

function People({ a }: { a: AccountDetail }) {
  const actions = useAccountActions(a.id)
  const [open, setOpen] = React.useState(false)
  const [f, setF] = React.useState({ firstName: '', lastName: '', title: '', email: '', linkedinUrl: '' })
  const create = useAction(() => req('/v1/contacts', { method: 'POST', json: { accountId: a.id, ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) } }), { success: 'Contact added', invalidate: [qk.account(a.id), qk.contacts()], onSuccess: () => setOpen(false) })
  return (
    <Card>
      <CardHeader title="Buying committee" description="Who to contact first, who to multithread later." action={<div className="flex gap-2"><Button size="sm" onClick={() => setOpen(true)}><Plus /> Add</Button><Button size="sm" variant="accent" loading={actions.discover.isPending} onClick={() => actions.discover.mutate()}><Sparkles /> Discover via Apollo</Button></div>} />
      <CardBody>
        {a.contacts.length === 0 ? <Empty title="No contacts yet" description="Discover contacts from Apollo using the ICP personas, or add manually." /> : (
          <Table>
            <THead><TR><TH>Contact</TH><TH>Title</TH><TH>Persona</TH><TH>Role</TH><TH>Email</TH><TH>LinkedIn</TH><TH>State</TH><TH>Last contacted</TH><TH /></TR></THead>
            <TBody>
              {a.contacts.map((c) => <PeopleRow key={c.id} c={c} accountId={a.id} />)}
            </TBody>
          </Table>
        )}
      </CardBody>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Add contact">
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name"><Input value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></Field>
            <Field label="Last name"><Input value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></Field>
            <Field label="Title" className="col-span-2"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="VP Revenue Operations" /></Field>
            <Field label="Email"><Input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <Field label="LinkedIn URL"><Input value={f.linkedinUrl} onChange={(e) => setF({ ...f, linkedinUrl: e.target.value })} /></Field>
          </div>
          <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="accent" loading={create.isPending} onClick={() => create.mutate()}>Add</Button></div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
function PeopleRow({ c, accountId }: { c: Contact; accountId: string }) {
  const inv = [qk.account(accountId), qk.contacts()]
  const patch = useAction((b: Record<string, unknown>) => req(`/v1/contacts/${c.id}`, { method: 'PATCH', json: b }), { invalidate: inv })
  const suppress = useAction(() => req(`/v1/contacts/${c.id}/suppress`, { method: 'POST', json: { reason: 'manual' } }), { success: 'Contact suppressed', invalidate: inv })
  const name = [c.firstName, c.lastName].filter(Boolean).join(' ') || '—'
  return (
    <TR>
      <TD><div className="flex items-center gap-2"><span className="inline-flex size-6 items-center justify-center rounded-full bg-surface-2 text-[10px] font-semibold text-fg-muted">{fmt.initials(name)}</span><span className="font-medium">{name}</span>{c.isPrimary ? <Star className="size-3 fill-warning text-warning" /> : null}</div></TD>
      <TD className="max-w-[220px] truncate text-fg-muted">{c.title ?? '—'}</TD>
      <TD className="text-xs">{c.persona ?? '—'}</TD>
      <TD><NativeSelect value={c.committeeRole ?? ''} onChange={(e) => patch.mutate({ committeeRole: e.target.value || null })} className="h-7 w-40 text-xs"><option value="">—</option>{['economic_buyer', 'champion', 'operational_owner', 'user', 'influencer', 'technical_buyer', 'blocker'].map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}</NativeSelect></TD>
      <TD className="text-xs">{c.email ? <span className="inline-flex items-center gap-1"><span className={cn('size-1.5 rounded-full', c.emailStatus === 'verified' ? 'bg-success' : 'bg-fg-subtle')} />{c.email}</span> : <span className="text-fg-subtle">—</span>}</TD>
      <TD>{c.linkedinUrl ? <div className="flex items-center gap-2"><a href={c.linkedinUrl} target="_blank" rel="noreferrer" className="text-info hover:underline text-xs inline-flex items-center gap-1"><Linkedin className="size-3.5" /> Profile</a>{!c.linkedinConnected ? <Button size="xs" variant="ghost" onClick={() => patch.mutate({ linkedinConnected: true })}>Mark connected</Button> : <Badge tone="info">connected</Badge>}</div> : <span className="text-xs text-fg-subtle">—</span>}</TD>
      <TD><Badge tone={c.state === 'active' ? 'success' : 'danger'}>{c.state}</Badge></TD>
      <TD className="text-xs text-fg-subtle">{fmt.ago(c.lastContactedAt)}</TD>
      <TD><div className="flex justify-end gap-1">{!c.isPrimary && <Button size="xs" variant="ghost" onClick={() => patch.mutate({ isPrimary: true })}>Primary</Button>}<Button size="xs" variant="ghost" className="text-danger" onClick={() => suppress.mutate()}>Suppress</Button></div></TD>
    </TR>
  )
}

function Signals({ a }: { a: AccountDetail }) {
  const actions = useAccountActions(a.id)
  const [open, setOpen] = React.useState(false)
  const [f, setF] = React.useState({ type: 'pricing_page_visit', title: '', description: '', source: 'manual' })
  const { data: taxonomy } = useGet<string[]>(['taxonomy'], '/v1/signals/taxonomy', { staleTime: Infinity })
  const add = useAction(() => req(`/v1/accounts/${a.id}/signals`, { method: 'POST', json: { ...f, title: f.title || f.type.replace(/_/g, ' ') } }), { success: 'Signal added', invalidate: [qk.account(a.id), qk.signals(), qk.home], onSuccess: () => setOpen(false) })
  return (
    <Card>
      <CardHeader title="Signals" description="effective = strength × relevance × confidence × recency decay" action={<div className="flex gap-2"><Button size="sm" onClick={() => setOpen(true)}><Plus /> Log signal</Button><Button size="sm" variant="accent" loading={actions.poll.isPending} onClick={() => actions.poll.mutate()}><Sparkles /> Poll Apollo</Button></div>} />
      <CardBody>
        {a.signals.length === 0 ? <Empty title="No signals yet" description="Poll Apollo for news and job postings, or log first-party intent manually." /> : (
          <Table>
            <THead><TR><TH>Signal</TH><TH>Category</TH><TH>Source</TH><TH>Strength</TH><TH>Relevance</TH><TH>Confidence</TH><TH>Impact</TH><TH>Detected</TH><TH>Expires</TH></TR></THead>
            <TBody>{a.signals.map((s) => (
              <TR key={s.id}>
                <TD><div className="font-medium">{s.title}</div>{s.description ? <div className="max-w-md truncate text-xs text-fg-muted">{s.description}</div> : null}{typeof s.metadata?.url === 'string' ? <a href={s.metadata.url} target="_blank" rel="noreferrer" className="text-[11px] text-accent hover:underline">source ↗</a> : null}</TD>
                <TD><Badge tone={s.isNegative ? 'danger' : s.category === 'first_party_intent' ? 'success' : s.category === 'engagement' ? 'accent' : 'info'}>{s.type.replace(/_/g, ' ')}</Badge></TD>
                <TD className="text-xs text-fg-muted">{s.source}</TD>
                <TD className="tnum text-xs">{s.strength.toFixed(2)}</TD><TD className="tnum text-xs">{s.relevance.toFixed(2)}</TD><TD className="tnum text-xs">{s.confidence.toFixed(2)}</TD>
                <TD><span className={cn('tnum font-semibold', s.scoreImpact < 0 ? 'text-danger' : 'text-success')}>{s.scoreImpact > 0 ? '+' : ''}{s.scoreImpact}</span></TD>
                <TD className="text-xs text-fg-subtle whitespace-nowrap">{fmt.date(s.detectedAt)}</TD><TD className="text-xs text-fg-subtle whitespace-nowrap">{fmt.date(s.expiresAt)}</TD>
              </TR>
            ))}</TBody>
          </Table>
        )}
      </CardBody>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Log a signal" description="First-party intent, relationship, or anything you learned.">
          <div className="space-y-3">
            <Field label="Type"><NativeSelect value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{(taxonomy ?? []).map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}</NativeSelect></Field>
            <Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Visited pricing page twice" /></Field>
            <Field label="Details"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          </div>
          <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="accent" loading={add.isPending} onClick={() => add.mutate()}>Add signal</Button></div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

const ACT_ICON: Record<string, string> = { email_sent: '✉️', email_replied: '💬', linkedin_replied: '💬', linkedin_connected: '🤝', signal_detected: '📡', account_activated: '⚡', meeting_booked: '📅', opportunity_created: '💰', score_changed: '📈', research_completed: '🔎', strategy_completed: '🧭', message_qa: '🛡️', enrolled: '🚀', contact_discovered: '👤', account_sourced: '🏢', account_enriched: '✨', note_added: '📝', state_changed: '➡️', reply_classified: '🏷️', task_created: '☑️', task_completed: '✅', suppressed: '⛔', sequence_stopped: '⏹️', email_opened: '👁️', email_clicked: '🔗', email_bounced: '↩️', linkedin_connect_sent: '🔗', linkedin_message_sent: '💼', meeting_qualified: '🎯', opportunity_stage_changed: '📊' }

export function Timeline({ accountId, limit }: { accountId: string; limit?: number }) {
  const { data, isLoading } = useGet<Activity[]>(qk.timeline(accountId), `/v1/accounts/${accountId}/timeline`)
  if (isLoading) return <Skeleton className="h-40" />
  const items = (data ?? []).slice(0, limit)
  if (!items.length) return <Empty title="No activity yet" />
  let lastDay = ''
  return (
    <Card><CardBody className="pt-3">
      <ol className="relative ml-2 border-l border-border pl-5">
        {items.map((x) => {
          const day = new Date(x.occurredAt).toDateString()
          const showDay = day !== lastDay
          lastDay = day
          return (
            <li key={x.id} className="relative pb-4">
              {showDay && <div className="-ml-5 mb-2 text-[10.5px] font-medium uppercase tracking-wide text-fg-subtle">{fmt.date(x.occurredAt).replace(/ \d\d:\d\d$/, '')}</div>}
              <span className="absolute -left-[27px] top-0.5 flex size-4 items-center justify-center rounded-full bg-surface text-[10px] ring-4 ring-bg">{ACT_ICON[x.type] ?? '•'}</span>
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="text-[13px]">{x.title}{x.contact ? <span className="text-fg-muted"> · {[x.contact.firstName, x.contact.lastName].filter(Boolean).join(' ')}</span> : null}</div>{x.description ? <div className="mt-0.5 line-clamp-2 text-xs text-fg-muted">{x.description}</div> : null}</div><span className="shrink-0 text-[11px] text-fg-subtle tnum">{new Date(x.occurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
            </li>
          )
        })}
      </ol>
    </CardBody></Card>
  )
}

function Outreach({ a, onEnroll }: { a: AccountDetail; onEnroll: () => void }) {
  const inv = [qk.account(a.id), qk.enrollments(), qk.tasks(), qk.home]
  const approve = useAction((id: string) => req(`/v1/enrollments/${id}/approve`, { method: 'POST' }), { success: 'Approved and pushed', invalidate: inv })
  const reject = useAction((id: string) => req(`/v1/enrollments/${id}/reject`, { method: 'POST', json: { reason: 'rejected by operator' } }), { success: 'Rejected', invalidate: inv })
  const stop = useAction((id: string) => req(`/v1/enrollments/${id}/stop`, { method: 'POST', json: { reason: 'stopped by operator' } }), { success: 'Stopped', invalidate: inv })
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button variant="accent" size="sm" onClick={onEnroll}><Send /> Enroll contact</Button></div>
      {a.enrollments.length === 0 ? <Empty title="No outreach yet" description="Enroll a contact into a campaign. Drafts are QA'd before anything reaches Manyreach." /> : a.enrollments.map((e) => (
        <Card key={e.id}>
          <CardHeader title={<span className="flex items-center gap-2">{e.campaign.name}<Badge tone={e.status === 'active' ? 'success' : e.status === 'qa' ? 'warning' : e.status === 'rejected' || e.status === 'stopped' ? 'danger' : 'muted'}>{e.status}</Badge><Badge tone="outline">Tier {e.tier}</Badge></span>} description={`${fmt.name(e.contact)} · ${e.contact.title ?? ''} · ${e.enrolledAt ? `enrolled ${fmt.ago(e.enrolledAt)}` : `created ${fmt.ago(e.createdAt)}`}${e.stopReason ? ` · ${e.stopReason}` : ''}`}
            action={<div className="flex gap-1">{e.status === 'qa' && <><Button size="xs" variant="success" loading={approve.isPending} onClick={() => approve.mutate(e.id)}><Check /> Approve & send</Button><Button size="xs" variant="ghost" onClick={() => reject.mutate(e.id)}>Reject</Button></>}{['active', 'paused'].includes(e.status) && <Button size="xs" variant="ghost" className="text-danger" onClick={() => stop.mutate(e.id)}>Stop</Button>}</div>} />
          <CardBody className="space-y-2">
            {e.messages.sort((x, y) => x.stepPosition - y.stepPosition).map((m) => <MessageCard key={m.id} m={m} editable={e.status === 'qa'} accountId={a.id} />)}
          </CardBody>
        </Card>
      ))}
    </div>
  )
}
export function MessageCard({ m, editable, accountId }: { m: AccountDetail['enrollments'][number]['messages'][number]; editable?: boolean; accountId: string }) {
  const { copied, copy } = useCopy()
  const [edit, setEdit] = React.useState(false)
  const [subject, setSubject] = React.useState(m.subject ?? '')
  const [body, setBody] = React.useState(m.body)
  const save = useAction(() => req(`/v1/messages/${m.id}`, { method: 'PATCH', json: { subject: subject || null, body } }), { success: 'Saved', invalidate: [qk.account(accountId), qk.enrollments(), qk.tasks()], onSuccess: () => setEdit(false) })
  const v = m.qaVerdict
  return (
    <div className="rounded-lg border border-border bg-surface-2/40 p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <Badge tone="outline">{m.channel} · step {m.stepPosition}</Badge>
        <Badge tone={m.status === 'sent' || m.status === 'queued' ? 'success' : m.status === 'rejected' ? 'danger' : 'muted'}>{m.status}</Badge>
        {v ? <Badge tone={v === 'approve' ? 'success' : v === 'human_review' ? 'warning' : 'danger'}>QA: {v.replace('_', ' ')}</Badge> : null}
        {m.variant?.angle ? <span className="text-fg-subtle">angle: {m.variant.angle}</span> : null}
        <span className="ml-auto flex gap-1"><Button size="xs" variant="ghost" onClick={() => copy(`${m.subject ? m.subject + '\n\n' : ''}${m.body}`)}>{copied ? <Check /> : <Copy />} Copy</Button>{editable && <Button size="xs" variant="ghost" onClick={() => setEdit(!edit)}>{edit ? 'Cancel' : 'Edit'}</Button>}</span>
      </div>
      {edit ? (
        <div className="space-y-2">{m.channel === 'email' && <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" />}<Textarea value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[120px]" /><div className="flex justify-end"><Button size="sm" variant="accent" loading={save.isPending} onClick={() => save.mutate()}>Save</Button></div></div>
      ) : (
        <>{m.subject ? <div className="mb-1 text-[13px] font-medium">{m.subject}</div> : null}<p className="whitespace-pre-wrap text-[13px] leading-relaxed text-fg">{m.body}</p></>
      )}
      {m.qaResult && m.qaResult.issues.length > 0 && <ul className="mt-2 space-y-0.5 text-[11px] text-fg-muted">{m.qaResult.issues.map((i, k) => <li key={k}><span className={cn('font-medium', i.severity === 'high' ? 'text-danger' : i.severity === 'medium' ? 'text-warning' : '')}>{i.code}</span>: {i.detail}</li>)}</ul>}
    </div>
  )
}

function Crm({ a }: { a: AccountDetail }) {
  const inv = [qk.account(a.id), qk.tasks(), qk.meetings, qk.opportunities, qk.home]
  const doneTask = useAction((id: string) => req(`/v1/tasks/${id}`, { method: 'PATCH', json: { status: 'done' } }), { invalidate: inv })
  const [meet, setMeet] = React.useState(false)
  const [opp, setOpp] = React.useState(false)
  const [mf, setMf] = React.useState({ title: 'Discovery call', scheduledAt: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16), contactId: a.contacts.find((c) => c.isPrimary)?.id ?? '', estimatedValue: '' })
  const [of, setOf] = React.useState({ name: `${a.name} — new opportunity`, value: '' })
  const createMeeting = useAction(() => req('/v1/meetings', { method: 'POST', json: { accountId: a.id, title: mf.title, scheduledAt: new Date(mf.scheduledAt).toISOString(), contactId: mf.contactId || undefined, estimatedValue: mf.estimatedValue ? Number(mf.estimatedValue) : undefined } }), { success: 'Meeting booked', invalidate: inv, onSuccess: () => setMeet(false) })
  const createOpp = useAction(() => req('/v1/opportunities', { method: 'POST', json: { accountId: a.id, name: of.name, value: of.value ? Number(of.value) : 0 } }), { success: 'Opportunity created', invalidate: inv, onSuccess: () => setOpp(false) })
  const open = a.tasks.filter((t) => t.status === 'open')
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Opportunities" action={<Button size="xs" onClick={() => setOpp(true)}><Plus /> New</Button>} />
        <CardBody className="space-y-2">{a.opportunities.length === 0 ? <p className="text-xs text-fg-muted">None yet — qualify a meeting to create one.</p> : a.opportunities.map((o) => <Link key={o.id} href="/pipeline" className="flex items-center justify-between rounded-md border border-border p-2.5 row-hover"><div><div className="text-[13px] font-medium">{o.name}</div><div className="text-xs text-fg-muted">{fmt.title(o.stage)} · {o.probability}%</div></div><div className="text-sm font-semibold tnum">{fmt.money(o.value)}</div></Link>)}</CardBody>
      </Card>
      <Card>
        <CardHeader title="Meetings" action={<Button size="xs" onClick={() => setMeet(true)}><Plus /> Book</Button>} />
        <CardBody className="space-y-2">{a.meetings.length === 0 ? <p className="text-xs text-fg-muted">No meetings yet.</p> : a.meetings.map((m) => <Link key={m.id} href="/meetings" className="flex items-center justify-between rounded-md border border-border p-2.5 row-hover"><div><div className="text-[13px] font-medium">{m.title}</div><div className="text-xs text-fg-muted">{fmt.dateTime(m.scheduledAt)} · {m.status}{m.qualified != null ? ` · ${m.qualified ? 'qualified' : 'not qualified'}` : ''}</div></div>{m.estimatedValue ? <div className="text-sm tnum">{fmt.money(m.estimatedValue)}</div> : null}</Link>)}</CardBody>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader title="Open tasks" description={`${open.length} open · ${a.tasks.length - open.length} done`} />
        <CardBody>{open.length === 0 ? <p className="text-xs text-fg-muted">No open tasks.</p> : <div className="divide-y divide-border/60">{open.map((t) => <div key={t.id} className="flex items-center gap-3 py-2"><Button size="icon-sm" variant="ghost" onClick={() => doneTask.mutate(t.id)}><Check /></Button><Badge tone={t.priority === 'urgent' ? 'danger' : t.priority === 'high' ? 'warning' : 'muted'}>{t.priority}</Badge><div className="min-w-0 flex-1"><div className="truncate text-[13px]">{t.title}</div>{t.description ? <div className="truncate text-xs text-fg-muted">{t.description}</div> : null}</div><span className="text-[11px] text-fg-subtle">{fmt.date(t.dueAt)}</span></div>)}</div>}</CardBody>
      </Card>
      <Dialog open={meet} onOpenChange={setMeet}><DialogContent title="Book meeting"><div className="space-y-3"><Field label="Title"><Input value={mf.title} onChange={(e) => setMf({ ...mf, title: e.target.value })} /></Field><Field label="When"><Input type="datetime-local" value={mf.scheduledAt} onChange={(e) => setMf({ ...mf, scheduledAt: e.target.value })} /></Field><Field label="Contact"><NativeSelect value={mf.contactId} onChange={(e) => setMf({ ...mf, contactId: e.target.value })}><option value="">—</option>{a.contacts.map((c) => <option key={c.id} value={c.id}>{fmt.name(c)} — {c.title}</option>)}</NativeSelect></Field><Field label="Estimated value ($)"><Input type="number" value={mf.estimatedValue} onChange={(e) => setMf({ ...mf, estimatedValue: e.target.value })} /></Field></div><div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setMeet(false)}>Cancel</Button><Button variant="accent" loading={createMeeting.isPending} onClick={() => createMeeting.mutate()}>Book</Button></div></DialogContent></Dialog>
      <Dialog open={opp} onOpenChange={setOpp}><DialogContent title="New opportunity"><div className="space-y-3"><Field label="Name"><Input value={of.name} onChange={(e) => setOf({ ...of, name: e.target.value })} /></Field><Field label="Value ($)"><Input type="number" value={of.value} onChange={(e) => setOf({ ...of, value: e.target.value })} /></Field></div><div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpp(false)}>Cancel</Button><Button variant="accent" loading={createOpp.isPending} onClick={() => createOpp.mutate()}>Create</Button></div></DialogContent></Dialog>
    </div>
  )
}

function Notes({ a }: { a: AccountDetail }) {
  const [body, setBody] = React.useState('')
  const add = useAction(() => req(`/v1/accounts/${a.id}/notes`, { method: 'POST', json: { body } }), { success: 'Note added', invalidate: [qk.account(a.id), qk.timeline(a.id)], onSuccess: () => setBody('') })
  return (
    <Card>
      <CardHeader title="Notes" description="Account memory — visible to agents as context in future versions." />
      <CardBody className="space-y-3">
        <div className="flex gap-2"><Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="What did you learn?" className="min-h-[60px]" /><Button variant="accent" className="self-end" disabled={!body.trim()} loading={add.isPending} onClick={() => add.mutate()}>Add</Button></div>
        {a.notes.map((n) => <div key={n.id} className="rounded-md border border-border p-3"><p className="whitespace-pre-wrap text-[13px]">{n.body}</p><p className="mt-1 text-[11px] text-fg-subtle">{fmt.dateTime(n.createdAt)}</p></div>)}
      </CardBody>
    </Card>
  )
}
