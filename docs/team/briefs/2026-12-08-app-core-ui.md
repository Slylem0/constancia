# Brief: app-core-ui — frontend engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/frontend-engineer.md`, `DESIGN.md` (carbon-copy receipt-book concept; prototypes in `design/prototypes/`), `docs/product/flows.md`.

## Goal
The worker and witness screens for specs **001, 002, 003** (approved): passwordless sign-in with 6-digit email code, invite a witness by WhatsApp link, witness accepts the link, worker home with payment list, register a payment, witness confirms / asks for a correction, worker corrects. Mobile-first (low-end Android, WhatsApp in-app browser), accessible, bilingual: all strings in `src/i18n/en.json` and `src/i18n/es-CO.json`, English default.

## Data access
Another agent is building the database in parallel. Code against the RPC names in `docs/architecture.md` §4.2 through one typed module `src/lib/api/` (thin wrapper over the Amplify Gen 3 client the scaffold uses). Unit-test components and that module with mocks. If an RPC shape is unclear, put your assumption in `src/lib/api/README.md`; the orchestrator reconciles it with `docs/api/rpc.md` later.

## TDD
For each UI-level AC of 001–003: failing test first (Vitest + Testing Library in `tests/unit/`, Playwright flows in `tests/e2e/` with mocked API), then code. Name tests after ACs.

## Files you may touch
`src/app/` (NOT `src/app/v/` — the verifier is a later task), `src/components/`, `src/lib/api/`, `src/i18n/`, `tests/unit/`, `tests/e2e/`. Do NOT touch `migrations/`, `tests/db/`, `src/lib/db.types.ts`, `seed.sql`.

## Verify
`npm run check` must pass; paste output. Do not deploy. You cannot commit: leave changes in the worktree. Deliver the Delivery block from AGENTS.md with an AC → test table.
