'use client'
import * as React from 'react'

/** Read a query-string flag once on mount (avoids Suspense requirement of useSearchParams). */
export function useQueryFlag(key: string) {
  const [v, setV] = React.useState<string | null>(null)
  React.useEffect(() => {
    try { setV(new URLSearchParams(window.location.search).get(key)) } catch {}
  }, [key])
  return v
}
export function useCopy() {
  const [copied, setCopied] = React.useState(false)
  const copy = React.useCallback(async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch {}
  }, [])
  return { copied, copy }
}
