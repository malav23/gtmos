import { describe, expect, it } from 'vitest'
import { MockLanguageModelV3 } from 'ai/test'
import { runAgent } from './contract'
import { qaAgent } from './agents/qa'
import { replyAgent } from './agents/reply'
import { nbaAgent } from './agents/nba'

const baseQa = {
  message: { channel: 'email' as const, subject: 'outbound capacity', body: 'Hi Mike, saw the new CRO hire. Worth comparing your outbound workflow?', observation: 'x', problem_hypothesis: 'y', value: 'z', cta: 'q', word_count: 12 },
  channel: 'email' as const,
  tier: 'B' as const,
  contact: { firstName: 'Mike', lastName: 'Smith', title: 'VP RevOps', email: 'm@acme.com', emailStatus: 'verified', state: 'active' },
  account: { name: 'Acme', domain: 'acme.com', state: 'ready' },
  facts: { signals: ['new CRO'], proofPoints: [], technologies: [] },
  checks: { suppressed: false, suppressionReason: null, pressureAllowed: true, pressureReasons: [], duplicateOfRecent: false, requireHumanReviewTierA: true, maxEmailWords: 90, maxLinkedInChars: 300 },
}

describe('qa deterministic gates', () => {
  it('suppresses suppressed contacts without a model call', async () => {
    const r = await runAgent(qaAgent, { ...baseQa, checks: { ...baseQa.checks, suppressed: true, suppressionReason: 'unsubscribed' } })
    expect(r.shortCircuited).toBe(true)
    expect(r.output.verdict).toBe('suppress')
  })
  it('sends over-pressure to human review', async () => {
    const r = await runAgent(qaAgent, { ...baseQa, checks: { ...baseQa.checks, pressureAllowed: false, pressureReasons: ['limit'] } })
    expect(r.output.verdict).toBe('human_review')
  })
  it('rewrites when too long', async () => {
    const r = await runAgent(qaAgent, { ...baseQa, message: { ...baseQa.message, body: Array(120).fill('word').join(' ') } })
    expect(r.output.verdict).toBe('rewrite')
  })
  it('forces tier A approvals to human review after model approve', async () => {
    const model = new MockLanguageModelV3({
      doGenerate: async () => ({
        content: [{ type: 'text', text: JSON.stringify({ verdict: 'approve', issues: [], rewrite_instructions: null, confidence: 0.9 }) }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: { inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 5, text: 5, reasoning: 0 } },
        warnings: [],
      }),
    })
    const r = await runAgent(qaAgent, { ...baseQa, tier: 'A' }, { model })
    expect(r.output.verdict).toBe('human_review')
  })
})

describe('reply deterministic gates', () => {
  const base = { contact: null, account: null, lastMessage: null, offer: { product: 'GTMOS', valueProposition: 'x', senderName: 'Sam' } }
  it('detects OOO', async () => {
    const r = await runAgent(replyAgent, { ...base, reply: { subject: 'Automatic reply', body: 'I am out of the office until Monday', from: 'a@b.c', channel: 'email' } })
    expect(r.output.classification).toBe('ooo')
  })
  it('detects unsubscribe', async () => {
    const r = await runAgent(replyAgent, { ...base, reply: { subject: null, body: 'Please remove me from your list', from: null, channel: 'email' } })
    expect(r.output.classification).toBe('unsubscribe')
    expect(r.output.next_action).toBe('suppress')
  })
})

describe('nba deterministic gates', () => {
  it('routes positive replies to sales', async () => {
    const r = await runAgent(nbaAgent, {
      state: 'engaged',
      account: { name: 'Acme', domain: null, industry: null, description: null, employeeCount: null, hq: null, fundingStage: null, technologies: [], salesTeamSize: null, growth: null },
      scores: { fit: 90, intent: 0, timing: 0, engagement: 50, opportunity: 60, velocity: 0 },
      signals: [], contacts: [], icp: { personas: [] }, offer: { product: 'x', valueProposition: 'y', proofPoints: [], competitors: [] },
      hypothesis: null, strategy: null, openTasks: [], enrollments: [],
      recentReplies: [{ classification: 'interested', summary: 'wants to chat', at: new Date().toISOString() }],
      pressure: { accountTouches14d: 2, limit: 8 },
    })
    expect(r.output.action).toBe('route_to_sales')
  })
})
