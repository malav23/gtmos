import { z } from 'zod'
export const idParam = z.object({ id: z.string().uuid() })
export const paging = z.object({ limit: z.coerce.number().int().min(1).max(500).default(100), offset: z.coerce.number().int().min(0).default(0), q: z.string().optional() })
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}
export const notFound = (what = 'resource') => new HttpError(404, `${what} not found`)
