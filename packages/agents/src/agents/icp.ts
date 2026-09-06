import { z } from 'zod'
import { COMMITTEE_ROLES, icpDefinitionSchema, type IcpDefinition } from '@gtmos/shared'
import { SHARED_RULES, type AgentContract } from '../contract'

const input = z.object({ text: z.string().min(3), existing: icpDefinitionSchema.optional() })

/**
 * Flat output schema with NO optional keys (nullable only) — Anthropic structured outputs cap optional
 * parameters at 24, and the nested IcpDefinition with defaults exceeds that.
 */
export const icpAgentOutputSchema = z.object({
  name: z.string(),
  summary: z.string(),
  assumptions: z.array(z.string()),
  company: z.object({
    industries: z.array(z.string()),
    keywords: z.array(z.string()),
    employees_min: z.number().int().nullable(),
    employees_max: z.number().int().nullable(),
    revenue_min: z.number().nullable(),
    revenue_max: z.number().nullable(),
    geography: z.array(z.string()),
    technologies_include: z.array(z.string()),
    technologies_exclude: z.array(z.string()),
    funding_stages: z.array(z.string()),
    sales_team_min: z.number().int().nullable(),
    sales_team_max: z.number().int().nullable(),
    business_models: z.array(z.string()),
    exclude_domains: z.array(z.string()),
  }),
  personas: z.array(
    z.object({
      title: z.string(),
      titles: z.array(z.string()),
      seniorities: z.array(z.string()),
      committee_role: z.enum(COMMITTEE_ROLES).nullable(),
      priority: z.number().int().min(1).max(10),
    }),
  ),
  offer: z.object({
    product: z.string().nullable(),
    value_proposition: z.string().nullable(),
    proof_points: z.array(z.string()),
    competitors: z.array(z.string()),
  }),
})
export type IcpAgentOutput = z.infer<typeof icpAgentOutputSchema>

export function toIcpDefinition(o: IcpAgentOutput): IcpDefinition {
  const c = o.company
  const num = (n: number | null) => (n == null ? undefined : n)
  return icpDefinitionSchema.parse({
    company: {
      industries: c.industries, keywords: c.keywords, employees: { min: num(c.employees_min), max: num(c.employees_max) }, revenue: { min: num(c.revenue_min), max: num(c.revenue_max) },
      geography: c.geography, technologies: { include: c.technologies_include, exclude: c.technologies_exclude }, funding_stages: c.funding_stages,
      sales_team_size: { min: num(c.sales_team_min), max: num(c.sales_team_max) }, business_models: c.business_models, exclude_domains: c.exclude_domains,
    },
    personas: o.personas.map((p) => ({ ...p, committee_role: p.committee_role ?? undefined })),
    offer: { product: o.offer.product ?? undefined, value_proposition: o.offer.value_proposition ?? undefined, proof_points: o.offer.proof_points, competitors: o.offer.competitors },
  })
}

export const icpAgent: AgentContract<typeof input, typeof icpAgentOutputSchema> = {
  name: 'icp',
  goal: 'Convert a natural-language sales strategy into a structured, editable ICP with personas.',
  input,
  output: icpAgentOutputSchema,
  tools: [],
  policies: ['Do not add filters the user did not imply', 'Map titles to canonical personas (CRO, VP Sales, VP Revenue Operations, Head of SDR)'],
  allowedActions: ['propose_icp'],
  escalation: ['If the text is not about a target market, return an empty ICP with an assumption explaining why'],
  evaluation: ['Round-trips the user text without adding constraints', 'Personas carry committee roles'],
  system: () => `${SHARED_RULES}
You are the ICP Agent. Produce a structured Ideal Customer Profile.
- industries/keywords: short Apollo-style keyword tags (e.g. "B2B SaaS", "Software", "Fintech").
- geography: country or region names (e.g. "United States").
- technologies_include: product names as written (e.g. "Salesforce", "HubSpot", "Outreach").
- Use null for any numeric bound the user did not specify. Use empty arrays for lists not mentioned.
- personas: one entry per buyer title; include alternative titles in "titles", seniorities from [owner,founder,c_suite,vp,director,manager], a committee_role from [economic_buyer,champion,operational_owner,user,influencer,technical_buyer,blocker] and priority 1-10 (10 = contact first).
- offer: capture product, value proposition, proof points and competitors only if mentioned (null / empty otherwise).`,
  prompt: (i) => `Strategy text:\n"""${i.text}"""\n${i.existing ? `\nExisting ICP to refine (keep what is not contradicted):\n${JSON.stringify(i.existing)}` : ''}\nReturn name, a one-sentence summary, assumptions you made, and the structured fields.`,
  temperature: 0.2,
}
