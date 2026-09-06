'use client'
import { createApiClient } from '@gtmos/api/client'

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
export const api = createApiClient(API_URL)

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message)
  }
}

/** Unwrap a hono/client response, throwing a readable error on failure. */
export async function unwrap<T>(p: Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>): Promise<T> {
  const res = await p
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const b = body as { title?: string; message?: string; error?: { message?: string } } | null
    throw new ApiError(res.status, b?.title ?? b?.message ?? b?.error?.message ?? `Request failed (${res.status})`, body)
  }
  return body as T
}

/** Plain fetch helper for endpoints where inference is awkward. */
export async function req<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { ...init, headers: { ...(init?.json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...init?.headers }, body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body })
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const b = body as { title?: string; message?: string } | null
    throw new ApiError(res.status, b?.title ?? b?.message ?? `Request failed (${res.status})`, body)
  }
  return body as T
}
