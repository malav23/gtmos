'use client'
import * as React from 'react'
import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close

export function DialogContent({ className, children, title, description, wide, ...props }: D.DialogContentProps & { title?: React.ReactNode; description?: React.ReactNode; wide?: boolean }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in" />
      <D.Content className={cn('fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-5 shadow-pop focus:outline-none fade-in max-h-[90vh] overflow-y-auto', wide ? 'max-w-3xl' : 'max-w-lg', className)} {...props}>
        {(title || description) && (
          <div className="mb-4">
            {title ? <D.Title className="text-base font-semibold">{title}</D.Title> : null}
            {description ? <D.Description className="mt-1 text-xs text-fg-muted">{description}</D.Description> : null}
          </div>
        )}
        {children}
        <D.Close className="absolute right-3 top-3 rounded-md p-1 text-fg-muted hover:bg-surface-2 hover:text-fg">
          <X className="size-4" />
        </D.Close>
      </D.Content>
    </D.Portal>
  )
}

/** Right-side drawer for detail views. */
export function Drawer({ open, onOpenChange, title, description, children, width = 'max-w-xl' }: { open: boolean; onOpenChange: (o: boolean) => void; title?: React.ReactNode; description?: React.ReactNode; children: React.ReactNode; width?: string }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/20" />
        <D.Content className={cn('fixed right-0 top-0 z-50 h-full w-full border-l border-border bg-surface shadow-pop focus:outline-none flex flex-col fade-in', width)}>
          <div className="flex items-start justify-between border-b border-border px-5 py-4">
            <div className="min-w-0">
              {title ? <D.Title className="text-sm font-semibold truncate">{title}</D.Title> : <D.Title className="sr-only">Details</D.Title>}
              {description ? <D.Description className="mt-0.5 text-xs text-fg-muted">{description}</D.Description> : null}
            </div>
            <D.Close className="rounded-md p-1 text-fg-muted hover:bg-surface-2 hover:text-fg"><X className="size-4" /></D.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
