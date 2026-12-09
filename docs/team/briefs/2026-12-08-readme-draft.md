# Brief: readme-draft — content writer (Hermes)

## Goal
Write the first real `README.md` at the repo root, in English, for hackathon judges (Amazon employees; Gate 1 is an AI reader).

## Read first
`AGENTS.md`, `docs/product/prd.md`, `docs/decisions/ADR-001*`, `docs/decisions/ADR-002*`, `docs/decisions/spike-gen3-results.md`, `DESIGN.md`, `package.json`, `docs/product/research/2026-12-07-constancia-validation.md`.

## Content
1. One-paragraph pitch: a co-confirmed payment history for informal workers (pilot: a paid caregiver in Bogotá). Promise is "payments confirmed by both parties", NEVER "verified income".
2. How it works (worker records, client confirms, shareable QR constancia, verifier sees aggregates only).
3. Why Amplify Gen 3: managed Postgres + RLS, Better Auth email OTP, Data API, static verifier on the CDN, Basic plan at USD 0.
4. Architecture diagram as a Mermaid block (from ADR-002).
5. Local development: `npm install`, `npm run dev`, `npm run check`, `npm run check:full` and their prerequisites (from the spike results).
6. Status: "Work in progress — hackathon build, Dec 2026" plus a short honest list of what is not built yet.
7. Placeholders `<LIVE_URL>`, `<VIDEO_URL>`, `<ARTICLE_URL>`.

## Rules
- Only create/edit `README.md`. Touch nothing else.
- No invented numbers, users or results. No personal data. Plain, specific language; no marketing fluff.
- Do not commit; leave the file in your worktree.

## Deliver
The Delivery block from AGENTS.md.
