import * as React from 'react'
import { cn } from '@/lib/utils'

export function PageHeader({ title, description, actions, children, className }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('mb-5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight text-fg">{title}</h1>
          {description ? <p className="mt-0.5 text-xs text-fg-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  )
}
export function ErrorState({ error, retry }: { error: Error | null; retry?: () => void }) {
  return (
    <div className="rounded-lg border border-danger/30 bg-danger-soft/40 p-4 text-xs">
      <p className="font-medium text-danger">Couldn’t load data</p>
      <p className="mt-1 text-fg-muted">{error?.message ?? 'Unknown error'}. Is the API running on port 4000?</p>
      {retry ? <button onClick={retry} className="mt-2 text-accent underline">Retry</button> : null}
    </div>
  )
}
