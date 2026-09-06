'use client'
import { useMutation, useQuery, useQueryClient, type UseMutationOptions } from '@tanstack/react-query'
import { toast } from 'sonner'
import { req } from './api'

export const qk = {
  home: ['home'] as const,
  accounts: (params?: Record<string, unknown>) => ['accounts', params ?? {}] as const,
  account: (id: string) => ['account', id] as const,
  timeline: (id: string) => ['timeline', id] as const,
  contacts: (params?: Record<string, unknown>) => ['contacts', params ?? {}] as const,
  icps: ['icps'] as const,
  icp: (id: string) => ['icp', id] as const,
  signals: (params?: Record<string, unknown>) => ['signals', params ?? {}] as const,
  signalStats: ['signal-stats'] as const,
  rules: ['rules'] as const,
  campaigns: ['campaigns'] as const,
  campaign: (id: string) => ['campaign', id] as const,
  manyreachCampaigns: ['manyreach-campaigns'] as const,
  sequences: ['sequences'] as const,
  enrollments: (params?: Record<string, unknown>) => ['enrollments', params ?? {}] as const,
  tasks: (params?: Record<string, unknown>) => ['tasks', params ?? {}] as const,
  inbox: (params?: Record<string, unknown>) => ['inbox', params ?? {}] as const,
  reply: (id: string) => ['reply', id] as const,
  meetings: ['meetings'] as const,
  opportunities: ['opportunities'] as const,
  analytics: (k: string, params?: Record<string, unknown>) => ['analytics', k, params ?? {}] as const,
  agents: ['agents'] as const,
  agentRuns: (params?: Record<string, unknown>) => ['agent-runs', params ?? {}] as const,
  recommendations: ['recommendations'] as const,
  jobs: ['jobs'] as const,
  settings: ['settings'] as const,
  mailboxes: ['mailboxes'] as const,
  suppressions: ['suppressions'] as const,
  integrationLogs: (p?: string) => ['integration-logs', p ?? 'all'] as const,
}

export function qs(params?: Record<string, unknown>) {
  if (!params) return ''
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') sp.set(k, String(v))
  const s = sp.toString()
  return s ? `?${s}` : ''
}

export function useGet<T>(key: readonly unknown[], path: string, opts: { enabled?: boolean; refetchInterval?: number; staleTime?: number } = {}) {
  return useQuery<T>({ queryKey: key, queryFn: () => req<T>(path), ...opts })
}

/** Mutation helper with toast + invalidation. */
export function useAction<TVars = void, TData = unknown>(
  fn: (vars: TVars) => Promise<TData>,
  opts: { invalidate?: ReadonlyArray<readonly unknown[]> | ((data: TData, vars: TVars) => ReadonlyArray<readonly unknown[]>); success?: string | ((data: TData) => string); error?: string } & Omit<UseMutationOptions<TData, Error, TVars>, 'mutationFn'> = {},
) {
  const qc = useQueryClient()
  const { invalidate, success, error, ...rest } = opts
  return useMutation<TData, Error, TVars>({
    mutationFn: fn,
    ...rest,
    onSuccess: (data, vars, ctx, m) => {
      const keys = typeof invalidate === 'function' ? invalidate(data, vars) : invalidate
      keys?.forEach((k) => qc.invalidateQueries({ queryKey: k as unknown[] }))
      if (success) toast.success(typeof success === 'function' ? success(data) : success)
      rest.onSuccess?.(data, vars, ctx, m)
    },
    onError: (e, vars, ctx, m) => {
      toast.error(error ?? e.message)
      rest.onError?.(e, vars, ctx, m)
    },
  })
}
