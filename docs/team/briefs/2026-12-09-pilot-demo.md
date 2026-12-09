# Brief: pilot-demo — backend + DevOps engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/backend-engineer.md`, `docs/team/roles/devops-sre.md`, **spec 010**, specs 005/006 "How it is demonstrated", `docs/api/rpc.md`, `docs/ops/deploy.md`.

## Goal
1. Implement spec 010 (approved): metrics query (M1, M2), confirmation-opened event (M3), demo accounts (`demo = true`, never linkable with real accounts, certificates carry `demo: "true"` in the digest and the "Demo data" banner on the verifier and in letters), and the demo seed script (a worker and two witnesses on team-controlled addresses, synthetic payments, one disagreement and one correction; touches no non-demo row).
2. A **public demo certificate** for judges: the seed issues one long-lived demo certificate; write its verifier URL into `docs/ops/demo.md` and the README "Try it" section (placeholder `<DEMO_CERTIFICATE_URL>` if it can only be produced after deploy, plus the exact command to produce it).
3. **Cache fix:** HTML pages are cached `max-age=3600`, so users saw an old page after a deploy. Make HTML revalidate (`no-cache` or a short max-age) while hashed `/_next/static/*` assets stay immutable, using Amplify Gen 3 headers config or Next.js headers. Verify with `curl -I` against the local build.

## TDD
Failing test first per AC (DB in `tests/db/pilot*`, unit `tests/unit/pilot*`, e2e `tests/e2e/pilot*` incl. the demo banner on `/v`).

## Files you may touch
New migrations in `migrations/`, `tests/db/pilot*`, `seed.sql`, `scripts/` (demo seed), `src/lib/db.types.ts` (coordinate: regenerate at the end), `docs/api/rpc.md` (append), `src/app/v/`, `src/lib/verifier/`, `src/i18n/*.json` (keys under `demo.` only), `next.config.ts`, `amplify.jsonc` (headers only), `docs/ops/`, `README.md` (Try it section), `tests/unit/pilot*`, `tests/e2e/pilot*`. Do NOT touch `src/components/` or `src/lib/api/` (another agent owns them).

## Verify
`npm run check:full`. Stop docker stacks you start. No deploys (the orchestrator deploys). Do not commit. Delivery block with AC → test table.
