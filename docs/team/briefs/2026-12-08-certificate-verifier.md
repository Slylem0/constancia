# Brief: certificate-verifier — backend + frontend engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/backend-engineer.md`, `docs/team/roles/frontend-engineer.md`, `DESIGN.md`, `design/prototypes/verifier.html` and `certificate.html`, `docs/architecture.md` §3.5 and §5.2, `docs/api/rpc.md`, ADR-002.

## Goal
Specs **005 (shareable constancia)** and **006 (verifier view)**, both approved: issue an immutable certificate with aggregates only, a QR/link `/v#t=<token>`, and the static verifier page served from the CDN that fetches the anonymous aggregate and checks the digest in the browser (SHA-256, JCS canonical JSON). English identifiers only.

## TDD
Failing test first per AC (DB tests in `tests/db/certificate*.test.ts`, unit in `tests/unit/verifier*`, Playwright in `tests/e2e/verifier*`), then code. Name tests after ACs.

## Files you may touch
New migrations in `migrations/` (do not edit existing ones), `tests/db/certificate*`, `src/app/v/`, `src/lib/verifier/`, `src/lib/db.types.ts` (regenerate), `docs/api/rpc.md` (append the new RPCs), `src/i18n/*.json` (add keys under a `verifier.` prefix only), `tests/unit/verifier*`, `tests/e2e/verifier*`. Do NOT touch other `src/app/` routes, `src/components/` or `src/lib/api/` (another agent owns them); if the worker needs an "issue certificate" button, expose an RPC and note it for later.

## Verify
`npm run check:full` (AWS CLI at `~/.local/bin/aws`). Paste output. No deploys, no spending. Do not commit. Delivery block with AC → test table.
