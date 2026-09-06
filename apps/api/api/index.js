// Vercel Function entry (Web fetch signature). The app is pre-bundled by esbuild via `pnpm bundle`.
import app from '../dist/vercel.mjs'
export const fetch = (request) => app.fetch(request)
export const config = { maxDuration: 300 }
