import { getDb, schema, sql, eq, asc } from '@gtmos/db'
import { getWorkspace } from './workspace'

export type Period = '7d' | '30d' | '90d' | 'mtd' | 'all'

export function periodStart(p: Period): Date | null {
  const now = new Date()
  if (p === 'all') return null
  if (p === 'mtd') return new Date(now.getFullYear(), now.getMonth(), 1)
  const days = p === '7d' ? 7 : p === '30d' ? 30 : 90
  return new Date(now.getTime() - days * 86_400_000)
}

const POS = `('positive','interested','meeting_request','referral')`

export async function summary(period: Period) {
  const { id: ws } = await getWorkspace()
  const db = getDb()
  const since = periodStart(period)
  const s = since ? sql`${since.toISOString()}::timestamptz` : sql`'1970-01-01'::timestamptz`
  const { rows: [row] } = await db.execute<Record<string, string>>(sql`
    select
      (select count(*) from accounts a where a.workspace_id=${ws} and a.created_at>=${s}) as accounts_sourced,
      (select count(*) from accounts a where a.workspace_id=${ws} and a.activated_at>=${s}) as accounts_activated,
      (select count(distinct e.contact_id) from enrollments e where e.workspace_id=${ws} and e.enrolled_at>=${s}) as contacts_contacted,
      (select count(*) from activities x where x.workspace_id=${ws} and x.type='email_sent' and x.occurred_at>=${s}) as emails_sent,
      (select count(*) from replies r where r.workspace_id=${ws} and r.received_at>=${s} and r.classification not in ('bounce','auto_reply','ooo')) as replies,
      (select count(*) from replies r where r.workspace_id=${ws} and r.received_at>=${s} and r.classification in ${sql.raw(POS)}) as positive_replies,
      (select count(*) from meetings m where m.workspace_id=${ws} and m.created_at>=${s}) as meetings,
      (select count(*) from meetings m where m.workspace_id=${ws} and m.created_at>=${s} and m.qualified=true) as qualified_meetings,
      (select count(*) from opportunities o where o.workspace_id=${ws} and o.created_at>=${s}) as opportunities,
      (select coalesce(sum(o.value),0) from opportunities o where o.workspace_id=${ws} and o.created_at>=${s} and o.stage<>'lost') as pipeline,
      (select coalesce(sum(o.value),0) from opportunities o where o.workspace_id=${ws} and o.stage='won' and o.closed_at>=${s}) as won,
      (select count(*) from accounts a where a.workspace_id=${ws}) as total_accounts,
      (select coalesce(sum(credits_estimate),0) from integration_logs l where l.workspace_id=${ws} and l.provider='apollo' and l.created_at>=${s}) as apollo_credits
  `)
  const n = (k: string) => Number(row?.[k] ?? 0)
  const sent = n('emails_sent')
  const contacted = n('contacts_contacted')
  return {
    period,
    accountsSourced: n('accounts_sourced'), accountsActivated: n('accounts_activated'), contactsContacted: contacted, emailsSent: sent,
    replies: n('replies'), positiveReplies: n('positive_replies'), meetings: n('meetings'), qualifiedMeetings: n('qualified_meetings'), opportunities: n('opportunities'),
    pipeline: n('pipeline'), won: n('won'), totalAccounts: n('total_accounts'), apolloCredits: n('apollo_credits'),
    rates: {
      positiveReplyRate: contacted ? n('positive_replies') / contacted : 0,
      meetingRate: contacted ? n('meetings') / contacted : 0,
      qualifiedMeetingRate: n('meetings') ? n('qualified_meetings') / n('meetings') : 0,
      opportunityRate: n('qualified_meetings') ? n('opportunities') / n('qualified_meetings') : 0,
      pipelinePer1kAccounts: n('total_accounts') ? (n('pipeline') / n('total_accounts')) * 1000 : 0,
    },
  }
}

export async function funnel(period: Period) {
  const { id: ws } = await getWorkspace()
  const db = getDb()
  const since = periodStart(period)
  const s = since ? sql`${since.toISOString()}::timestamptz` : sql`'1970-01-01'::timestamptz`
  const { rows: [row] } = await db.execute<Record<string, string>>(sql`
    select
      (select count(*) from accounts a where a.workspace_id=${ws} and a.created_at>=${s}) as target,
      (select count(*) from accounts a where a.workspace_id=${ws} and a.activated_at is not null and a.created_at>=${s}) as activated,
      (select count(distinct e.account_id) from enrollments e where e.workspace_id=${ws} and e.enrolled_at is not null and e.enrolled_at>=${s}) as contacted,
      (select count(distinct r.account_id) from replies r where r.workspace_id=${ws} and r.received_at>=${s} and r.classification not in ('bounce','auto_reply','ooo')) as engaged,
      (select count(distinct r.account_id) from replies r where r.workspace_id=${ws} and r.received_at>=${s} and r.classification in ${sql.raw(POS)}) as positive,
      (select count(distinct m.account_id) from meetings m where m.workspace_id=${ws} and m.created_at>=${s}) as meeting,
      (select count(distinct m.account_id) from meetings m where m.workspace_id=${ws} and m.created_at>=${s} and m.qualified=true) as qualified,
      (select count(distinct o.account_id) from opportunities o where o.workspace_id=${ws} and o.created_at>=${s}) as opportunity
  `)
  const stages = ['target', 'activated', 'contacted', 'engaged', 'positive', 'meeting', 'qualified', 'opportunity'] as const
  const labels: Record<(typeof stages)[number], string> = { target: 'Target accounts', activated: 'Activated', contacted: 'Contacted', engaged: 'Engaged', positive: 'Positive conversation', meeting: 'Meeting', qualified: 'Qualified meeting', opportunity: 'Opportunity' }
  let prev: number | null = null
  return stages.map((k) => {
    const v = Number(row?.[k] ?? 0)
    const conv = prev ? v / prev : null
    prev = v || prev
    return { key: k, label: labels[k], value: v, conversion: conv }
  })
}

const bandExpr = sql.raw(`case when a.employee_count is null then 'Unknown' when a.employee_count<50 then '1–49' when a.employee_count<100 then '50–99' when a.employee_count<250 then '100–249' when a.employee_count<500 then '250–499' when a.employee_count<1000 then '500–999' else '1000+' end`)

export async function bySegment() {
  const { id: ws } = await getWorkspace()
  const { rows } = await getDb().execute<Record<string, string>>(sql`
    select ${bandExpr} as segment, count(distinct a.id) as accounts,
      count(distinct e.account_id) as contacted,
      count(distinct case when r.classification in ${sql.raw(POS)} then r.account_id end) as positive,
      count(distinct m.account_id) as meetings,
      count(distinct o.account_id) as opportunities
    from accounts a
    left join enrollments e on e.account_id=a.id and e.enrolled_at is not null
    left join replies r on r.account_id=a.id
    left join meetings m on m.account_id=a.id
    left join opportunities o on o.account_id=a.id
    where a.workspace_id=${ws}
    group by 1 order by min(coalesce(a.employee_count,999999))`)
  return rows.map(rate)
}

export async function bySignal() {
  const { id: ws } = await getWorkspace()
  const { rows } = await getDb().execute<Record<string, string>>(sql`
    with acct_sig as (select distinct s.account_id, s.type from signals s where s.workspace_id=${ws} and s.category<>'engagement')
    select coalesce(x.type,'no_signal') as segment, count(distinct a.id) as accounts,
      count(distinct e.account_id) as contacted,
      count(distinct case when r.classification in ${sql.raw(POS)} then r.account_id end) as positive,
      count(distinct m.account_id) as meetings,
      count(distinct o.account_id) as opportunities
    from accounts a
    left join acct_sig x on x.account_id=a.id
    left join enrollments e on e.account_id=a.id and e.enrolled_at is not null
    left join replies r on r.account_id=a.id
    left join meetings m on m.account_id=a.id
    left join opportunities o on o.account_id=a.id
    where a.workspace_id=${ws}
    group by 1 order by 5 desc, 2 desc`)
  return rows.map(rate)
}

export async function byAngle() {
  const { id: ws } = await getWorkspace()
  const { rows } = await getDb().execute<Record<string, string>>(sql`
    select coalesce(m.variant->>'angle','(none)') as segment, count(distinct m.contact_id) as contacted, count(distinct m.account_id) as accounts,
      count(distinct case when r.classification in ${sql.raw(POS)} then r.contact_id end) as positive,
      count(distinct mt.account_id) as meetings, 0 as opportunities
    from messages m
    left join replies r on r.contact_id=m.contact_id and r.received_at>=m.created_at
    left join meetings mt on mt.account_id=m.account_id and mt.created_at>=m.created_at
    where m.workspace_id=${ws} and m.channel='email' and m.step_position=1 and m.status in ('queued','sent','delivered','replied')
    group by 1 order by 4 desc`)
  return rows.map(rate)
}

export async function byPersona() {
  const { id: ws } = await getWorkspace()
  const { rows } = await getDb().execute<Record<string, string>>(sql`
    select coalesce(c.persona,'(unknown)') as segment, count(distinct c.account_id) as accounts, count(distinct e.contact_id) as contacted,
      count(distinct case when r.classification in ${sql.raw(POS)} then r.contact_id end) as positive,
      count(distinct m.account_id) as meetings, count(distinct o.account_id) as opportunities
    from contacts c
    left join enrollments e on e.contact_id=c.id and e.enrolled_at is not null
    left join replies r on r.contact_id=c.id
    left join meetings m on m.contact_id=c.id
    left join opportunities o on o.account_id=c.account_id
    where c.workspace_id=${ws}
    group by 1 order by 3 desc`)
  return rows.map(rate)
}

export async function byChannel() {
  const { id: ws } = await getWorkspace()
  const { rows } = await getDb().execute<Record<string, string>>(sql`
    select coalesce((select string_agg(distinct st->>'channel', ' → ') from jsonb_array_elements(sq.steps) st), 'email') as segment,
      count(distinct e.account_id) as accounts, count(distinct e.contact_id) as contacted,
      count(distinct case when r.classification in ${sql.raw(POS)} then r.contact_id end) as positive,
      count(distinct m.account_id) as meetings, count(distinct o.account_id) as opportunities
    from enrollments e
    left join sequences sq on sq.id=e.sequence_id
    left join replies r on r.contact_id=e.contact_id
    left join meetings m on m.account_id=e.account_id
    left join opportunities o on o.account_id=e.account_id
    where e.workspace_id=${ws} and e.enrolled_at is not null
    group by sq.id, sq.steps order by 4 desc`)
  return rows.map(rate)
}

export async function deliverability() {
  const { id: ws } = await getWorkspace()
  const db = getDb()
  return db.query.mailboxes.findMany({ where: eq(schema.mailboxes.workspaceId, ws), orderBy: asc(schema.mailboxes.healthScore) })
}

function rate(r: Record<string, string>) {
  const accounts = Number(r.accounts ?? 0)
  const contacted = Number(r.contacted ?? 0)
  const positive = Number(r.positive ?? 0)
  const meetings = Number(r.meetings ?? 0)
  const opportunities = Number(r.opportunities ?? 0)
  const base = contacted || accounts
  return { segment: r.segment ?? '', accounts, contacted, positive, meetings, opportunities, positiveRate: base ? positive / base : 0, meetingRate: base ? meetings / base : 0, opportunityRate: base ? opportunities / base : 0 }
}

export const analyticsSql = { schema }
