'use client'
import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-fg text-bg hover:bg-fg/90 shadow-sm',
        accent: 'bg-accent text-accent-fg hover:bg-accent/90 shadow-sm',
        outline: 'border border-border bg-surface hover:bg-surface-2 text-fg',
        ghost: 'hover:bg-surface-2 text-fg-muted hover:text-fg',
        soft: 'bg-accent-soft text-accent hover:bg-accent-soft/80',
        danger: 'bg-danger text-white hover:bg-danger/90',
        success: 'bg-success text-white hover:bg-success/90',
        link: 'text-accent underline-offset-4 hover:underline h-auto p-0',
      },
      size: { xs: 'h-6 px-2 text-[11.5px] [&_svg]:size-3', sm: 'h-7 px-2.5 text-xs [&_svg]:size-3.5', md: 'h-8 px-3 text-[13px] [&_svg]:size-4', lg: 'h-9 px-4 text-sm [&_svg]:size-4', icon: 'h-7 w-7 [&_svg]:size-4', 'icon-sm': 'h-6 w-6 [&_svg]:size-3.5' },
    },
    defaultVariants: { variant: 'outline', size: 'md' },
  },
)

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, loading, children, disabled, ...props }, ref) => {
  if (asChild) {
    return (
      <Slot ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props}>
        {children}
      </Slot>
    )
  }
  return (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} {...props}>
      {loading ? <Loader2 className="animate-spin" /> : null}
      {children}
    </button>
  )
})
Button.displayName = 'Button'
export { buttonVariants }
