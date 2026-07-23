// Produlog SIL — Scout + Audit → BACKLOG.md-förslag. Kör on-demand:
//   Workflow({ scriptPath: "/Users/calpa/Developer/Produlog/.claude/sil-scout-audit-workflow.js" })
// Agenter FÖRESLÅR, applicerar aldrig auto. Calle triagerar i pappens Developer-flik.
// Full modell: ~/.claude/skills/starta-projekt/self-improvement-loop.md
export const meta = {
  name: 'produlog-sil-scout-audit',
  description: 'Produlog SIL: research improvements + audit codebase → propose BACKLOG.md cards (human triages)',
  phases: [
    { title: 'Scout', detail: 'research best-in-class improvements for Produlog' },
    { title: 'Audit', detail: 'inspect codebase/UX for tech-debt, gaps, eval-fails' },
    { title: 'Propose', detail: 'turn confirmed findings into BACKLOG.md cards' },
  ],
}

const REPO = '/Users/calpa/Developer/Produlog'
const FMT = '/Users/calpa/Developer/PA/BACKLOG_FORMAT.md'
const PRODUCT = 'Produlog: B2B SaaS that auto-generates premium product catalogs from a CSV + a "vibe" (beauty/fashion/FMCG), live in prod at getprodulog.com. Strategic pivot: "agent builds, human directs" — a conductor produces a finished catalog, the UI becomes a review/curation surface, taste is the moat; secondary track = packaging "generate catalog" as an MCP/Shopify app. HARD GUARDRAIL: additive, never destructive — the conductor writes ONLY via existing public store-actions (loadCatalogState/setDocumentStyle/setBrandColors etc), no parallel renderer, no new data model; the manual editor stays 100% intact as the curation surface.'

const FINDING = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          area: { type: 'string' },
          rationale: { type: 'string' },
          value: { type: 'string', enum: ['high', 'med', 'low'] },
          effort: { type: 'string', enum: ['S', 'M', 'L'] },
          evidence: { type: 'string' },
        },
        required: ['title', 'rationale'],
      },
    },
  },
  required: ['findings'],
}

phase('Scout')
const SCOUT_ANGLES = [
  'AI/LLM patterns for the "agent builds, human directs" catalog pivot: agentic orchestration, generative layout/design, style/taste transfer, and how to EVAL a generated catalog (taste is subjective) — grounded in current patterns',
  'Competitor & adjacent-tool moves in product-catalog / PIM / design-automation / Shopify-app ecosystem worth adopting or differentiating against',
  'Onboarding, activation and retention for a premium B2B SaaS where the buyer ("Vanessa" persona) must feel it is premium enough to pay without hesitation',
]
const scout = await parallel(SCOUT_ANGLES.map((a, i) => () =>
  agent(`SIL Scout for Produlog. ${PRODUCT}\n\nAngle: ${a}. First read ${REPO}/BACKLOG.md for context (esp. the agent-conductor cards + the two hard guardrails) so you do NOT re-propose what is already there or violate the guardrails. Return 2-4 concrete, high-value improvement ideas grounded in real current patterns (name the source/pattern), each with rationale + rough value/effort. Do not edit files.`,
    { label: `scout:${i + 1}`, phase: 'Scout', schema: FINDING })))

phase('Audit')
const AUDIT_DIMS = [
  'Codebase tech-debt & fragility: dead code, duplicated logic, missing error handling, risky patterns, oversized components',
  'AI/eval gaps: the conductor/generation features that lack evals or guardrails, where taste/quality could silently drift, missing human-in-the-loop in the curation surface',
  'UX & activation rough edges in the flows (CSV import → generate → curate → publish), especially anything that undercuts the "premium" feel',
]
const audit = await parallel(AUDIT_DIMS.map((d, i) => () =>
  agent(`SIL Auditor for Produlog. ${PRODUCT}\n\nInspect the actual codebase at ${REPO}. Dimension: ${d}. Read the relevant source. Respect the additive-not-destructive guardrail in any proposed fix. Return 2-4 concrete findings ranked by value/risk, each with a file path / evidence and a proposed fix direction. Do NOT edit any files.`,
    { label: `audit:${i + 1}`, phase: 'Audit', schema: FINDING })))

phase('Propose')
const all = [...scout, ...audit].filter(Boolean).flatMap((r) => (r && r.findings) || [])
const proposer = await agent(
  `You are the SIL Proposer for Produlog. Candidate improvements found by scout+audit:\n${JSON.stringify(all, null, 2)}\n\n` +
  `Steps: (1) run \`date +%Y-%m-%d\` for today's date. (2) Read the backlog card format at ${FMT} and the current ${REPO}/BACKLOG.md. (3) Deduplicate against what is already there and drop anything that violates the two hard guardrails. (4) Pick the strongest ~6-10 and APPEND them as properly-formatted backlog cards to ${REPO}/BACKLOG.md under a new section header "## SIL-förslag <date>". Each card must follow the format exactly + carry a marker that it is agent-proposed (for Calle to triage). Do NOT modify any other file and do NOT change existing backlog items. Report how many cards you added and their titles.`,
  { label: 'proposer', phase: 'Propose' })

return { scout: scout.filter(Boolean).length, audit: audit.filter(Boolean).length, proposed: proposer }
