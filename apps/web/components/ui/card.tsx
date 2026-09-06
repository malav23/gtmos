import * as React from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card', className)} {...p} />
}
export function CardHeader({ className, title, description, action, ...p }: Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> & { title?: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 px-4 pt-3.5 pb-2', className)} {...p}>
      <div className="min-w-0">
        {title ? <h3 className="text-[13px] font-semibold text-fg">{title}</h3> : null}
        {description ? <p className="mt-0.5 text-xs text-fg-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}
export function CardBody({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-4 pb-4', className)} {...p} />
}
export function Section({ title, description, action, children, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('space-y-2', className)}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-[13px] font-semibold text-fg">{title}</h2>
          {description ? <p className="text-xs text-fg-muted">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
