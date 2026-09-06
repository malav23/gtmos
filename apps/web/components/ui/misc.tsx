'use client'
import * as React from 'react'
import * as TT from '@radix-ui/react-tooltip'
import * as Sw from '@radix-ui/react-switch'
import * as DM from '@radix-ui/react-dropdown-menu'
import * as Sep from '@radix-ui/react-separator'
import { cn, scoreTone } from '@/lib/utils'

export function TooltipProvider({ children }: { children: React.ReactNode }) {
  return <TT.Provider delayDuration={200}>{children}</TT.Provider>
}
export function Tip({ content, children, side = 'top' }: { content: React.ReactNode; children: React.ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <TT.Root>
      <TT.Trigger asChild>{children}</TT.Trigger>
      <TT.Portal>
        <TT.Content side={side} sideOffset={6} className="z-[60] max-w-xs rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-fg shadow-pop fade-in">
          {content}
        </TT.Content>
      </TT.Portal>
    </TT.Root>
  )
}
export function Switch({ checked, onCheckedChange, disabled }: { checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <Sw.Root checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} className="relative h-5 w-9 shrink-0 rounded-full bg-border-strong transition-colors data-[state=checked]:bg-accent disabled:opacity-50">
      <Sw.Thumb className="block size-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
    </Sw.Root>
  )
}
export const Menu = DM.Root
export const MenuTrigger = DM.Trigger
export function MenuContent({ className, ...p }: DM.DropdownMenuContentProps) {
  return (
    <DM.Portal>
      <DM.Content sideOffset={6} align="end" className={cn('z-[60] min-w-[180px] rounded-lg border border-border bg-surface p-1 shadow-pop fade-in', className)} {...p} />
    </DM.Portal>
  )
}
export function MenuItem({ className, danger, ...p }: DM.DropdownMenuItemProps & { danger?: boolean }) {
  return <DM.Item className={cn('flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-xs outline-none hover:bg-surface-2 data-[disabled]:opacity-50 [&_svg]:size-3.5', danger ? 'text-danger' : 'text-fg', className)} {...p} />
}
export const MenuSeparator = () => <DM.Separator className="my-1 h-px bg-border" />
export const MenuLabel = ({ children }: { children: React.ReactNode }) => <DM.Label className="px-2 py-1 text-[10.5px] uppercase tracking-wide text-fg-subtle">{children}</DM.Label>
export function Separator({ className, vertical }: { className?: string; vertical?: boolean }) {
  return <Sep.Root orientation={vertical ? 'vertical' : 'horizontal'} className={cn('bg-border', vertical ? 'w-px self-stretch' : 'h-px w-full', className)} />
}

/** Score chip: 0..100 with tone. */
export function Score({ value, label, size = 'md', delta }: { value: number | null | undefined; label?: string; size?: 'sm' | 'md' | 'lg'; delta?: number | null }) {
  const v = value ?? 0
  const tone = scoreTone(v)
  const toneCls = { success: 'text-success bg-success-soft', accent: 'text-accent bg-accent-soft', warning: 'text-warning bg-warning-soft', muted: 'text-fg-muted bg-surface-2' }[tone]
  const sz = { sm: 'h-5 min-w-7 px-1 text-[11px]', md: 'h-6 min-w-8 px-1.5 text-xs', lg: 'h-8 min-w-11 px-2 text-sm' }[size]
  return (
    <span className="inline-flex items-center gap-1.5">
      {label ? <span className="text-[11px] text-fg-subtle">{label}</span> : null}
      <span className={cn('inline-flex items-center justify-center rounded-md font-semibold tnum', toneCls, sz)}>{value == null ? '—' : Math.round(v)}</span>
      {delta != null && delta !== 0 ? <span className={cn('text-[11px] font-medium tnum', delta > 0 ? 'text-success' : 'text-danger')}>{delta > 0 ? '+' : ''}{delta}</span> : null}
    </span>
  )
}
export function Bar({ value, max = 100, tone = 'accent', className }: { value: number; max?: number; tone?: 'accent' | 'success' | 'warning' | 'danger' | 'muted'; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  const cls = { accent: 'bg-accent', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', muted: 'bg-fg-subtle' }[tone]
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-2', className)}>
      <div className={cn('h-full rounded-full transition-all', cls)} style={{ width: `${pct}%` }} />
    </div>
  )
}
export function Avatar({ name, className, src }: { name: string | null | undefined; className?: string; src?: string | null }) {
  const initials = (name ?? '?').split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?'
  return src ? <img src={src} alt="" className={cn('size-7 rounded-full object-cover', className)} /> : <span className={cn('inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-fg-muted', className)}>{initials}</span>
}
export function Domain({ domain, className }: { domain: string | null | undefined; className?: string }) {
  if (!domain) return null
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-fg-muted', className)}>
      <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`} alt="" className="size-3.5 rounded-sm opacity-90" />
      <span className="truncate">{domain}</span>
    </span>
  )
}
export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="kbd">{children}</kbd>
}
export function Stat({ label, value, sub, tone, onClick }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: 'accent' | 'success' | 'warning' | 'danger'; onClick?: () => void }) {
  const toneCls = tone ? { accent: 'text-accent', success: 'text-success', warning: 'text-warning', danger: 'text-danger' }[tone] : 'text-fg'
  return (
    <button type="button" onClick={onClick} className={cn('card flex flex-col items-start gap-1 px-4 py-3 text-left transition-all', onClick ? 'hover:border-border-strong hover:shadow-pop/30 cursor-pointer' : 'cursor-default')}>
      <span className="text-[11px] font-medium uppercase tracking-wide text-fg-subtle">{label}</span>
      <span className={cn('text-2xl font-semibold tnum leading-none', toneCls)}>{value}</span>
      {sub ? <span className="text-[11.5px] text-fg-muted">{sub}</span> : null}
    </button>
  )
}
