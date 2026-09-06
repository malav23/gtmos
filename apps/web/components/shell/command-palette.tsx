'use client'
import * as React from 'react'
import { Command } from 'cmdk'
import { useRouter } from 'next/navigation'
import { Building2, Users, Megaphone, Sparkles, RefreshCw, Crosshair, Zap, Bot } from 'lucide-react'
import { NAV } from '@/lib/nav'
import { req } from '@/lib/api'
import { useAction, qk } from '@/lib/queries'
import type { Account, Contact, Campaign } from '@/lib/types'

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter()
  const [q, setQ] = React.useState('')
  const [results, setResults] = React.useState<{ accounts: Account[]; contacts: Contact[]; campaigns: Campaign[] }>({ accounts: [], contacts: [], campaigns: [] })
  React.useEffect(() => {
    if (!open) return
    const t = setTimeout(async () => {
      if (q.trim().length < 2) return setResults({ accounts: [], contacts: [], campaigns: [] })
      const [a, c, camps] = await Promise.all([req<{ items: Account[] }>(`/v1/accounts?q=${encodeURIComponent(q)}&limit=6`), req<{ items: Contact[] }>(`/v1/contacts?q=${encodeURIComponent(q)}&limit=6`), req<Campaign[]>('/v1/campaigns')])
      setResults({ accounts: a.items, contacts: c.items, campaigns: camps.filter((x) => x.name.toLowerCase().includes(q.toLowerCase())).slice(0, 4) })
    }, 180)
    return () => clearTimeout(t)
  }, [q, open])
  const sync = useAction(() => req('/v1/campaigns/sync', { method: 'POST' }), { success: 'Manyreach sync started', invalidate: [qk.home, qk.campaigns, qk.mailboxes] })
  const evaluate = useAction(() => req<{ evaluated: number; activated: number }>('/v1/rules/evaluate', { method: 'POST' }), { success: (d) => `Evaluated ${d.evaluated} accounts, activated ${d.activated}`, invalidate: [qk.home] })
  const optimize = useAction(() => req('/v1/agents/optimize', { method: 'POST' }), { success: 'Optimization agent finished', invalidate: [qk.recommendations, qk.home] })
  const go = (href: string) => { onOpenChange(false); router.push(href) }
  return (
    <Command.Dialog open={open} onOpenChange={onOpenChange} label="Command palette" className="fixed left-1/2 top-[14vh] z-[70] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-surface shadow-pop fade-in" overlayClassName="fixed inset-0 z-[65] bg-black/30 backdrop-blur-[2px]">
      <Command.Input value={q} onValueChange={setQ} placeholder="Search or type a command…" className="h-11 w-full border-b border-border bg-transparent px-4 text-sm outline-none placeholder:text-fg-subtle" />
      <Command.List className="max-h-[60vh] overflow-y-auto p-1.5 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-fg-subtle">
        <Command.Empty className="px-3 py-6 text-center text-xs text-fg-muted">No results.</Command.Empty>
        {results.accounts.length > 0 && (
          <Command.Group heading="Accounts">
            {results.accounts.map((a) => <Item key={a.id} onSelect={() => go(`/accounts/${a.id}`)} icon={<Building2 />} label={a.name} hint={a.domain ?? a.state} />)}
          </Command.Group>
        )}
        {results.contacts.length > 0 && (
          <Command.Group heading="Contacts">
            {results.contacts.map((c) => <Item key={c.id} onSelect={() => go(`/accounts/${c.accountId}?tab=people`)} icon={<Users />} label={`${c.firstName ?? ''} ${c.lastName ?? ''}`.trim() || c.email || 'Contact'} hint={[c.title, c.account?.name].filter(Boolean).join(' · ')} />)}
          </Command.Group>
        )}
        {results.campaigns.length > 0 && (
          <Command.Group heading="Campaigns">
            {results.campaigns.map((c) => <Item key={c.id} onSelect={() => go(`/campaigns/${c.id}`)} icon={<Megaphone />} label={c.name} hint={c.status} />)}
          </Command.Group>
        )}
        <Command.Group heading="Actions">
          <Item onSelect={() => go('/icps?new=1')} icon={<Crosshair />} label="New ICP from a sentence" hint="ICP Agent" />
          <Item onSelect={() => go('/accounts?new=1')} icon={<Building2 />} label="Add account" />
          <Item onSelect={() => go('/campaigns?new=1')} icon={<Megaphone />} label="New campaign" />
          <Item onSelect={() => { onOpenChange(false); sync.mutate() }} icon={<RefreshCw />} label="Sync Manyreach now" hint="campaigns · mailboxes · replies" />
          <Item onSelect={() => { onOpenChange(false); evaluate.mutate() }} icon={<Zap />} label="Evaluate activation rules" hint="all monitored accounts" />
          <Item onSelect={() => { onOpenChange(false); optimize.mutate() }} icon={<Sparkles />} label="Run Optimization Agent" hint="recommendations" />
          <Item onSelect={() => go('/agents')} icon={<Bot />} label="Open Agents" />
        </Command.Group>
        <Command.Group heading="Go to">
          {NAV.flatMap((g) => g.items).map((it) => <Item key={it.href} onSelect={() => go(it.href)} icon={<it.icon />} label={it.label} />)}
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  )
}
function Item({ onSelect, icon, label, hint }: { onSelect: () => void; icon: React.ReactNode; label: string; hint?: string }) {
  return (
    <Command.Item onSelect={onSelect} value={`${label} ${hint ?? ''}`} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] text-fg data-[selected=true]:bg-surface-2 [&_svg]:size-4 [&_svg]:text-fg-subtle">
      {icon}<span className="flex-1 truncate">{label}</span>{hint ? <span className="truncate text-[11px] text-fg-subtle">{hint}</span> : null}
    </Command.Item>
  )
}
