# Brief: readme-article — content writer (Hermes)

Read first: `AGENTS.md` (everything in English), `docs/hackathon/requirements.md`,
`docs/product/prd.md`, `docs/product/research/2026-12-07-constancia-validation.md`,
`docs/decisions/` (ADR-001, ADR-002, ADR-003), `docs/architecture.md`, `docs/specs/` (001–010),
`content/build-log.md`, `docs/team/reports/`, `.claude/agents/content-writer.md` (role and style),
and the current `README.md`. Check facts against the code on `main`; never claim something that is
not built.

## Why
A mock judging today scored communication 3/10: Gate 1 is an AI that reads the README and the
article, and today the README is hedged ("Work in progress", "planned, not a claim…"), stale, and
the article does not exist. Both must state the problem, the solution, the use of AWS Amplify Gen 3
and the operating cost so each is easy to extract.

## Task 1 — rewrite `README.md` (deliver first)
- H2 sections, in this order: **Problem** (with the DANE / UGPP figures from the PRD and validation
  doc, cited), **Solution**, **Try it** (live URL; keep `<DEMO_CERTIFICATE_URL>`, `<VIDEO_URL>`,
  `<ARTICLE_URL>` placeholders, they are filled after deploy), **How it uses AWS Amplify Gen 3**
  (managed Postgres with RLS, Amplify auth with email OTP and Google, Data API/RPC-only writes,
  SSR routes for the letter and account deletion, Bedrock integration, hosting/cache headers,
  keep-alive), **Operating cost** (table: Amplify Basic USD 0; Bedrock Nova Lite ≈ USD 0.07/month,
  cap < USD 1, budget alerts at USD 1 and 5; GitHub Actions USD 0), **Trust and privacy**
  (hash-chained history, two-party confirmation, verifier with token in the URL fragment, data
  rights and two-step deletion), **Status** (built / not built, accurate as of `main`: specs
  001–006, 008, 009, 010 built; 007 in progress; AI is off in production until Bedrock is enabled;
  pilot uses demo data only), **How it was built** (agent team, specs, TDD; short), **Run locally**
  (keep the existing accurate commands).
- Remove the "Work in progress" and "planned, not a claim" hedges; replace them with the precise
  Status section. No marketing superlatives; plain, specific sentences.

## Task 2 — draft the article `content/article.md`
- ≥ 700 words, with the six required sections as H2 headings, worded exactly as in
  `docs/hackathon/requirements.md`: Summary of what we built · Why it matters and what problem it
  solves · An "aha" moment during the build · A community tip or resource that helped · What we
  learned and what we would do differently · What it costs to operate the app.
- The "aha" must be specific and true; good candidates from today: "AI writes the words, code
  inserts every number" (spec 008 validator), the hash chain that survives account deletion because
  it stores roles, not people (spec 009 / ADR-003), or deletion in two steps once we learned
  migrations cannot touch the auth user table. Cite the Amplify Gen 3 docs pages that helped
  (URLs from ADR-002 / ADR-003).
- It is a **draft**: nothing is published (publishing is Pablo's decision). Mark pilot numbers as
  `<PILOT_NUMBERS>` placeholders; do not invent users or results.

## Files you may touch
`README.md`, `content/article.md` (new), `content/build-log.md` (append only).
Do not touch code, specs, ADRs, legal docs or anything else.

## Verify and deliver
Word count of the article (`wc -w`), a checklist mapping each Gate 1 item (problem, solution, AWS
use, cost) to the README and article heading where it appears, and a list of every factual claim
you checked against the code with the file that proves it. Do not commit.
