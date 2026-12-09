# Brief: certificate-ui — frontend engineer (Claude)

Read first and follow: `AGENTS.md`, `docs/team/roles/frontend-engineer.md`, `DESIGN.md`, `design/prototypes/certificate.html`, specs 005 and 006, `docs/api/rpc.md` (certificate RPCs), `src/lib/api/`.

## Goal
Worker controls for spec 005 (approved): from her home, **issue** a constancia (choose period/links as the spec allows), see the **list** of issued ones, **share** (WhatsApp link + QR, print view) and **revoke**. Shared summaries must be expiring and revocable and show the limits box (legal opinion `docs/legal/legal-opinion.md`, gate 4). Bilingual en/es-CO, mobile-first, accessible.

## TDD
Failing test first per UI AC of spec 005 (unit in `tests/unit/certificate-ui*`, Playwright in `tests/e2e/certificate-ui*` with mocks or the local stack). Name tests after ACs.

## Files you may touch
`src/app/` (not `src/app/v/`), `src/components/`, `src/lib/api/`, `src/i18n/*.json` (new keys under `certificate.`), `tests/unit/certificate-ui*`, `tests/e2e/certificate-ui*`. Do NOT touch `migrations/`, `amplify.jsonc`, `.github/`, `scripts/`, `docs/ops/` (another agent owns them).

## Verify
`npm run check:full` (AWS CLI at `~/.local/bin/aws`). Stop docker stacks you start when done (memory is tight). Do not commit. Delivery block with AC → test table.
