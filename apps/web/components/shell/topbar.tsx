'use client'
import * as React from 'react'
import { useTheme } from 'next-themes'
import { Moon, Search, Sun, RefreshCw, Bell } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Kbd, Tip } from '@/components/ui/misc'
import { useGet, qk } from '@/lib/queries'
import type { HomePayload } from '@/lib/types'
import Link from 'next/link'

export function Topbar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const { theme, setTheme } = useTheme()
  const qc = useQueryClient()
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])
  const { data } = useGet<HomePayload>(qk.home, '/v1/home', { refetchInterval: 60_000 })
  const attention = (data?.kpis.inboxNew ?? 0) + (data?.kpis.deliverabilityWarnings ?? 0) + (data?.kpis.recommendations ?? 0)
  return (
    <header className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b border-border bg-bg/80 px-4 backdrop-blur">
      <button onClick={onOpenPalette} className="flex h-8 w-full max-w-md items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-left text-xs text-fg-subtle hover:border-border-strong">
        <Search className="size-3.5" />
        <span className="flex-1">Search accounts, contacts, campaigns… or run an action</span>
        <Kbd>⌘K</Kbd>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <Tip content="Refresh data"><Button variant="ghost" size="icon" onClick={() => qc.invalidateQueries()}><RefreshCw /></Button></Tip>
        <Tip content={attention ? `${attention} item${attention > 1 ? 's' : ''} need attention` : 'Nothing needs attention'}>
          <Button variant="ghost" size="icon" asChild>
            <Link href="/inbox" className="relative"><Bell />{attention ? <span className="absolute right-1 top-1 size-1.5 rounded-full bg-danger" /> : null}</Link>
          </Button>
        </Tip>
        <Tip content="Toggle theme">
          <Button variant="ghost" size="icon" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{mounted && theme === 'dark' ? <Sun /> : <Moon />}</Button>
        </Tip>
      </div>
    </header>
  )
}
