# Brief: data-rights — backend + frontend engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/backend-engineer.md`, `docs/team/roles/frontend-engineer.md`, **spec 009 (Rev. 5, amended 2026-12-09)**, specs 004 and 005 as amended, `docs/api/rpc.md`, `docs/legal/privacy.md`, `docs/legal/terms.md`, `DESIGN.md`.

## Goal
Implement spec 009 (approved): account deletion that **erases or irreversibly anonymizes** the person's identifying data while the hash chain and the other party's history stay valid; data export (download my data); the rights/timelines screen; and every other AC of spec 009. Follow the spec's "Implementation notes for the backend engineer".

## TDD
Failing test first per AC: DB tests in `tests/db/data-rights*.test.ts` (including: chain still verifies after deletion; former witness shows as "account deleted"; no identifying data left in any table; other party's history intact), unit in `tests/unit/data-rights*`, Playwright in `tests/e2e/data-rights*`. Name tests after ACs.

## Files you may touch
New migrations in `migrations/` (never edit existing ones), `tests/db/data-rights*`, `src/lib/db.types.ts` (regenerate), `docs/api/rpc.md` (append), `src/app/` (not `src/app/v/`), `src/components/` (account/settings area), `src/lib/api/`, `src/i18n/*.json` (keys under `dataRights.`), `tests/unit/data-rights*`, `tests/e2e/data-rights*`. Do NOT touch `src/app/v/`, `src/lib/verifier/`, `seed.sql`, `scripts/`, `amplify.jsonc` (another agent owns them).

## Verify
`npm run check:full` (AWS CLI at `~/.local/bin/aws`, first on PATH). Stop docker stacks you start (memory is tight). No deploys. Do not commit. Delivery block with AC → test table.
