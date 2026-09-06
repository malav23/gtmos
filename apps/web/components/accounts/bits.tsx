'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MoreHorizontal, Zap, Sparkles, Radio, Users, Search, Route, Send, Ban, Compass, ListChecks } from 'lucide-react'
import { Score, Menu, MenuTrigger, MenuContent, MenuItem, MenuSeparator, MenuLabel, Domain, Tip } from '@/components/ui/misc'
import { Badge, StateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { req } from '@/lib/api'
import { qk, useAction, useGet } from '@/lib/queries'
import { STATE_TONE, cn } from '@/lib/utils'
import type { Account, Campaign, Contact, Score as ScoreT } from '@/lib/types'

export function ScoreStrip({ score, size = 'sm', compact }: { score: ScoreT | null | undefined; size?: 'sm' | 'md' | 'lg'; compact?: boolean }) {
  const s = score
  const items: [string, number | undefined][] = compact ? [['Fit', s?.fit], ['Opp', s?.opportunity]] : [['Fit', s?.fit], ['Intent', s?.intent], ['Timing', s?.timing], ['Eng', s?.engagement], ['Rel', s?.relationship]]
  return (
    <div className="flex items-center gap-2">
      {items.map(([l, v]) => <Score key={l} label={l} value={v ?? 0} size={size} />)}
      {!compact && <span className="mx-1 h-4 w-px bg-border" />}
      {!compact && <Score label="Opportunity" value={s?.opportunity ?? 0} size={size} delta={s?.velocity} />}
    </div>
  )
}

export function AccountLink({ account, className, showDomain = true }: { account: { id: string; name: string; domain?: string | null }; className?: string; showDomain?: boolean }) {
  return (
    <Link href={`/accounts/${account.id}`} className={cn('group flex min-w-0 items-center gap-2', className)}>
      <img src={`https://www.google.com/s2/favicons?domain=${account.domain ?? 'example.com'}&sz=32`} alt="" className="size-5 rounded-md bg-surface-2 object-contain" />
      <span className="min-w-0">
        <span className="block truncate font-medium text-fg group-hover:underline">{account.name}</span>
        {showDomain && account.domain ? <span className="block truncate text-[11px] text-fg-subtle">{account.domain}</span> : null}
      </span>
    </Link>
  )
}

export function useAccountActions(accountId: string, opts: { onDone?: () => void } = {}) {
  const inv = [qk.account(accountId), qk.accounts(), qk.timeline(accountId), qk.home, qk.signals(), qk.contacts()]
  const post = (path: string, body?: unknown) => req(`/v1/accounts/${accountId}/${path}`, { method: 'POST', json: body ?? {} })
  const activate = useAction((tier: 'A' | 'B') => post('activate', { tier }), { success: 'Account activated — pipeline queued', invalidate: inv, onSuccess: opts.onDone })
  const enrich = useAction(() => post('enrich'), { success: 'Enriched from Apollo', invalidate: inv })
  const poll = useAction(() => post('poll-signals') as Promise<{ added: number; error?: string }>, { success: (d) => (d.error ? `Signal poll: ${d.error}` : `${d.added} new signal${d.added === 1 ? '' : 's'}`), invalidate: inv })
  const discover = useAction(() => post('discover-contacts') as Promise<{ created: number; total: number }>, { success: (d) => `${d.created} contact${d.created === 1 ? '' : 's'} added (${d.total} total)`, invalidate: inv })
  const research = useAction(() => post('research'), { success: 'Research complete', invalidate: inv })
  const strategy = useAction(() => post('strategy'), { success: 'Strategy ready', invalidate: inv })
  const nba = useAction(() => post('nba'), { success: 'Next best action updated', invalidate: inv })
  const pipeline = useAction(() => post('pipeline') as Promise<{ queued: boolean; steps?: string[] }>, { success: (d) => (d.queued ? 'Pipeline queued — contacts → research → strategy → next action run in the background (≈1 min)' : `Pipeline: ${(d.steps ?? []).join(' → ')}`), invalidate: inv })
  const rescore = useAction(() => post('rescore'), { success: 'Rescored', invalidate: inv })
  const suppress = useAction(() => post('suppress', { reason: 'manual' }), { success: 'Account suppressed', invalidate: inv })
  const setState = useAction((state: string) => post('state', { state }), { success: 'State updated', invalidate: inv })
  const enroll = useAction((v: { campaignId: string; contactId?: string }) => post('enroll', v) as Promise<{ queued?: boolean; status?: string; needsHuman?: boolean; pushed?: boolean; verdict?: string }>, {
    success: (d) => (d.queued ? 'Enrollment queued — drafting and QA run in the background; results appear under Outreach and Tasks' : d.status === 'rejected' ? `QA rejected: ${d.verdict}` : d.needsHuman ? 'Drafted — waiting for your approval (Tasks)' : d.pushed ? 'Enrolled and pushed to Manyreach' : 'Enrolled (Manyreach not linked)'),
    invalidate: [...inv, qk.enrollments(), qk.tasks(), qk.campaigns],
  })
  const busy = [activate, enrich, poll, discover, research, strategy, nba, pipeline, rescore, suppress, setState, enroll].some((m) => m.isPending)
  return { activate, enrich, poll, discover, research, strategy, nba, pipeline, rescore, suppress, setState, enroll, busy }
}

export function AccountActionsMenu({ account, size = 'icon-sm' }: { account: Account; size?: 'icon' | 'icon-sm' }) {
  const a = useAccountActions(account.id)
  const [enrollOpen, setEnrollOpen] = React.useState(false)
  const preActivation = ['discovered', 'enriched', 'monitoring', 'nurture'].includes(account.state)
  return (
    <>
      <Menu>
        <MenuTrigger asChild><Button variant="ghost" size={size} loading={a.busy} aria-label="Actions"><MoreHorizontal /></Button></MenuTrigger>
        <MenuContent>
          <MenuLabel>Pipeline</MenuLabel>
          {preActivation && <MenuItem onSelect={() => a.activate.mutate('B')}><Zap /> Activate (Tier B)</MenuItem>}
          {preActivation && <MenuItem onSelect={() => a.activate.mutate('A')}><Zap /> Activate (Tier A)</MenuItem>}
          <MenuItem onSelect={() => a.pipeline.mutate()}><Route /> Run full pipeline</MenuItem>
          <MenuItem onSelect={() => setEnrollOpen(true)}><Send /> Enroll in campaign…</MenuItem>
          <MenuSeparator />
          <MenuLabel>Data</MenuLabel>
          <MenuItem onSelect={() => a.enrich.mutate()}><Sparkles /> Enrich (Apollo)</MenuItem>
          <MenuItem onSelect={() => a.poll.mutate()}><Radio /> Poll signals (Apollo)</MenuItem>
          <MenuItem onSelect={() => a.discover.mutate()}><Users /> Discover contacts</MenuItem>
          <MenuItem onSelect={() => a.rescore.mutate()}><ListChecks /> Rescore</MenuItem>
          <MenuSeparator />
          <MenuLabel>Agents</MenuLabel>
          <MenuItem onSelect={() => a.research.mutate()}><Search /> Research</MenuItem>
          <MenuItem onSelect={() => a.strategy.mutate()}><Compass /> Strategy</MenuItem>
          <MenuItem onSelect={() => a.nba.mutate()}><Sparkles /> Next best action</MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={() => a.setState.mutate('nurture')}>Move to nurture</MenuItem>
          <MenuItem danger onSelect={() => a.suppress.mutate()}><Ban /> Suppress</MenuItem>
        </MenuContent>
      </Menu>
      <EnrollDialog open={enrollOpen} onOpenChange={setEnrollOpen} accountId={account.id} />
    </>
  )
}

export function EnrollDialog({ open, onOpenChange, accountId, defaultContactId }: { open: boolean; onOpenChange: (o: boolean) => void; accountId: string; defaultContactId?: string }) {
  const { data: campaigns } = useGet<Campaign[]>(qk.campaigns, '/v1/campaigns', { enabled: open })
  const { data: contacts } = useGet<{ items: Contact[] }>(qk.contacts({ accountId }), `/v1/contacts?accountId=${accountId}`, { enabled: open })
  const [campaignId, setCampaignId] = React.useState('')
  const [contactId, setContactId] = React.useState(defaultContactId ?? '')
  const a = useAccountActions(accountId, { onDone: () => onOpenChange(false) })
  React.useEffect(() => { if (campaigns?.length && !campaignId) setCampaignId(campaigns.find((c) => c.status === 'active')?.id ?? campaigns[0]!.id) }, [campaigns, campaignId])
  React.useEffect(() => { if (contacts?.items.length && !contactId) setContactId(contacts.items.find((c) => c.isPrimary)?.id ?? contacts.items[0]!.id) }, [contacts, contactId])
  const active = campaigns?.filter((c) => c.status !== 'archived') ?? []
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Enroll in campaign" description="Strategy → per-step drafts → QA → Manyreach. Tier A and flagged drafts wait for your approval.">
        <div className="space-y-3">
          <Field label="Campaign">
            <NativeSelect value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
              {active.length === 0 && <option value="">No campaigns yet — create one first</option>}
              {active.map((c) => <option key={c.id} value={c.id}>{c.name}{c.manyreachCampaignId ? '' : ' (no Manyreach link)'}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Contact">
            <NativeSelect value={contactId} onChange={(e) => setContactId(e.target.value)}>
              {(contacts?.items ?? []).length === 0 && <option value="">No contacts — discover contacts first</option>}
              {(contacts?.items ?? []).map((c) => <option key={c.id} value={c.id}>{[c.firstName, c.lastName].filter(Boolean).join(' ')} — {c.title ?? c.email}{c.isPrimary ? ' ★' : ''}{c.email ? '' : ' (no email)'}</option>)}
            </NativeSelect>
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button variant="accent" disabled={!campaignId || !contactId} loading={a.enroll.isPending} onClick={() => a.enroll.mutate({ campaignId, contactId: contactId || undefined }, { onSuccess: () => onOpenChange(false) })}>Draft, QA & enroll</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function AddAccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter()
  const [form, setForm] = React.useState({ name: '', domain: '', industry: '', employeeCount: '', hqCountry: '' })
  const create = useAction(() => req<Account>('/v1/accounts', { method: 'POST', json: { name: form.name, domain: form.domain || undefined, industry: form.industry || undefined, employeeCount: form.employeeCount ? Number(form.employeeCount) : undefined, hqCountry: form.hqCountry || undefined } }), {
    success: 'Account added', invalidate: [qk.accounts(), qk.home], onSuccess: (a) => { onOpenChange(false); router.push(`/accounts/${a.id}`) },
  })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Add account" description="Add a target account manually. Enrich it from Apollo afterwards.">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Company name" className="col-span-2"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Acme Inc." autoFocus /></Field>
          <Field label="Domain"><Input value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} placeholder="acme.com" /></Field>
          <Field label="Industry"><Input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} placeholder="B2B SaaS" /></Field>
          <Field label="Employees"><Input type="number" value={form.employeeCount} onChange={(e) => setForm({ ...form, employeeCount: e.target.value })} placeholder="250" /></Field>
          <Field label="HQ country"><Input value={form.hqCountry} onChange={(e) => setForm({ ...form, hqCountry: e.target.value })} placeholder="United States" /></Field>
        </div>
        <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="accent" disabled={!form.name.trim()} loading={create.isPending} onClick={() => create.mutate()}>Add account</Button></div>
      </DialogContent>
    </Dialog>
  )
}

export function TierBadge({ tier }: { tier: string | null | undefined }) {
  if (!tier) return null
  return <Tip content={tier === 'A' ? 'Tier A — high-touch, human review' : 'Tier B — standard automation'}><Badge tone={tier === 'A' ? 'accent' : 'outline'}>Tier {tier}</Badge></Tip>
}
export { StateBadge, STATE_TONE, Domain }
