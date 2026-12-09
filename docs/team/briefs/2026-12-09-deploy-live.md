# Brief: deploy-live — DevOps/SRE (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/devops-sre.md`, ADR-001, ADR-002, `docs/architecture.md` §7, `docs/decisions/spike-gen3-results.md`, `docs/ops/`.

## Goal
Constancia live on a public Amplify Gen 3 URL on the **Basic (free) plan**, with **demo data only** (no real people), and kept awake through judging.

1. Create (or reuse if it exists) the Amplify Gen 3 app `constancia`, environment `prod`, us-east-1, Basic plan, `MaxBackendCapacityUnits: 1`. Apply all migrations, deploy the current `main` (source upload as in the spike). Never touch the `constancia-spike` app.
2. Smoke-test the live URL: home, `/join`, `/confirm`, `/v` (verifier) load; sign-in email code arrives (use an address the orchestrator gives you later — for now test only that the page loads and the API answers `heartbeat`).
3. Keep-alive + daily job: a GitHub Actions workflow `.github/workflows/keep-alive.yml` (daily cron + manual dispatch) that calls the anonymous `heartbeat` RPC on the live backend, reading `vars.AMPLIFY_BACKEND_URL` and `vars.AMPLIFY_BACKEND_PUBLISHABLE_KEY` (publishable, not secret). Also satisfy AC-001-19 (purge of expired invitations): implement it so the daily call triggers the purge safely (e.g. heartbeat runs an idempotent, non-parameterized purge as security definer) — via a NEW migration with a DB test first (TDD); keep anonymous callers unable to do anything else.
4. Write `docs/ops/deploy.md`: exact commands to deploy, roll back, resume a paused backend, and check usage/cost; the live URL; the two repo variables to set.

## Files you may touch
`amplify.jsonc`, `.github/workflows/keep-alive.yml`, `scripts/` (deploy helpers), `migrations/` (new files only), `tests/db/` (new tests), `docs/ops/`, `README.md` (only the `<LIVE_URL>` placeholder).

## Rules
Zero cost: Basic plan only, no paid add-ons, no Bedrock. Do not delete any AWS resource. No secrets in the repo. AWS CLI at `~/.local/bin/aws` (put it first on PATH). Stop docker stacks you start when done (memory is tight). `npm run check:full` must pass. Do not commit. Delivery block with the live URL and smoke-test evidence.
