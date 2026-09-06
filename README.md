# GTMOS — Agentic Outbound GTM Operating System

Account-first, signal-driven outbound in one dashboard: ICP → Apollo sourcing → signals & scoring → activation → buying committee → AI research / strategy / messaging → QA → Manyreach email + LinkedIn tasks → unified inbox → CRM → analytics → optimisation.

## Monorepo

```
apps/web            Next.js 16 dashboard (Tailwind v4, TanStack Query, Recharts)        :3000
apps/api            Hono API — REST + typed RPC client, webhooks                          :4000
apps/worker         pg-boss workers: event dispatcher, pipelines, schedules
packages/shared     Enums, Zod schemas, job names shared by everything
packages/db         Drizzle schema (28 tables), migrations, seed
packages/core       Pure domain logic: scoring, decay, velocity, rules, state machine, pressure
packages/agents     Agent contracts + 9 Claude agents (AI SDK) with deterministic guardrails
packages/integrations  Apollo + Manyreach clients, webhook normaliser, redacting logger
```

## Run locally

```bash
pnpm install
cp .env.example .env.local          # fill in DATABASE_URL, APOLLO_API_KEY, MANYREACH_API_KEY, ANTHROPIC_API_KEY
pnpm db:migrate && pnpm db:seed     # schema + workspace, activation rules, default sequence, sample ICP
pnpm db:seed:demo                   # optional: 3 clearly-labelled "(DEMO)" accounts to click around
pnpm dev                            # web :3000 · api :4000 · worker
```

`DATABASE_URL` can be a local Postgres (`postgres://localhost:5432/gtmos`) or Neon. The job queue (pg-boss) lives in the same database under the `pgboss` schema — no Redis.

## Daily loop

1. **Home** — positive replies → approvals → follow-ups → LinkedIn tasks → meetings, plus high-intent accounts and deliverability warnings.
2. **ICPs** — describe the market in a sentence; the ICP Agent structures it; *Preview TAM* and *Source accounts* hit Apollo.
3. **Accounts** — every account carries Fit / Intent / Timing / Engagement / Relationship → Opportunity, plus velocity. Activation rules (Signals → Rules) move accounts from monitoring to active outreach; the worker then runs contacts → research → strategy → next best action and either auto-enrolls (Tier B, if enabled) or creates a review task.
4. **Campaigns** — a commercial hypothesis linked to a Manyreach campaign. Enrolling drafts every email step per contact (Messaging Agent), QA-gates it (deterministic checks + QA Agent), then pushes the prospect to Manyreach with merge fields `ICEBREAKER`, `Remarks`, `EMAILn_SUBJECT`, `EMAILn_BODY`. LinkedIn steps become dated tasks with drafted copy.
5. **Inbox** — replies arrive via the Manyreach webhook (`POST /webhooks/manyreach`) or the 15-minute sync; the Reply Agent classifies, stops/pauses sequences, opens tasks, and drafts a response. Log LinkedIn replies manually.
6. **Pipeline / Meetings** — qualify a meeting to create an opportunity; attribution flows to campaign, signal, angle, persona and channel analytics.
7. **Agents** — contracts, run history with tokens/latency, the Optimization Agent's recommendations (human approval), and pg-boss queue health.

## Webhooks

- Manyreach events → `POST http://<api>/webhooks/manyreach` (optional HMAC via `MANYREACH_WEBHOOK_SECRET`, header `x-signature`).
- Website intent → `POST http://<api>/webhooks/intent` with `{ domain | email, type: pricing_page_visit | demo_request | …, url }`.

## Schedules (worker)

| Job | Cron | What |
|---|---|---|
| sync-manyreach | every 15 min | campaign stats, senders → mailboxes, prospect status, new replies |
| sequence-step | hourly | draft LinkedIn copy for tasks due in the next 12h |
| daily-maintenance | 03:00 | rescore, velocity snapshots, budgeted Apollo signal polling |
| optimize | Mondays 06:00 | Optimization Agent → recommendations |

## Deploy

Live: dashboard **https://gtmos-web.vercel.app** · API **https://gtmos-api.vercel.app** · database Supabase (`ap-south-1`, session-mode pooler URL).

```bash
pnpm deploy:api     # links gtmos-api (root dir apps/api) and deploys; API is esbuild-bundled into dist/vercel.mjs and served by api/index.js (Web fetch export)
pnpm deploy:web     # links gtmos-web (root dir apps/web) and deploys Next.js
pnpm worker         # the worker is a long-running process: run it here, or on Railway/Fly/Render with the same .env
```

Env vars live in each Vercel project (`vercel env ls`). The web app only needs `NEXT_PUBLIC_API_URL`; the API needs `DATABASE_URL`, `APOLLO_API_KEY`, `MANYREACH_API_KEY`, `ANTHROPIC_API_KEY`, `AI_MODEL`, `APP_BASE_URL`, `API_BASE_URL`, and optionally `MANYREACH_WEBHOOK_SECRET`.

Because the worker owns schedules (sync, signal polling, drafting) and long agent pipelines, keep one worker running against the same `DATABASE_URL`. The API enqueues jobs into pg-boss; if no worker is up, enroll/pipeline requests fall back to running inline.

## Tests

```bash
pnpm test        # core (scoring, rules, pressure, state machine), integrations (clients, webhook normaliser), agents (deterministic gates)
pnpm typecheck
```
