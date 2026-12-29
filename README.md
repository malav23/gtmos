# GTMOS

Runs outbound sales with AI agents, all in one dashboard.

**Live:** [gtmos-web.vercel.app](https://gtmos-web.vercel.app)

## What it does

- Describe your ideal customer in a sentence and it finds matching accounts through Apollo
- Scores every account on fit, intent and timing, and decides when to reach out
- AI agents research each account and write the emails and LinkedIn messages
- A quality check runs on every message before it goes out through Manyreach
- Replies land in one inbox, and the agent sorts them and drafts responses
- Meetings, pipeline and results in one place

## Run it

```bash
pnpm install
cp .env.example .env.local      # DATABASE_URL, APOLLO_API_KEY, MANYREACH_API_KEY, ANTHROPIC_API_KEY
pnpm db:migrate && pnpm db:seed
pnpm dev                        # web :3000 · api :4000 · worker
```

Setup, webhooks, schedules and deployment: [docs/DETAILS.md](docs/DETAILS.md).

**Stack:** Next.js 16, Hono, Postgres, Drizzle, pg-boss, Claude
