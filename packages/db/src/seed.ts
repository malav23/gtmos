import { eq } from 'drizzle-orm'
import { closeDb, getDb } from './client'
import { DEFAULT_SEQUENCE_STEPS, DEFAULT_SIGNAL_RULES, DEFAULT_WORKSPACE_SETTINGS } from './defaults'
import * as schema from './schema'
import type { SequenceStep } from '@gtmos/shared'

const demo = process.argv.includes('--demo')

async function main() {
  const db = getDb()
  let ws = await db.query.workspaces.findFirst()
  if (!ws) {
    ;[ws] = await db.insert(schema.workspaces).values({ name: 'My GTM Workspace', slug: 'default', settings: DEFAULT_WORKSPACE_SETTINGS }).returning()
    console.log('created workspace')
  }
  const wsId = ws!.id
  if (!(await db.query.users.findFirst({ where: eq(schema.users.workspaceId, wsId) }))) {
    await db.insert(schema.users).values({ workspaceId: wsId, email: 'operator@local', name: 'Operator' })
  }
  if (!(await db.query.signalRules.findFirst({ where: eq(schema.signalRules.workspaceId, wsId) }))) {
    await db.insert(schema.signalRules).values(DEFAULT_SIGNAL_RULES.map((r) => ({ ...r, workspaceId: wsId })))
    console.log('seeded activation rules')
  }
  if (!(await db.query.sequences.findFirst({ where: eq(schema.sequences.workspaceId, wsId) }))) {
    await db.insert(schema.sequences).values({ workspaceId: wsId, name: 'Default multi-channel (16 days)', description: 'Email → LinkedIn → Email → LinkedIn → Email → Email', steps: DEFAULT_SEQUENCE_STEPS as unknown as SequenceStep[] })
    console.log('seeded default sequence')
  }
  if (!(await db.query.icps.findFirst({ where: eq(schema.icps.workspaceId, wsId) }))) {
    await db.insert(schema.icps).values({
      workspaceId: wsId,
      name: 'US B2B SaaS 100–500 (RevOps buyers)',
      description: 'US-based B2B SaaS companies with 100–500 employees, 20+ sellers, Salesforce installed; target CRO, VP Sales and VP RevOps.',
      definition: {
        company: { industries: ['B2B SaaS', 'Software'], keywords: [], employees: { min: 100, max: 500 }, revenue: {}, geography: ['United States'], technologies: { include: ['Salesforce'], exclude: [] }, funding_stages: [], sales_team_size: { min: 20 }, business_models: [], exclude_domains: [] },
        personas: [
          { title: 'VP Revenue Operations', titles: ['VP RevOps', 'Head of Revenue Operations', 'Director of Revenue Operations'], seniorities: ['vp', 'director'], committee_role: 'champion', priority: 10 },
          { title: 'CRO', titles: ['Chief Revenue Officer'], seniorities: ['c_suite'], committee_role: 'economic_buyer', priority: 9 },
          { title: 'VP Sales', titles: ['VP of Sales', 'SVP Sales', 'Head of Sales'], seniorities: ['vp'], committee_role: 'influencer', priority: 7 },
          { title: 'Head of SDR', titles: ['Director of Sales Development', 'SDR Manager', 'Head of Business Development'], seniorities: ['director', 'manager'], committee_role: 'user', priority: 6 },
        ],
        offer: { product: 'Agentic Outbound GTMOS', value_proposition: 'Contact the right account at the right moment with the right message.', proof_points: [], competitors: ['Outreach', 'Salesloft', 'Apollo Sequences'] },
      },
    })
    console.log('seeded sample ICP')
  }

  if (demo) {
    const icp = await db.query.icps.findFirst({ where: eq(schema.icps.workspaceId, wsId) })
    const demoAccounts = [
      { name: 'Acme Revenue Cloud (DEMO)', domain: 'acme-demo.example', industry: 'B2B SaaS', employeeCount: 320, hqCountry: 'United States', hqState: 'California', technologies: ['Salesforce', 'Gong', 'Outreach'], salesTeamSize: 45, state: 'monitoring' as const, description: 'Demo account — sales engagement platform' },
      { name: 'Northwind Analytics (DEMO)', domain: 'northwind-demo.example', industry: 'Software', employeeCount: 180, hqCountry: 'United States', hqState: 'New York', technologies: ['Salesforce', 'HubSpot'], salesTeamSize: 25, state: 'monitoring' as const, description: 'Demo account — revenue analytics' },
      { name: 'Globex Fintech (DEMO)', domain: 'globex-demo.example', industry: 'Fintech', employeeCount: 450, hqCountry: 'United States', hqState: 'Texas', technologies: ['Salesforce', 'Salesloft'], salesTeamSize: 60, state: 'activated' as const, description: 'Demo account — payments infrastructure' },
    ]
    for (const a of demoAccounts) {
      const existing = await db.query.accounts.findFirst({ where: eq(schema.accounts.domain, a.domain) })
      if (existing) continue
      const [acc] = await db.insert(schema.accounts).values({ ...a, workspaceId: wsId, icpId: icp?.id ?? null, keywords: [a.industry] }).returning()
      await db.insert(schema.accountScores).values({ accountId: acc!.id, fit: 88, intent: 40, timing: 75, engagement: 10, relationship: 0, opportunity: 62, velocity: 12 })
      await db.insert(schema.signals).values([
        { workspaceId: wsId, accountId: acc!.id, category: 'leadership', type: 'new_cro', source: 'demo', title: 'New CRO appointed', strength: 0.9, relevance: 1, confidence: 0.9, scoreImpact: 16, detectedAt: new Date(Date.now() - 11 * 86_400_000), dedupeKey: `${acc!.id}:demo:cro` },
        { workspaceId: wsId, accountId: acc!.id, category: 'hiring', type: 'sdr_hiring', source: 'demo', title: '4 open SDR roles', strength: 0.7, relevance: 0.9, confidence: 0.9, scoreImpact: 11, detectedAt: new Date(Date.now() - 3 * 86_400_000), dedupeKey: `${acc!.id}:demo:sdr` },
      ])
      await db.insert(schema.contacts).values([
        { workspaceId: wsId, accountId: acc!.id, firstName: 'Mike', lastName: 'Smith', title: 'VP Revenue Operations', seniority: 'vp', email: `mike.smith@${a.domain}`, emailStatus: 'verified', persona: 'VP Revenue Operations', committeeRole: 'champion', priority: 10, isPrimary: true, linkedinUrl: 'https://www.linkedin.com/in/example' },
        { workspaceId: wsId, accountId: acc!.id, firstName: 'Dana', lastName: 'Lee', title: 'Chief Revenue Officer', seniority: 'c_suite', email: `dana.lee@${a.domain}`, emailStatus: 'verified', persona: 'CRO', committeeRole: 'economic_buyer', priority: 9 },
      ])
      await db.insert(schema.activities).values({ workspaceId: wsId, accountId: acc!.id, type: 'account_sourced', title: 'Demo account created' })
    }
    console.log('seeded demo accounts')
  }
  await closeDb()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
