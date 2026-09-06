'use client'
import * as React from 'react'
import { Link2, Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCopy } from '@/lib/hooks'

export function H2({ id, children }: { id: string; children: React.ReactNode }) {
  const { copied, copy } = useCopy()
  return (
    <h2 id={id} className="group mt-12 flex scroll-mt-20 items-center gap-2 border-b border-border pb-2 text-xl font-semibold tracking-tight first:mt-0">
      {children}
      <button onClick={() => copy(`${window.location.origin}${window.location.pathname}#${id}`)} className="opacity-0 transition-opacity group-hover:opacity-100 text-fg-subtle hover:text-fg" aria-label="Copy link">{copied ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}</button>
    </h2>
  )
}
export function H3({ id, children }: { id?: string; children: React.ReactNode }) {
  return <h3 id={id} className="mt-7 scroll-mt-20 text-[15px] font-semibold">{children}</h3>
}
export function P({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn('mt-3 text-[13.5px] leading-relaxed text-fg', className)}>{children}</p>
}
export function Muted({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-xs text-fg-muted">{children}</p>
}
export function Ul({ items }: { items: React.ReactNode[] }) {
  return <ul className="mt-3 space-y-1.5 pl-5 text-[13.5px] leading-relaxed marker:text-fg-subtle list-disc">{items.map((it, i) => <li key={i}>{it}</li>)}</ul>
}
export function Steps({ items }: { items: { title: React.ReactNode; body: React.ReactNode }[] }) {
  return (
    <ol className="mt-4 space-y-3">
      {items.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-fg text-[11px] font-semibold text-bg tnum">{i + 1}</span>
          <div className="min-w-0"><div className="text-[13.5px] font-medium">{s.title}</div><div className="mt-0.5 text-[13px] leading-relaxed text-fg-muted">{s.body}</div></div>
        </li>
      ))}
    </ol>
  )
}
export function Callout({ tone = 'info', title, children }: { tone?: 'info' | 'warning' | 'success' | 'danger'; title?: string; children: React.ReactNode }) {
  const cls = { info: 'border-info/30 bg-info-soft/40', warning: 'border-warning/40 bg-warning-soft/40', success: 'border-success/30 bg-success-soft/40', danger: 'border-danger/30 bg-danger-soft/40' }[tone]
  return <div className={cn('mt-4 rounded-lg border p-3.5 text-[13px] leading-relaxed', cls)}>{title ? <div className="mb-1 font-semibold">{title}</div> : null}{children}</div>
}
export function Code({ children, block }: { children: string; block?: boolean }) {
  if (block) return <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-surface-2/60 p-3 font-mono text-[12px] leading-relaxed">{children}</pre>
  return <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[12px]">{children}</code>
}
export function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-[13px]">
        <thead className="bg-surface-2/60"><tr>{head.map((h) => <th key={h} className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wide text-fg-subtle">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-border/70">{r.map((c, j) => <td key={j} className="px-3 py-2 align-top leading-relaxed">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}
export function Kv({ items }: { items: [React.ReactNode, React.ReactNode][] }) {
  return <dl className="mt-3 grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-[180px_1fr]">{items.map(([k, v], i) => <React.Fragment key={i}><dt className="font-medium">{k}</dt><dd className="text-fg-muted leading-relaxed">{v}</dd></React.Fragment>)}</dl>
}
export function Flow({ steps }: { steps: string[] }) {
  return <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[12px]">{steps.map((s, i) => <React.Fragment key={i}><span className="rounded-md border border-border bg-surface px-2 py-1 font-medium">{s}</span>{i < steps.length - 1 ? <span className="text-fg-subtle">→</span> : null}</React.Fragment>)}</div>
}
