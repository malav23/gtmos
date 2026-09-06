import { describe, expect, it } from 'vitest'
import { buildUrl, redact } from './http'
import { ApolloClient, employeeRanges, icpToApolloQuery, jobPostingsToSignals, newsToSignals } from './apollo'
import { ManyreachClient, normalizeWebhook } from './manyreach'

const mockFetch = (status: number, body: unknown) =>
  (async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch

describe('http', () => {
  it('builds urls with arrays', () => {
    expect(buildUrl('https://x.io/api/v1', 'a', { q: ['1', '2'], p: 1 })).toBe('https://x.io/api/v1/a?q=1&q=2&p=1')
  })
  it('redacts secrets', () => {
    expect(redact({ apikey: 'k', nested: { pass: 'p', ok: 1 } })).toEqual({ apikey: '***', nested: { pass: '***', ok: 1 } })
  })
})

describe('apollo', () => {
  it('maps ICP to search params', () => {
    const q = icpToApolloQuery({
      company: { industries: ['B2B SaaS'], keywords: [], employees: { min: 100, max: 500 }, revenue: {}, geography: ['United States'], technologies: { include: ['Salesforce'], exclude: [] }, funding_stages: [], sales_team_size: {}, business_models: [], exclude_domains: [] },
      personas: [], offer: { proof_points: [], competitors: [] },
    })
    expect(q.q_organization_keyword_tags).toEqual(['B2B SaaS'])
    expect(q.organization_num_employees_ranges).toEqual(['51,100', '101,200', '201,500'])
    expect(q.currently_using_any_of_technology_uids).toEqual(['salesforce'])
  })
  it('employee ranges cover the band', () => {
    expect(employeeRanges(20, 60)).toEqual(['11,20', '21,50', '51,100'])
  })
  it('throws IntegrationError on invalid key and logs it', async () => {
    const logs: unknown[] = []
    const c = new ApolloClient({ apiKey: 'bad', fetch: mockFetch(401, { error: 'Invalid API key' }), log: (l) => void logs.push(l) })
    await expect(c.searchOrganizations({})).rejects.toThrow(/Invalid API key/)
    expect(logs).toHaveLength(1)
  })
  it('derives hiring signals from postings', () => {
    const s = jobPostingsToSignals([
      { id: '1', title: 'Sales Development Representative', posted_at: new Date().toISOString() },
      { id: '2', title: 'Revenue Operations Manager', posted_at: new Date().toISOString() },
      { id: '3', title: 'Account Executive', posted_at: new Date().toISOString() },
    ])
    expect(s.map((x) => x.type).sort()).toEqual(['revops_hiring', 'sdr_hiring'])
  })
  it('derives leadership + funding signals from news', () => {
    const s = newsToSignals([
      { id: 'a', title: 'Acme appoints Jane Doe as Chief Revenue Officer', event_categories: ['hires'], published_at: '2026-09-01' },
      { id: 'b', title: 'Acme raises $40M Series B', event_categories: ['investment'], published_at: '2026-08-01' },
    ])
    expect(s[0]!.type).toBe('new_cro')
    expect(s[1]!.type).toBe('funding')
  })
})

describe('manyreach', () => {
  it('unwraps the envelope and injects apikey', async () => {
    let seen = ''
    const fetchImpl = (async (url: string) => {
      seen = url
      return new Response(JSON.stringify({ code: 1, message: 'Success', data: [{ campaignID: 1, name: 'X' }] }), { status: 200 })
    }) as unknown as typeof fetch
    const c = new ManyreachClient({ apiKey: 'KEY', fetch: fetchImpl })
    const r = await c.listCampaigns()
    expect(r[0]!.name).toBe('X')
    expect(seen).toContain('apikey=KEY')
  })
  it('strips sender oauth tokens', async () => {
    const c = new ManyreachClient({ apiKey: 'k', fetch: mockFetch(200, { code: 1, message: 'ok', data: [{ senderID: 1, email: 'a@b.c', pass: 'secret', dailyLimit: 20, hasErrors: false, organizationID: 1, dateCreated: '' }] }) })
    const s = await c.senders()
    expect((s[0] as unknown as Record<string, unknown>).pass).toBeUndefined()
  })
  it('normalises reply webhooks', () => {
    const e = normalizeWebhook({ event: 'Reply Received', email: 'p@x.com', campaignID: '93536', subject: 'Re: hi', replyBody: 'Sounds good', from: 'p@x.com' })
    expect(e.kind).toBe('reply')
    expect(e.campaignId).toBe(93536)
  })
  it('normalises bounce webhooks', () => {
    expect(normalizeWebhook({ eventType: 'email_bounced', email: 'p@x.com' }).kind).toBe('bounced')
  })
})
