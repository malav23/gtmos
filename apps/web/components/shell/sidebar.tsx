'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronsLeft, ChevronsRight, Zap } from 'lucide-react'
import { NAV } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { useGet, qk } from '@/lib/queries'
import type { HomePayload } from '@/lib/types'
import { Tip } from '@/components/ui/misc'

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const pathname = usePathname()
  const { data } = useGet<HomePayload>(qk.home, '/v1/home', { refetchInterval: 60_000 })
  const badges: Record<string, number> = { linkedinTasks: data?.kpis.linkedinTasks ?? 0, inboxNew: data?.kpis.inboxNew ?? 0 }
  return (
    <aside className={cn('sticky top-0 flex h-screen shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200', collapsed ? 'w-[56px]' : 'w-[220px]')}>
      <div className={cn('flex h-12 items-center gap-2 px-3', collapsed && 'justify-center px-0')}>
        <div className="flex size-7 items-center justify-center rounded-lg bg-fg text-bg"><Zap className="size-4" /></div>
        {!collapsed && <div className="leading-tight"><div className="text-[13px] font-semibold tracking-tight">GTMOS</div><div className="text-[10px] text-fg-subtle">Agentic Outbound</div></div>}
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-2">
        {NAV.map((g, i) => (
          <div key={i}>
            {g.label && !collapsed ? <div className="mb-1 px-2 text-[10.5px] font-medium uppercase tracking-wider text-fg-subtle">{g.label}</div> : null}
            <ul className="space-y-0.5">
              {g.items.map((it) => {
                const active = it.href === '/' ? pathname === '/' : pathname.startsWith(it.href)
                const badge = it.badgeKey ? badges[it.badgeKey] : 0
                const link = (
                  <Link href={it.href} className={cn('group flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors', active ? 'bg-surface-2 text-fg font-medium' : 'text-fg-muted hover:bg-surface-2/70 hover:text-fg', collapsed && 'justify-center px-0')}>
                    <it.icon className={cn('size-4 shrink-0', active ? 'text-fg' : 'text-fg-subtle group-hover:text-fg-muted')} />
                    {!collapsed && <span className="flex-1 truncate">{it.label}</span>}
                    {!collapsed && badge ? <span className="rounded-full bg-accent-soft px-1.5 text-[10.5px] font-semibold text-accent tnum">{badge}</span> : null}
                    {collapsed && badge ? <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-accent" /> : null}
                  </Link>
                )
                return <li key={it.href} className="relative">{collapsed ? <Tip content={it.label} side="right">{link}</Tip> : link}</li>
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-border p-2">
        <button onClick={onToggle} className="flex h-8 w-full items-center justify-center gap-2 rounded-md text-xs text-fg-subtle hover:bg-surface-2 hover:text-fg">
          {collapsed ? <ChevronsRight className="size-4" /> : <><ChevronsLeft className="size-4" /> Collapse</>}
        </button>
      </div>
    </aside>
  )
}
