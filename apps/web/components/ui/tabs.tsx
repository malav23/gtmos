'use client'
import * as React from 'react'
import * as T from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

export const Tabs = T.Root
export function TabsList({ className, ...p }: T.TabsListProps) {
  return <T.List className={cn('inline-flex h-8 items-center gap-0.5 rounded-lg bg-surface-2 p-0.5 text-fg-muted', className)} {...p} />
}
export function TabsTrigger({ className, ...p }: T.TabsTriggerProps) {
  return <T.Trigger className={cn('inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-all data-[state=active]:bg-surface data-[state=active]:text-fg data-[state=active]:shadow-sm hover:text-fg', className)} {...p} />
}
export function TabsContent({ className, ...p }: T.TabsContentProps) {
  return <T.Content className={cn('mt-3 focus-visible:outline-none fade-in', className)} {...p} />
}
/** Underline-style tabs for page headers. */
export function TabsLine({ className, ...p }: T.TabsListProps) {
  return <T.List className={cn('flex items-center gap-4 border-b border-border', className)} {...p} />
}
export function TabLine({ className, ...p }: T.TabsTriggerProps) {
  return <T.Trigger className={cn('-mb-px border-b-2 border-transparent px-0.5 pb-2 text-xs font-medium text-fg-muted transition-colors hover:text-fg data-[state=active]:border-fg data-[state=active]:text-fg', className)} {...p} />
}
