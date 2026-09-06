'use client'
import * as React from 'react'
import Link from 'next/link'
import { BookOpen, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { H2, H3, P, Muted, Ul, Steps, Callout, Code, Table, Kv, Flow } from '@/components/docs/prose'
import { cn } from '@/lib/utils'

const TOC = [
  ['what', 'What GTMOS is'],
  ['quickstart', 'Quick start (first hour)'],
  ['concepts', 'Core concepts'],
  ['daily', 'Daily workflow'],
  ['modules', 'Module guide'],
  ['agents', 'Agents & guardrails'],
  ['integrations', 'Integrations setup'],
  ['automation', 'Automation & schedules'],
  ['troubleshooting', 'Troubleshooting'],
  ['glossary', 'Glossary'],
] as const

export default function DocsPage() {
  const [active, setActive] = React.useState<string>('what')
  React.useEffect(() => {
    const obs = new IntersectionObserver((entries) => { for (const e of entries) if (e.isIntersecting) setActive(e.target.id) }, { rootMargin: '-15% 0px -70% 0px' })
    TOC.forEach(([id]) => { const el = document.getElementById(id); if (el) obs.observe(el) })
    return () => obs.disconnect()
  }, [])
  return (
    <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[220px_1fr]">
      <aside className="hidden lg:block">
        <div className="sticky top-16">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle"><BookOpen className="size-3.5" /> Manual</div>
          <nav className="space-y-0.5 border-l border-border">{TOC.map(([id, label]) => <a key={id} href={`#${id}`} className={cn('-ml-px block border-l-2 py-1 pl-3 text-[12.5px] transition-colors', active === id ? 'border-fg text-fg font-medium' : 'border-transparent text-fg-muted hover:text-fg')}>{label}</a>)}</nav>
          <Button size="xs" variant="ghost" className="mt-4" onClick={() => window.print()}><Printer /> Print / save as PDF</Button>
        </div>
      </aside>
      <article className="min-w-0 pb-24">
        <div className="mb-8">
          <div className="flex items-center gap-2"><Badge tone="accent">Operator manual</Badge><span className="text-xs text-fg-subtle">v1 · September 2026</span></div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Using GTMOS</h1>
          <P className="text-fg-muted">Everything you need to run signal-driven outbound from this dashboard: setting it up, the daily loop, what every screen does, how the agents decide, and how to fix the common snags. Share this page with anyone who will operate the system.</P>
        </div>

        {/* ---------------------------------------------------------------- */}
        <H2 id="what">What GTMOS is</H2>
        <P>GTMOS is an <b>account-first, signal-driven</b> outbound operating system. Instead of blasting a lead list, it watches a universe of target accounts for evidence that a buying window has opened, activates the ones worth pursuing, works out who to contact and what to say, runs email through Manyreach and LinkedIn through you, classifies every reply, and learns which segments, signals and messages actually produce pipeline.</P>
        <Flow steps={['Define ICP', 'Source accounts (Apollo)', 'Monitor signals', 'Score & activate', 'Buying committee', 'Research → strategy', 'Draft + QA', 'Email (Manyreach) + LinkedIn tasks', 'Reply → classify', 'Meeting → opportunity', 'Learn']} />
        <P>It answers seven questions continuously: who to target, why now, who inside the account, what to say, which channel, what happens next, and which patterns are producing qualified pipeline.</P>
        <Callout tone="info" title="Division of labour">The system does sourcing, enrichment, scoring, research, drafting, QA, classification, CRM logging and reporting on its own. <b>You</b> approve Tier A messaging, handle positive replies and commercial conversations, execute LinkedIn actions, and qualify meetings. Nothing is sent to a prospect without passing QA, and nothing high-touch is sent without your approval.</Callout>

        {/* ---------------------------------------------------------------- */}
        <H2 id="quickstart">Quick start (first hour)</H2>
        <Steps items={[
          { title: <>Check integrations in <Link href="/settings" className="text-accent underline">Settings → Integrations</Link></>, body: 'Apollo, Manyreach, Claude and the database each show a green check when the key is accepted. Apollo must be green before you can source accounts. Keys live in environment variables; the UI only shows them masked.' },
          { title: 'Fill in Settings → Offer & sender', body: 'Product, company, your name and title, a one-paragraph value proposition, 3–5 proof points you can defend, and competitor names. Agents ground every hypothesis and message in this. The QA agent rejects any claim that is not in your proof points, so an empty list produces deliberately claim-free copy.' },
          { title: <>Create an ICP in <Link href="/icps" className="text-accent underline">ICPs</Link></>, body: 'Type your market in one sentence (“US B2B SaaS, 100–500 employees, 20+ sellers, Salesforce installed, target CRO / VP Sales / VP RevOps”) and press Draft with ICP Agent. Review the structured filters and personas, then Create. Preview TAM shows how many companies Apollo matches.' },
          { title: 'Source accounts', body: 'Source accounts pulls one or more pages of companies from Apollo (1 credit per page, up to 100 companies per page). Every account gets a Fit score against the ICP. The top-fit accounts are queued for enrichment (1 credit each) within your daily budget.' },
          { title: 'Let signals accumulate, or activate manually', body: 'Nightly polling pulls news, leadership changes, funding and hiring signals from Apollo for monitored accounts. Activation rules (Signals → Rules) promote accounts automatically. To move faster, open an account and press Activate: the pipeline discovers contacts, researches, sets a strategy and picks a next best action in about a minute.' },
          { title: <>Create a campaign in <Link href="/campaigns" className="text-accent underline">Campaigns</Link> and link it to Manyreach</>, body: 'A campaign is a commercial hypothesis: segment × persona × trigger × problem × angle × offer × CTA. Pick the Manyreach campaign that should send it. Make sure that Manyreach campaign’s email steps use the merge fields GTMOS fills (see Integrations → Manyreach below).' },
          { title: 'Enroll the first contact', body: 'On the account page press Enroll, choose the campaign and contact. The Messaging Agent drafts each email step, the QA Agent checks it, and the result lands in Outreach on the account. Tier A accounts and anything QA flags wait for your approval under Tasks → Approvals. Approving pushes the prospect and the drafted copy to Manyreach.' },
          { title: 'Work the inbox', body: 'Replies arrive from the Manyreach webhook or the 15-minute sync. The Reply Agent classifies them, stops or pauses the sequence, opens tasks and drafts a response. Book the meeting from the reply, then qualify it under Meetings to create an opportunity.' },
        ]} />
        <Callout tone="warning" title="Before the first real send">Keep <b>Auto-enroll</b> off (Settings → Guardrails) for the first few accounts so you review every draft. Turn it on once the copy is consistently right.</Callout>

        {/* ---------------------------------------------------------------- */}
        <H2 id="concepts">Core concepts</H2>
        <H3>Account lifecycle</H3>
        <P>Every account is in exactly one state. The happy path runs left to right; parking states sit alongside.</P>
        <Flow steps={['discovered', 'enriched', 'monitoring', 'activated', 'researched', 'ready', 'contacted', 'engaged', 'qualified', 'meeting', 'opportunity', 'customer']} />
        <Kv items={[
          ['monitoring', 'Sourced and scored; watching for signals. Nothing is sent.'],
          ['activated', 'A rule fired or you pressed Activate. The pipeline (contacts → research → strategy → next action) runs.'],
          ['ready', 'Research and strategy exist; the account can be enrolled.'],
          ['contacted / engaged', 'At least one message has gone out / at least one reply has come back.'],
          ['nurture', 'Not now. Kept scored; no outreach until you move it back.'],
          ['disqualified · unsubscribed · suppressed · lost', 'Terminal-ish states. Suppressed and unsubscribed are never contacted again.'],
        ]} />
        <H3>Scores</H3>
        <P>Scores are components, not a black box. Each is 0–100 and shown as a chip on the account.</P>
        <Table head={['Score', 'Weight', 'Comes from']} rows={[
          ['Fit', '35%', 'How well the account matches the active ICP: industry, size, geography, technologies, sales team size, funding. Excluded domains or technologies force 0.'],
          ['Intent', '25%', 'First-party intent signals: pricing page visits, demo requests, comparison pages, multiple visitors. Sent via the intent webhook or logged manually.'],
          ['Timing', '20%', 'Company-change, leadership, hiring and technology signals: new CRO, SDR hiring spike, funding, competitor installed.'],
          ['Engagement', '10%', 'Outreach engagement: opens, clicks, replies, LinkedIn accepts.'],
          ['Relationship', '10%', 'Manual for now (prior relationship, referral).'],
          ['Opportunity', '—', 'The weighted sum minus a penalty of up to 30 points for negative signals (layoffs, budget freeze, negative reply, bought competitor).'],
          ['Velocity', '—', 'Opportunity today minus opportunity seven days ago. Rising accounts rank above static ones with the same score.'],
        ]} />
        <H3>Signals</H3>
        <P>A signal is dated evidence with a type, source, strength, relevance and confidence. Its effective value is <Code>strength × relevance × confidence × recency decay</Code>, where decay halves every half-life (14 days for intent, 45 for hiring, 60–120 for company and technology changes). Several signals in one dimension combine with saturation, so one strong signal is worth about 85 points and three medium ones a little more. Negative signals subtract.</P>
        <P>Sources: Apollo news and job postings (nightly poll, ~2 credits per account), Apollo enrichment (funding events, headcount growth, competitor tech), Manyreach engagement (opens, clicks, replies), LinkedIn outcomes you log, the website intent webhook, and manual logging on the account.</P>
        <H3>Activation rules</H3>
        <P>Rules turn evidence into action. Conditions inside a rule are ANDed; rules are ORed. When any active rule matches an account in monitoring, the account activates with the rule’s tier and the pipeline runs. Defaults shipped: <i>Fit ≥ 80 and Opportunity ≥ 75</i>; <i>2+ pricing page visits and Fit ≥ 70</i> (Tier A); <i>new CRO within 60 days + sales hiring + Fit ≥ 75</i> (Tier A). Edit or add rules under Signals → Activation rules, and press <b>Evaluate now</b> to run them across the universe.</P>
        <H3>Tiers</H3>
        <P><b>Tier B</b> is standard automation: drafts that pass QA go straight to Manyreach (if Auto-enroll is on). <b>Tier A</b> is high-touch: every message waits for your approval, regardless of QA. The Strategy Agent assigns the tier (Opportunity ≥ 80 or a strong buying-window signal → A); rules and campaigns can also set it.</P>
        <H3>Buying committee</H3>
        <P>Contacts carry a persona (from your ICP) and a committee role: economic buyer, champion, operational owner, user, influencer, technical buyer, blocker. Roles are inferred from titles and editable. One contact is <b>primary</b>; the Strategy Agent chooses it and it is the default for enrollment.</P>

        {/* ---------------------------------------------------------------- */}
        <H2 id="daily">Daily workflow</H2>
        <P>Open <Link href="/" className="text-accent underline">Home</Link>. It is ordered the way you should work:</P>
        <Steps items={[
          { title: 'Positive replies', body: 'Interested, meeting requests, referrals. Open each, use the suggested reply, book the meeting from the thread.' },
          { title: 'Awaiting your approval', body: 'Tier A drafts and anything QA flagged. Read, edit inline if needed, Approve & send or Reject.' },
          { title: 'Follow-ups due', body: 'Tasks created by replies (questions, “not now”, out of office).' },
          { title: 'LinkedIn tasks', body: 'Connection requests and messages with drafted copy. Copy, act in LinkedIn, log the outcome.' },
          { title: 'Meetings today', body: 'Prep notes live on the account (hypothesis, objections, proof).' },
          { title: 'High-intent and newly activated accounts', body: 'Review why-now, decide whether to enroll or nurture.' },
          { title: 'Deliverability warnings and agent recommendations', body: 'Mailbox health drops and Optimization Agent suggestions (approve or reject).' },
        ]} />
        <Muted>Meanwhile the worker keeps sourcing, enriching, polling signals, rescoring, syncing Manyreach, drafting LinkedIn copy and classifying replies.</Muted>

        {/* ---------------------------------------------------------------- */}
        <H2 id="modules">Module guide</H2>
        <H3 id="m-home">Home</H3>
        <P>KPI strip (qualified meetings, pipeline, positive replies, high-intent accounts, activations, LinkedIn tasks, follow-ups, attention items) plus the prioritized queues above. Every tile is clickable.</P>
        <H3 id="m-accounts">Accounts</H3>
        <P>The target universe. Filter by lifecycle group, search, sort by opportunity / velocity / fit. Each row shows the five component scores, opportunity with velocity, why-now, size and contact count. The row menu runs any action without leaving the list.</P>
        <P>The <b>account workspace</b> (click a row) has tabs:</P>
        <Kv items={[
          ['Overview', 'Why now, sales hypothesis, strategy, next best action, buying committee, score breakdown (with the fit reasons), firmographics and technologies, 30-day score trend.'],
          ['People', 'Contacts with persona, role (editable), email status, LinkedIn link, “Mark connected”, set primary, suppress, add manually, or Discover via Apollo.'],
          ['Signals', 'Every signal with strength / relevance / confidence / impact / expiry. Log a signal manually or Poll Apollo.'],
          ['Activity', 'Unified timeline: sourcing, enrichment, signals, score changes, research, drafts and QA verdicts, sends, opens, replies, LinkedIn actions, tasks, meetings, opportunities, notes.'],
          ['Outreach', 'Enrollments with every drafted step, QA verdict and issues. Edit drafts while in QA, Approve & send, Reject, Stop.'],
          ['CRM', 'Opportunities, meetings (book), open tasks (complete).'],
          ['Notes', 'Free-form account memory.'],
        ]} />
        <P>Header actions: <b>Activate</b> (pre-activation states), <b>Run pipeline</b>, <b>Enroll</b>, <b>Research</b>, and the menu: Enrich (Apollo), Poll signals, Discover contacts, Rescore, Strategy, Next best action, Move to nurture, Suppress.</P>
        <H3 id="m-contacts">Contacts</H3>
        <P>All buying-committee members across accounts, searchable, filterable by role. Contacts always belong to an account; add them from the account’s People tab.</P>
        <H3 id="m-signals">Signals</H3>
        <P><b>Feed</b>: every signal across the universe with type, impact and source, filterable by category. <b>Activation rules</b>: toggle, create (field / operator / value, with signal-type conditions), delete, and Evaluate now.</P>
        <H3 id="m-icps">ICPs</H3>
        <P>Natural-language input → ICP Agent → editable structured filters (industries/keywords, geography, employee and sales-team ranges, technologies to include/exclude, funding stages, excluded domains) and personas (title, alternative titles, committee role, priority 1–10). Save as new version, Clone, toggle Active. Preview TAM (1 credit), Source accounts (pages × per-page), Rescore accounts after changing filters.</P>
        <H3 id="m-campaigns">Campaigns</H3>
        <P>Each card is a hypothesis with live stats (enrolled, sent, opened, clicked, replied, positive, meetings, bounced) synced from Manyreach. The detail page lets you edit the hypothesis, change the Manyreach link and sequence, and review every enrollment’s drafts with Approve / Reject / Stop. Status follows the Manyreach campaign after sync.</P>
        <Callout tone="info" title="Merge fields GTMOS sends to Manyreach">
          <Code>ICEBREAKER</Code> and <Code>Remarks</Code> (subject and body of email step 1, matching your existing campaigns), plus <Code>EMAIL1_SUBJECT</Code>, <Code>EMAIL1_BODY</Code>, <Code>EMAIL4_BODY</Code>, <Code>EMAIL6_BODY</Code>, <Code>EMAIL7_BODY</Code>… (one per email step position in the sequence). Reference them as <Code>{'{{EMAIL4_BODY}}'}</Code> in the Manyreach follow-up steps, or turn off “Generate all email follow-ups” and let Manyreach’s own follow-ups run.
        </Callout>
        <H3 id="m-sequences">Sequences</H3>
        <P>Email and LinkedIn as one timeline: day offset, type (email, LinkedIn research / connect / message, call, wait) and a label describing the intent of the step. Email steps are drafted per contact at enrollment; LinkedIn and call steps become dated tasks. Stop-on-reply and “replace the scheduled LinkedIn message with a contextual one when the connection is accepted” are on by default.</P>
        <H3 id="m-linkedin">LinkedIn Tasks</H3>
        <P>Human-executed by design: no automation, no scraping. Each card has the profile link, drafted copy (generate or redraft with the agent, edit freely, copy), and an outcome selector. Logging “accepted” marks the contact connected and pauses the generic sequence; “replied” creates an engagement signal.</P>
        <H3 id="m-inbox">Inbox</H3>
        <P>Filters: Needs attention, Positive, Handled, All. The thread view shows the conversation (your messages and theirs), the classification with confidence, summary, next action, referral extraction, a suggested reply to copy, and actions: Book meeting, Create task, Snooze, Suppress, override classification, Mark handled. Log LinkedIn replies manually with the button in the header.</P>
        <H3 id="m-pipeline">Pipeline</H3>
        <P>Kanban: qualified → discovery → solution → proposal → negotiation → won / lost. Drag or use the arrows. Cards show value, probability, source campaign and source signal. Won moves the account to customer; lost to lost.</P>
        <H3 id="m-meetings">Meetings</H3>
        <P>Upcoming and past. Every meeting records source campaign and top signal. <b>Qualify</b> marks qualified / not qualified, captures notes and next step, and creates the opportunity.</P>
        <H3 id="m-tasks">Tasks</H3>
        <P>Approvals (drafts waiting for you), Follow-ups, Prep & research, All open, Done. Approval cards show every draft with QA issues and Approve & send / Reject / Edit drafts.</P>
        <H3 id="m-analytics">Analytics</H3>
        <P>Period selector. Executive numbers and rates; Funnel (target → activated → contacted → engaged → positive → meeting → qualified → opportunity); Segments (company size), Signals (which buying windows convert), Messaging (angle of the first email), Personas, Channels (sequence pattern), Deliverability (mailbox health with pause). Rows with fewer than 30 contacted are flagged as not yet significant.</P>
        <H3 id="m-agents">Agents</H3>
        <P>Every agent’s contract (goal, tools, policies, allowed actions, escalation, evaluation), run history with inputs, outputs, tokens and latency, the Optimization Agent’s recommendations (approve / reject), and the job queues with “Run now” for sync, maintenance, drafting and optimisation.</P>
        <H3 id="m-settings">Settings</H3>
        <P>Integrations status and webhook URLs; Offer & sender; Guardrails (auto-enroll, Tier A review, follow-up generation, message length caps, contact-pressure limits, Apollo daily budget and polling); Scoring weights; Suppression list; Integration logs (every API call, redacted).</P>

        {/* ---------------------------------------------------------------- */}
        <H2 id="agents">Agents & guardrails</H2>
        <P>Agents reason; they never change data directly. Every output is a structured object that passes a policy check before a worker applies it, and every run is logged.</P>
        <Table head={['Agent', 'What it does', 'When it runs']} rows={[
          ['ICP', 'Turns a sentence into structured filters and personas.', 'ICP builder “Draft / Refine”.'],
          ['Sourcing (system)', 'ICP → Apollo search → deduped accounts with Fit.', 'Source accounts.'],
          ['Signal', 'Maps raw news/job items to the signal taxonomy.', 'Signal polling (deterministic mapping first).'],
          ['Scoring (system)', 'Fit, Intent, Timing, Engagement, Relationship → Opportunity, velocity, activation rules.', 'Every signal, enrichment, nightly.'],
          ['Research', 'Sales hypothesis: problem, persona pain, why now, KPI, objection, angle, proof, CTA, confidence.', 'Activation pipeline, Research button.'],
          ['Sales Strategy', 'Primary/secondary persona and contact, channel order, angle, personalization anchor, Tier A/B.', 'After research.'],
          ['Messaging', 'Observation → problem hypothesis → relevant value → low-friction CTA. Word/character caps.', 'Enrollment (each email step), LinkedIn task drafting.'],
          ['QA / Policy', 'Deterministic gates (suppression, contact pressure, invalid email, duplicates, length, wrong name) then a model check for hallucinated or unsupported claims. Verdicts: approve, rewrite, research_more, suppress, human_review.', 'Every draft, before anything reaches Manyreach.'],
          ['Reply', 'Classifies into 14 classes, decides next action, drafts a response, extracts referrals. OOO, bounces and unsubscribes are handled deterministically.', 'Every inbound reply.'],
          ['Next Best Action', 'Exactly one recommended action per account with reasons.', 'Pipeline, state changes, on demand.'],
          ['Optimization', 'Compares segments, signals, angles, personas, channels, mailboxes; proposes reallocations and experiments.', 'Mondays 06:00 or Run now. Needs your approval.'],
        ]} />
        <H3>Human handoff</H3>
        <Kv items={[
          ['Autonomous', 'Sourcing, enrichment, dedupe, scoring, research, drafting, reply classification, CRM logging, analytics.'],
          ['Within guardrails', 'Tier B enrollment (if Auto-enroll is on), follow-up scheduling, OOO handling, suppression.'],
          ['Always you', 'Positive replies, Tier A messaging, complex objections, LinkedIn sends, pricing questions, meeting qualification, commercial conversations.'],
        ]} />
        <H3>Contact pressure & suppression</H3>
        <P>Defaults: max 4 touches per person and 8 per account in 14 days. Any reply pauses automation; positive replies stop the sequence and hand off; unsubscribes and bounces suppress the email permanently; referrals create a contact to activate. QA enforces all of it before a send.</P>

        {/* ---------------------------------------------------------------- */}
        <H2 id="integrations">Integrations setup</H2>
        <H3>Apollo</H3>
        <P>Generate an API key in Apollo (Settings → Integrations → API) and set <Code>APOLLO_API_KEY</Code>. Settings → Integrations shows “Key accepted” when it works; “Key rejected” means the key is wrong or the plan has no API access.</P>
        <Table head={['Action', 'Endpoint', 'Cost']} rows={[
          ['Preview TAM / Source accounts', 'organization search', '1 credit per page (≤100 companies)'],
          ['Enrich account', 'organization enrich', '1 credit per account'],
          ['Discover contacts', 'people search (free) + people match', '1 credit per revealed contact (+8 if a phone is returned)'],
          ['Poll signals', 'news articles + job postings', '~2 credits per account'],
        ]} />
        <P>The daily credit budget (Settings → Guardrails) caps automatic enrichment and nightly polling. Every call is visible under Settings → Integration logs.</P>
        <H3>Manyreach</H3>
        <P>Set <Code>MANYREACH_API_KEY</Code> (Manyreach → Account → API). GTMOS reads your campaigns, senders and prospect statuses, pushes prospects into a campaign with merge fields, stops prospects on reply, and reads message history to ingest replies.</P>
        <Steps items={[
          { title: 'Link each GTMOS campaign to a Manyreach campaign', body: 'Campaigns → New campaign → Manyreach campaign dropdown. Unlinked campaigns only produce drafts.' },
          { title: 'Use the merge fields in the Manyreach templates', body: 'Subject {{ICEBREAKER}}, body {{Remarks}} for step 1; {{EMAIL4_BODY}} etc. for follow-ups (positions come from the GTMOS sequence). Or disable follow-up generation and keep Manyreach’s own follow-ups.' },
          { title: 'Add the webhook', body: 'Manyreach → Settings → Webhooks → URL shown in Settings → Integrations (…/webhooks/manyreach). Select reply, bounce, unsubscribe, open and click events. Optionally set MANYREACH_WEBHOOK_SECRET and send it as an x-signature HMAC header.' },
          { title: 'Keep the 15-minute sync as a safety net', body: 'The worker syncs campaign stats, senders (mailbox health) and prospect statuses, and pulls new replies for prospects Manyreach marks as replied.' },
        ]} />
        <Callout tone="warning">Manyreach’s API cannot send a reply. Copy the suggested reply from the inbox into Manyreach or your mail client.</Callout>
        <H3>Claude</H3>
        <P>Set <Code>ANTHROPIC_API_KEY</Code>; <Code>AI_MODEL</Code> defaults to <Code>claude-opus-5</Code>. Typical costs: research or strategy ≈ 10–20 s, each email draft plus QA ≈ 25 s, reply classification ≈ 7 s. Runs and token counts are on the Agents page.</P>
        <H3>Website intent</H3>
        <P>Post first-party intent events to the intent webhook and they become signals on the matching account (by domain or known email):</P>
        <Code block>{`POST https://gtmos-api.vercel.app/webhooks/intent
Content-Type: application/json

{ "domain": "acme.com", "type": "pricing_page_visit", "url": "/pricing" }

types: website_visit · pricing_page_visit · case_study_view · competitor_page_view · comparison_page_view · demo_request · content_download`}</Code>

        {/* ---------------------------------------------------------------- */}
        <H2 id="automation">Automation & schedules</H2>
        <P>A single worker process owns the schedules and long pipelines. It must be running for anything automatic to happen. Start it with <Code>pnpm worker</Code> from the repo, or host it on Railway / Fly with the same environment variables.</P>
        <Table head={['Job', 'Schedule', 'What it does']} rows={[
          ['sync-manyreach', 'every 15 min', 'Campaign stats, senders → mailbox health, prospect statuses (sent/open/click/bounce/reply), new replies.'],
          ['sequence-step', 'hourly', 'Drafts LinkedIn copy for tasks due in the next 12 hours.'],
          ['daily-maintenance', '03:00', 'Rescore every active account, snapshot scores for velocity, queue budgeted Apollo signal polls for accounts not polled in 6 days.'],
          ['optimize', 'Mondays 06:00', 'Optimization Agent → recommendations (pending your approval).'],
          ['activation-pipeline', 'on activation', 'Contacts → research → strategy → next best action → auto-enroll or review task.'],
          ['enroll', 'on enroll', 'Strategy → per-step drafts → QA → Manyreach push → LinkedIn tasks. Resumable if interrupted.'],
        ]} />
        <P>Queue health and “Run now” buttons are under Agents → Jobs. If the worker is offline, enroll and pipeline requests from the UI run inline instead (slower, but nothing is lost).</P>

        {/* ---------------------------------------------------------------- */}
        <H2 id="troubleshooting">Troubleshooting</H2>
        <Kv items={[
          ['“Key rejected by Apollo”', 'Regenerate the key in Apollo and confirm the plan includes API access; search endpoints need a master key. Update APOLLO_API_KEY locally and on Vercel, then restart / redeploy.'],
          ['“Couldn’t load data” on every page', 'The API is unreachable or the database refused the connection. Check Settings → Integrations (if it loads) or the API /health URL. Connection-limit errors from the pooler mean too many clients: keep pools small and only one worker running.'],
          ['Nothing activates', 'Rules need scores. Enrich accounts (Fit needs firmographics), poll signals, then Signals → Rules → Evaluate now. Lower thresholds if the universe is small.'],
          ['Drafts stuck in QA / “awaiting approval”', 'Tier A always waits for you. Open Tasks → Approvals, read the QA issues, edit or approve. If the verdict was research_more, run Research and enroll again.'],
          ['Enrolled but nothing in Manyreach', 'The campaign is not linked to a Manyreach campaign, the contact has no email, or the push failed (see the enrollment title on the Activity tab and Settings → Integration logs).'],
          ['Replies not appearing', 'Add the Manyreach webhook or wait for the 15-minute sync (worker must be running). Replies are matched by the contact’s email.'],
          ['Prospect got a message they should not have', 'Suppress the contact or account (menu). Add the domain to Settings → Suppressions. Pressure limits are in Guardrails.'],
          ['Agent errors', 'Agents page → Runs shows the error. Timeouts are 120 s per call; the job retries up to three times.'],
        ]} />

        {/* ---------------------------------------------------------------- */}
        <H2 id="glossary">Glossary</H2>
        <Kv items={[
          ['ICP', 'Ideal customer profile: structured company filters plus personas.'],
          ['TAM', 'Companies Apollo matches for the ICP.'],
          ['Signal', 'Dated evidence that a buying window may exist; decays over time.'],
          ['Why now', 'The agent’s one-paragraph reading of the signals for an account.'],
          ['Sales hypothesis', 'Likely problem, pain, KPI, objection, angle, proof and CTA for a persona.'],
          ['Strategy', 'Who to contact first, channel order, angle and tier.'],
          ['Next best action', 'The single recommended next step for an account.'],
          ['Enrollment', 'A contact moving through a campaign’s sequence.'],
          ['Tier A / B', 'Human-reviewed high-touch vs. standard automation.'],
          ['Contact pressure', 'Touch limits per person and per account in a rolling window.'],
          ['Merge field', 'A placeholder in a Manyreach template that GTMOS fills per prospect.'],
        ]} />
        <div className="mt-16 border-t border-border pt-6 text-xs text-fg-subtle">GTMOS · Agentic Outbound GTM Operating System · This manual lives in the app at <Code>/docs</Code> and is safe to share with operators.</div>
      </article>
    </div>
  )
}
