# PRD — Agentic Outbound GTMOS

**Product Name:** Agentic Outbound GTMOS  
**Version:** 1.0  
**Status:** Draft  
**Primary User:** Founder / B2B Sales Operator  
**Primary Objective:** Generate qualified B2B leads and meetings through cold email and LinkedIn using a custom, signal-driven GTM operating system.

---

## 1. Executive Summary

The Agentic Outbound GTMOS is a custom B2B sales platform that combines:

- ICP definition
- account sourcing
- contact discovery
- intent and signal tracking
- AI research
- account and lead scoring
- cold email orchestration
- LinkedIn task orchestration
- reply management
- lightweight CRM
- pipeline tracking
- analytics
- agentic recommendations

The product is designed around an **account-first, signal-driven outbound motion**, not a traditional bulk lead-list workflow.

The system should continuously answer:

1. Who should I target?
2. Why should I target them now?
3. Who inside the account should I contact?
4. What should I say?
5. Which channel should I use?
6. What should happen next?
7. Which GTM patterns are actually producing qualified pipeline?

The product should eventually allow the user to spend most of their time on buyer conversations, while the system handles sourcing, monitoring, research, sequencing, logging, classification, and optimization.

---

## 2. Product Vision

Build a personal GTM operating system that transforms a target market into qualified sales conversations.

```text
DEFINE ICP
    ↓
BUILD TARGET ACCOUNT UNIVERSE
    ↓
MONITOR SIGNALS + INTENT
    ↓
PRIORITIZE ACCOUNTS
    ↓
IDENTIFY BUYING COMMITTEE
    ↓
RESEARCH ACCOUNT
    ↓
FORM SALES HYPOTHESIS
    ↓
RUN EMAIL + LINKEDIN OUTREACH
    ↓
TRACK ENGAGEMENT
    ↓
CLASSIFY REPLIES
    ↓
RECOMMEND NEXT BEST ACTION
    ↓
BOOK MEETING
    ↓
QUALIFY
    ↓
CREATE OPPORTUNITY
    ↓
LEARN WHAT WORKS
```

---

## 3. Product Thesis

The core thesis is:

> ICP tells us who *could* buy.  
> Intent tells us who appears interested.  
> Signals tell us who may have a reason to buy *now*.  
> Outreach converts those buying windows into conversations.

The system should therefore operate on four core dimensions:

```text
FIT
+
INTENT
+
TIMING
+
ENGAGEMENT
```

with relationship data added when available.

---

## 4. Goals

### 4.1 Primary Goal

Generate more qualified B2B meetings and pipeline from cold outbound.

### 4.2 Secondary Goals

- reduce manual prospecting work
- reduce research time per account
- improve personalization quality
- improve prioritization
- increase positive reply rate
- increase meeting rate
- improve follow-up consistency
- unify email and LinkedIn activity
- centralize account memory
- identify high-performing ICP segments
- identify high-performing intent signals
- identify high-performing messaging angles
- improve pipeline attribution

---

## 5. Non-Goals for V1

The product should not initially attempt to become:

- a full Salesforce replacement
- a marketing automation platform
- a dialer
- a customer success platform
- a complex workflow builder
- a full BI product
- a social scraping bot
- a mass LinkedIn automation system
- a general-purpose AI assistant
- an enterprise permissioning suite

V1 should focus on:

> Target account → outreach → reply → meeting → opportunity.

---

## 6. North-Star Metric

**Qualified pipeline generated per 1,000 target accounts**

Secondary metrics:

- positive reply rate
- qualified meeting rate
- opportunity conversion rate
- pipeline per campaign
- pipeline per signal
- pipeline per persona
- pipeline per messaging angle
- cost per meeting
- cost per opportunity
- response time to positive replies
- account activation rate
- signal-to-meeting conversion

---

## 7. Core User Journey

### 7.1 User Intent

The user starts with a goal such as:

> Generate 15 qualified meetings this month from B2B SaaS companies with 100–500 employees.

### 7.2 System Workflow

```text
USER GOAL
   ↓
ICP CREATION
   ↓
APOLLO ACCOUNT SOURCING
   ↓
ACCOUNT ENRICHMENT
   ↓
SIGNAL MONITORING
   ↓
OPPORTUNITY SCORING
   ↓
ACCOUNT ACTIVATION
   ↓
CONTACT DISCOVERY
   ↓
BUYING COMMITTEE MAPPING
   ↓
AI RESEARCH
   ↓
SALES HYPOTHESIS
   ↓
MESSAGE STRATEGY
   ↓
EMAIL + LINKEDIN SEQUENCE
   ↓
REPLY / ENGAGEMENT
   ↓
NEXT BEST ACTION
   ↓
MEETING
   ↓
CRM / OPPORTUNITY
   ↓
ANALYTICS + LEARNING
```

---

# 8. Core Product Modules

The platform should contain the following top-level modules:

```text
HOME

TARGET
  Accounts
  Contacts
  Signals

OUTREACH
  Campaigns
  Sequences
  LinkedIn Tasks

INBOX

CRM
  Pipeline
  Meetings

ANALYTICS

AGENTS

SETTINGS
```

---

# 9. Home / GTM Command Center

The Home screen should show the user's highest-priority work and overall outbound health.

### 9.1 Required Widgets

- qualified meetings this month
- pipeline generated
- positive replies
- high-intent accounts
- newly activated accounts
- LinkedIn tasks
- follow-ups due
- meetings today
- inbox requiring attention
- deliverability warnings
- agent recommendations

### 9.2 Example

```text
TODAY

8 positive replies

14 high-intent accounts

23 LinkedIn connection tasks

11 LinkedIn message tasks

7 warm follow-ups

3 meetings today

$82K new pipeline this week
```

---

# 10. ICP Builder

The ICP Builder converts the user's sales strategy into structured filters.

### 10.1 Input

Natural language, for example:

> Target US-based B2B SaaS companies with 100–500 employees, 20+ sellers, Salesforce installed, and target CRO, VP Sales and VP RevOps.

### 10.2 Output

Structured ICP object:

```yaml
company:
  industries:
    - B2B SaaS
    - Software
  employees:
    min: 100
    max: 500
  geography:
    - United States
  technologies:
    include:
      - Salesforce
  sales_team_size:
    min: 20

personas:
  - CRO
  - VP Sales
  - VP Revenue Operations
```

### 10.3 Functional Requirements

- free-text ICP input
- structured field editing
- save multiple ICPs
- clone ICP
- activate/deactivate ICP
- preview expected TAM
- sync filters to Apollo
- score accounts against ICP
- version ICP changes over time

---

# 11. Account Discovery

Account discovery should be **company-first**.

### 11.1 Workflow

```text
ICP
 ↓
Apollo company search
 ↓
account enrichment
 ↓
deduplication
 ↓
fit scoring
 ↓
signal monitoring
 ↓
activation
 ↓
contact discovery
```

### 11.2 Account Fields

- company name
- domain
- Apollo ID
- industry
- employee count
- revenue range
- HQ location
- funding stage
- technologies
- sales team size
- growth indicators
- ICP score
- intent score
- timing score
- engagement score
- relationship score
- opportunity score
- signal velocity
- lifecycle state
- owner
- created date
- last enriched date

---

# 12. Signal & Intent Engine

The Signal Engine continuously monitors accounts for evidence that a buying window may exist.

## 12.1 Signal Categories

### Fit Signals

- industry
- company size
- geography
- revenue
- technology stack
- department size
- growth stage
- business model

### Company Change Signals

- funding
- M&A
- expansion
- layoffs
- restructuring
- product launch
- new office
- market expansion

### Leadership Signals

- new CRO
- new VP Sales
- new VP RevOps
- new CMO
- new sales leader
- new operations leader

### Hiring Signals

- sales hiring spike
- SDR hiring
- RevOps hiring
- marketing hiring
- technical hiring related to category

### Technology Signals

- CRM adoption
- CRM migration
- sales engagement tool detected
- competitor installed
- competitor removed
- new infrastructure or data platform

### First-Party Intent

- website visit
- pricing page visit
- case study view
- competitor page view
- comparison page view
- demo request
- content download
- multiple employees from same account visiting

### Outreach Engagement

- email delivered
- reply
- positive reply
- click
- referral
- meeting booked
- LinkedIn connection accepted
- LinkedIn reply

### Negative Signals

- unsubscribe
- recent layoffs
- budget freeze
- company downsizing
- strong negative reply
- recently purchased competitor
- unreachable account

---

# 13. Signal Scoring

Signals must not be treated equally.

Each signal should store:

- type
- source
- strength
- relevance
- confidence
- detected_at
- expires_at
- recency decay
- score impact

### 13.1 Effective Signal Model

```text
effective_signal_score =
base_strength
× relevance
× confidence
× recency_decay
```

### 13.2 Example

```json
{
  "type": "leadership_change",
  "signal": "new_cro",
  "strength": 0.90,
  "relevance": 0.95,
  "confidence": 0.97,
  "score_delta": 14
}
```

---

# 14. Account Opportunity Score

The system should expose component scores, not a black-box number.

Suggested weighting:

```text
Fit            35%
Intent         25%
Timing         20%
Engagement     10%
Relationship   10%
```

Example:

```text
ACME

Fit              92
Intent           73
Timing           91
Engagement       42
Relationship     20

Opportunity      79
Signal Velocity +27
```

---

# 15. Signal Velocity

Signal velocity measures score movement over time.

Example:

```text
Last week: 54
Today:     81

Signal Velocity: +27
```

Accounts with rapidly increasing intent or timing signals should be prioritized above static accounts with similar absolute scores.

---

# 16. Account Activation

Accounts should move from monitoring to active outbound when defined conditions are met.

Example activation rules:

```text
IF fit_score >= 80
AND opportunity_score >= 75
THEN activate

OR

IF pricing_page_visits >= 2
AND fit_score >= 70
THEN activate

OR

IF new_cro = true
AND sales_hiring_growth > 15%
AND fit_score >= 75
THEN activate
```

Once activated:

1. identify target personas
2. discover contacts
3. enrich contact data
4. generate research
5. generate sales hypothesis
6. choose outreach strategy
7. enroll into sequence

---

# 17. Account Workspace

Each account should have one unified workspace.

### Tabs

- Overview
- People
- Signals
- Activity
- Outreach
- CRM
- Notes

### 17.1 Overview

Show:

- company info
- ICP score
- opportunity score
- signal velocity
- why now
- sales hypothesis
- buying committee
- current campaign
- next best action
- owner
- pipeline stage

### 17.2 Example

```text
ACME

Opportunity Score: 84
Signal Velocity: +18

WHY NOW
New CRO + SDR hiring + pricing activity

SALES HYPOTHESIS
Likely trying to improve outbound productivity
without proportionally increasing SDR headcount.

NEXT BEST ACTION
Contact VP RevOps via email.
Add CRO LinkedIn task in 48 hours.
```

---

# 18. Buying Committee Mapping

Contacts should be mapped into roles:

- economic buyer
- champion
- operational owner
- user
- influencer
- technical buyer
- blocker

Example:

```text
CRO
Economic Buyer

VP RevOps
Champion

Head of SDR
User

VP Sales
Influencer
```

The system should decide:

- who to contact first
- who to multithread later
- which persona needs which angle

---

# 19. Research Agent

The Research Agent should create structured sales context.

### Input

- account data
- contact data
- ICP
- signals
- persona
- offer
- value proposition
- available proof points

### Output

- likely business problem
- likely persona pain
- why now
- relevant signal
- likely KPI
- likely objection
- best angle
- proof point
- CTA
- confidence

Example:

```json
{
  "persona": "VP Revenue Operations",
  "problem_hypothesis": "Outbound capacity is not scaling as fast as sales headcount",
  "why_now": "New CRO plus growing SDR team",
  "best_angle": "Pipeline productivity",
  "cta": "Worth comparing your current outbound workflow?"
}
```

---

# 20. Sales Strategy Agent

This agent should decide how to approach the account before copy is written.

### Required Output

- primary persona
- secondary persona
- channel order
- pain
- angle
- proof
- CTA
- personalization anchor
- whether account should receive Tier A or Tier B treatment

### Example

```text
Primary persona: VP RevOps
Secondary persona: CRO

Primary angle: Pipeline per SDR

Channel strategy:
Email → LinkedIn → Email

CTA:
15-minute workflow comparison
```

---

# 21. Campaign Builder

A campaign represents a **commercial hypothesis**, not just a set of emails.

### Campaign Schema

```yaml
segment: Series A-C B2B SaaS
persona: VP RevOps
trigger: new CRO or sales hiring
problem: scaling outbound efficiently
angle: pipeline per SDR
offer: agentic GTMOS
cta: 15-minute workflow comparison
```

### 21.1 Campaign Variants

Test:

- pain
- angle
- proof
- CTA
- sequence structure
- channel order

Example angles:

- reduce SDR research
- increase account coverage
- improve pipeline per rep
- reduce GTM tool fragmentation

---

# 22. Messaging Agent

The Messaging Agent converts strategy into concise outreach.

### Requirements

- short messages
- no fake personalization
- no unsupported claims
- no generic compliments
- message should reference business context
- message should preserve a controlled structure
- personalization should be based on business relevance

Recommended structure:

```text
Observation
↓
Problem hypothesis
↓
Relevant value
↓
Low-friction CTA
```

---

# 23. QA / Policy Agent

Every generated message should be checked before send.

Checks:

- hallucinated facts
- unsupported claims
- excessive length
- wrong company/person
- weak relevance
- duplicate messaging
- prohibited contact
- suppression status
- account contact-pressure rules
- invalid email state

Possible outputs:

```text
APPROVE
REWRITE
RESEARCH_MORE
SUPPRESS
HUMAN_REVIEW
```

---

# 24. Email Outreach

Manyreach should remain the email execution layer.

### Use Manyreach For

- mailbox management
- campaign sending
- sequencing
- send scheduling
- replies
- sending performance
- deliverability signals

### GTMOS Responsibilities

- decide who enters campaign
- decide which campaign
- determine personalization
- track account-level activity
- determine pause/stop rules
- classify replies
- update CRM
- generate next best action

---

# 25. LinkedIn Orchestration

LinkedIn should be treated as a coordinated sales channel.

For V1, the product should support:

- LinkedIn task generation
- profile link storage
- connection-request drafting
- LinkedIn message drafting
- follow-up task scheduling
- activity logging
- cross-channel suppression
- stop-on-reply rules

The system should use supported and user-authorized workflows instead of brittle scraping or unattended browser automation.

---

# 26. Multi-Channel Sequence Builder

Email and LinkedIn should operate as one sequence.

Example:

```text
Day 0
Email 1

Day 2
LinkedIn profile research task

Day 3
LinkedIn connection task

Day 5
Email 2

Day 8
LinkedIn message task

Day 11
Email 3

Day 16
Email 4 / close loop
```

---

# 27. Conditional Sequence Logic

Sequences should react to events.

Example:

```text
EMAIL SENT
   ↓
reply?
├─ yes → classify and stop sequence
└─ no
    ↓
new account intent?
├─ yes → personalize next step
└─ no → continue sequence
```

Example:

```text
LINKEDIN CONNECTION ACCEPTED
   ↓
stop generic scheduled LinkedIn message
   ↓
generate contextual message
```

---

# 28. Contact Pressure & Suppression

The product should enforce contact limits.

Example:

```text
Per person:
Max 4 outbound touches / 14 days

Per account:
Max 8 total touches / 14 days

On reply:
Pause automation

On positive reply:
Stop sequence + handoff

On unsubscribe:
Permanent suppression

On referral:
Activate referred contact
```

---

# 29. Unified Inbox

Replies from email and manually logged LinkedIn conversations should appear in one inbox.

### Required Features

- thread view
- account context
- contact context
- reply classification
- suggested next action
- AI-drafted reply
- mark as handled
- create task
- book meeting
- suppress
- assign owner

---

# 30. Reply Agent

The Reply Agent classifies inbound responses.

Categories:

```text
POSITIVE
INTERESTED
MEETING_REQUEST
QUESTION
REFERRAL

NOT_NOW
SEND_INFO
WRONG_PERSON
ALREADY_SOLVED

NOT_INTERESTED
UNSUBSCRIBE

OOO
BOUNCE
AUTO_REPLY
```

### Example Output

```json
{
  "classification": "INTERESTED",
  "confidence": 0.96,
  "next_action": "human_handoff",
  "suggested_reply": "..."
}
```

---

# 31. Human Handoff Rules

For V1:

### Autonomous

- sourcing
- enrichment
- deduplication
- scoring
- research
- message draft generation
- reply classification
- CRM logging
- analytics

### Autonomous Within Guardrails

- campaign enrollment
- email follow-up scheduling
- nurture workflows
- OOO handling
- suppression

### Human Approval / Human Action

- positive replies
- Tier A high-value messaging
- complex objections
- LinkedIn sends
- pricing questions
- meeting qualification
- commercial conversations

---

# 32. Next Best Action Agent

Every active account should have exactly one recommended next action.

Possible actions:

- send email
- wait
- send LinkedIn connection
- send LinkedIn message
- contact another persona
- ask for referral
- research more
- call
- nurture
- stop outreach
- route to sales
- book meeting

### Example

```text
NEXT BEST ACTION

Contact Mike Smith — VP RevOps

Why:
- ICP fit 94
- new CRO 11 days ago
- SDR hiring +18%
- no prior outreach
- strongest operational persona

Recommended Channel:
Email

Recommended Angle:
Pipeline productivity
```

---

# 33. CRM

The native CRM should be lightweight and optimized for outbound.

## 33.1 Account Lifecycle

```text
TARGET
 ↓
MONITORING
 ↓
ACTIVATED
 ↓
ENGAGED
 ↓
QUALIFIED
 ↓
MEETING
 ↓
OPPORTUNITY
 ↓
CUSTOMER
```

Alternative states:

```text
NURTURE
DISQUALIFIED
LOST
SUPPRESSED
```

## 33.2 Opportunity Pipeline

```text
QUALIFIED
 ↓
DISCOVERY
 ↓
SOLUTION
 ↓
PROPOSAL
 ↓
NEGOTIATION
 ↓
WON / LOST
```

---

# 34. CRM Account Record

Required fields:

- company
- domain
- ICP score
- intent score
- timing score
- engagement score
- opportunity score
- signal velocity
- owner
- account state
- contacts
- current sequence
- notes
- tasks
- meetings
- potential value
- opportunity stage
- last activity

---

# 35. Unified Timeline

Every event should appear on the account timeline.

Example:

```text
Sep 06 14:20
Positive email reply

Sep 06 11:10
Pricing page visit

Sep 04
Email #2 sent

Sep 02
LinkedIn connection accepted

Sep 01
Email #1 sent

Aug 30
Account activated

Aug 30
New CRO signal detected

Aug 20
Account sourced from Apollo
```

---

# 36. Tasks

Task types:

- reply to prospect
- send LinkedIn connection
- send LinkedIn message
- follow up
- call
- research
- review account
- prepare for meeting
- qualify meeting

Task fields:

- account
- contact
- due date
- type
- priority
- status
- source event
- suggested copy/action

---

# 37. Meetings

Meeting record:

- account
- contact
- source campaign
- source signal
- meeting date
- meeting status
- qualified/unqualified
- notes
- next step
- opportunity created
- estimated pipeline value

---

# 38. Analytics Dashboard

The analytics layer should be optimized around revenue outcomes.

## 38.1 Executive Dashboard

Track:

- accounts sourced
- accounts activated
- contacts contacted
- positive replies
- meetings
- qualified meetings
- opportunities
- pipeline generated
- conversion rates
- cost per meeting
- cost per opportunity

Example:

```text
THIS MONTH

Accounts sourced       3,240
Accounts activated       684
Contacts contacted     1,460
Positive conversations    81
Meetings                  34
Qualified meetings        25
Opportunities             11
Pipeline generated      $220K
```

---

# 39. Funnel Analytics

```text
TARGET ACCOUNTS
    ↓
ACTIVATED
    ↓
CONTACTED
    ↓
ENGAGED
    ↓
POSITIVE CONVERSATION
    ↓
MEETING
    ↓
QUALIFIED MEETING
    ↓
OPPORTUNITY
```

All stages should support filters by:

- ICP
- campaign
- persona
- signal
- message angle
- company size
- industry
- mailbox
- time period

---

# 40. Segment Analytics

Example:

| Segment | Accounts | Positive Reply | Meetings | Opportunities |
|---|---:|---:|---:|---:|
| SaaS 50–100 | 600 | 3.1% | 1.1% | 0.3% |
| SaaS 100–250 | 500 | 7.8% | 3.4% | 1.7% |
| SaaS 250–500 | 300 | 5.2% | 2.6% | 1.2% |

The system should identify statistically meaningful segment differences.

---

# 41. Signal Analytics

Measure meeting and pipeline conversion by activation signal.

Example:

| Signal | Meeting Rate |
|---|---:|
| Pricing intent | 8.2% |
| New CRO | 4.8% |
| Competitor installed | 4.1% |
| Sales hiring | 3.9% |
| Funding | 2.5% |
| No signal | 0.9% |

The product should surface:

> Which buying windows are actually producing pipeline?

---

# 42. Messaging Analytics

Measure results by:

- persona
- pain
- angle
- proof
- CTA
- subject line
- sequence position

Example:

| VP RevOps Angle | Positive Reply Rate |
|---|---:|
| Pipeline productivity | 8.3% |
| Cost reduction | 6.1% |
| AI automation | 3.9% |

---

# 43. Channel Analytics

Compare:

- email only
- LinkedIn only
- email → LinkedIn
- LinkedIn → email
- email → LinkedIn → email

Metrics:

- positive reply rate
- meeting rate
- qualified meeting rate
- opportunity rate

---

# 44. Deliverability Dashboard

Track by mailbox:

- sent
- delivered
- bounce rate
- reply rate
- positive reply rate
- unsubscribe rate
- daily sending volume
- daily cap
- health score
- pause state

Example:

```text
sales1@domain.com   Health 94
sales2@domain.com   Health 91
sales3@domain.com   Health 61 ⚠
```

If risk increases:

```text
Reason:
Bounce rate increased.

Recommended Action:
Pause mailbox.
```

---

# 45. Agent Architecture

The platform should contain:

```text
GTM ORCHESTRATOR
    │
    ├── ICP Agent
    ├── Sourcing Agent
    ├── Signal Agent
    ├── Scoring Agent
    ├── Research Agent
    ├── Sales Strategy Agent
    ├── Messaging Agent
    ├── QA Agent
    ├── Reply Agent
    ├── Next Best Action Agent
    └── Optimization Agent
```

---

# 46. Agent Contract

Every agent must have:

```text
GOAL
INPUT
CONTEXT
TOOLS
POLICIES
STRUCTURED OUTPUT
ALLOWED ACTIONS
ESCALATION RULES
EVALUATION
```

Agents should not directly mutate arbitrary system state.

Recommended pattern:

```text
EVENT
 ↓
WORKFLOW
 ↓
AGENT REASONING
 ↓
POLICY CHECK
 ↓
ACTION
 ↓
VERIFICATION
 ↓
STATE UPDATE
```

---

# 47. Optimization Agent

The Optimization Agent should periodically analyze:

- winning accounts
- losing accounts
- positive replies
- negative replies
- booked meetings
- campaigns
- personas
- signals
- company attributes
- sequence performance

It should output recommendations such as:

```text
Observation:
VP RevOps at 100–300 employee SaaS companies
respond 2.7x more positively to
"pipeline productivity" than "AI automation".

Recommendation:
Shift 70% of new traffic toward
pipeline-productivity positioning.
```

Recommendations should initially require human approval.

---

# 48. Data Model

Core tables:

```text
users
workspaces

icps

accounts
contacts

signals
intent_events
account_scores
score_history
signal_rules

campaigns
sequences
sequence_steps

messages
activities
replies

tasks
meetings

opportunities

experiments
suppression

agent_runs
integration_logs
```

---

# 49. Entity Relationships

```text
ICP
 │
 └── ACCOUNT
       │
       ├── CONTACT
       ├── SIGNAL
       ├── SCORE
       ├── CAMPAIGN
       ├── ACTIVITY
       ├── REPLY
       ├── TASK
       ├── MEETING
       └── OPPORTUNITY
```

Account is the primary B2B entity.

---

# 50. Lead / Account State Machine

Recommended account state model:

```text
DISCOVERED
 ↓
ENRICHED
 ↓
MONITORING
 ↓
ACTIVATED
 ↓
RESEARCHED
 ↓
READY
 ↓
CONTACTED
 ↓
ENGAGED
 ↓
QUALIFIED
 ↓
MEETING
 ↓
OPPORTUNITY
```

Terminal or alternative states:

```text
CUSTOMER
NURTURE
DISQUALIFIED
UNSUBSCRIBED
SUPPRESSED
LOST
```

---

# 51. Event Architecture

Core system events:

```text
account.created
account.enriched

signal.detected
signal.expired

account.score_changed
account.activated

contact.created
contact.enriched

campaign.enrolled
sequence.step_due

email.sent
email.delivered
email.replied
email.bounced

linkedin.task_created
linkedin.connected
linkedin.replied

meeting.booked
meeting.qualified

opportunity.created
opportunity.stage_changed
```

---

# 52. Example Event Workflow

```text
signal.detected
    ↓
recalculate account score
    ↓
score >= threshold?
    ↓ yes
activate account
    ↓
find contacts
    ↓
map buying committee
    ↓
research
    ↓
create sales hypothesis
    ↓
choose campaign
    ↓
generate message
    ↓
QA
    ↓
enroll in Manyreach
```

---

# 53. Technical Architecture

Recommended V1 architecture:

```text
FRONTEND
Next.js

    ↓

BACKEND / API
Node.js + TypeScript
or
Python + FastAPI

    ↓

POSTGRES
Core state + CRM

    ↓

QUEUE / WORKERS
Redis + BullMQ
or equivalent

    ↓

AGENT LAYER
Claude

    ↓

INTEGRATIONS
Apollo
Manyreach
Calendar
Website tracking
Supported LinkedIn workflows
```

A modular monolith is preferred over microservices for V1.

---

# 54. Integrations

## Apollo

Use for:

- company discovery
- contact discovery
- firmographics
- titles
- email data
- technology data
- enrichment

## Claude

Use for:

- ICP normalization
- account scoring
- signal interpretation
- research
- sales hypotheses
- message strategy
- message generation
- reply classification
- next best action
- analytics insight generation

## Manyreach

Use for:

- mailboxes
- sequences
- sending
- follow-ups
- reply ingestion
- bounce events
- deliverability metrics

## LinkedIn

Use for:

- profile links
- account research
- user-authorized outreach tasks
- connection request drafting
- message drafting
- manual activity logging
- supported API/integration actions where available

---

# 55. Security Requirements

Credentials must never be stored in plaintext in UI, documents, logs, or screenshots.

Requirements:

- environment variables or secrets manager
- encrypted integration tokens
- masked credential display
- audit logs
- token rotation support
- least-privilege access
- secure webhook verification
- no API keys in client-side code
- sensitive data excluded from model prompts unless required

---

# 56. Compliance & Guardrails

The system should support:

- suppression list
- unsubscribe handling
- duplicate-contact prevention
- contact-pressure limits
- bounce suppression
- account-level outreach limits
- jurisdiction-specific outreach rules
- user-controlled LinkedIn execution
- configurable messaging policies

---

# 57. MVP Roadmap

## MVP 0 — Foundation

Build:

- authentication
- Postgres database
- account model
- contact model
- Apollo integration
- Manyreach integration
- Claude integration
- webhook/event ingestion

**Success criterion:** Data can flow end-to-end through the system.

---

## MVP 1 — Outbound Engine

Build:

- ICP builder
- Apollo account sourcing
- account scoring
- contact selection
- research agent
- sales hypothesis
- message generation
- QA
- campaign enrollment
- reply sync

**Success criterion:** ICP → cold email → reply can happen inside the platform.

---

## MVP 2 — Native CRM

Build:

- account page
- contact page
- unified activity timeline
- notes
- tasks
- meetings
- opportunity pipeline
- lifecycle state

**Success criterion:** External CRM is not required for the personal outbound workflow.

---

## MVP 3 — Signal Engine

Build:

- signal store
- signal taxonomy
- signal scoring
- recency decay
- score history
- signal velocity
- account activation rules
- signal-triggered workflows
- signal timeline

**Success criterion:** Accounts can move automatically from monitoring to active outreach based on buying-window evidence.

---

## MVP 4 — LinkedIn Orchestration

Build:

- LinkedIn task queue
- suggested connection copy
- suggested message copy
- sequence integration
- cross-channel suppression
- manual outcome logging

**Success criterion:** Email and LinkedIn behave as one coordinated sales sequence.

---

## MVP 5 — Analytics

Build:

- executive dashboard
- funnel analytics
- ICP analytics
- persona analytics
- signal analytics
- messaging analytics
- channel analytics
- deliverability analytics
- pipeline attribution

**Success criterion:** The user can identify exactly which segments, signals, messages and channels are generating pipeline.

---

## MVP 6 — Agentic Optimization

Build:

- automatic experiment recommendations
- automatic campaign routing
- automatic account activation
- next best action
- ICP recommendations
- signal recommendations
- messaging recommendations

**Success criterion:** The system continuously recommends ways to improve qualified pipeline generation.

---

# 58. Daily Operator Workflow

## Morning

Open Home.

Review:

- positive replies
- high-intent accounts
- newly activated accounts
- LinkedIn tasks
- warm follow-ups
- meetings
- deliverability warnings

## Priority Order

1. positive replies
2. referrals
3. meeting requests
4. high-intent accounts
5. LinkedIn tasks
6. follow-ups
7. campaign review

Meanwhile the GTMOS runs:

- sourcing
- monitoring
- scoring
- enrichment
- research
- emailing
- reply classification
- CRM updates
- reporting

---

# 59. Example End-State Experience

User enters:

> Generate 20 qualified meetings this month from US B2B SaaS companies with 100–500 employees.

The system:

```text
calculates required target-account volume
↓
creates ICP
↓
sources accounts
↓
monitors intent and buying signals
↓
activates high-priority accounts
↓
finds buying committee
↓
researches account
↓
generates sales hypothesis
↓
chooses message angle
↓
runs cold email
↓
creates LinkedIn tasks
↓
tracks engagement
↓
classifies replies
↓
routes positive conversations
↓
books meetings
↓
creates opportunities
↓
measures pipeline
↓
learns which ICP + signal + message works
```

---

# 60. Product Principle

The platform should not optimize for sending more outbound.

It should optimize for:

> **Contacting the right account, at the right moment, with the right person, using the right message, through the right channel, and taking the right next action.**

The GTMOS is successful when the user spends less time prospecting and managing tools, and more time in qualified buyer conversations.
