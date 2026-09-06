import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva('inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap', {
  variants: {
    tone: {
      muted: 'bg-surface-2 text-fg-muted border-transparent',
      accent: 'bg-accent-soft text-accent border-transparent',
      success: 'bg-success-soft text-success border-transparent',
      warning: 'bg-warning-soft text-warning border-transparent',
      danger: 'bg-danger-soft text-danger border-transparent',
      info: 'bg-info-soft text-info border-transparent',
      outline: 'bg-transparent text-fg-muted border-border',
    },
  },
  defaultVariants: { tone: 'muted' },
})
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}
export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}
export function StateBadge({ state, tones }: { state: string; tones: Record<string, string> }) {
  return <Badge tone={(tones[state] ?? 'muted') as BadgeProps['tone']}>{state.replace(/_/g, ' ')}</Badge>
}
