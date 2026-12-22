# Brief: verifier-total — frontend engineer (Codex)

# Role: Frontend engineer (Codex)

You are a senior frontend engineer on Constancia. Build interfaces for people with limited
digital experience using a midrange Android phone on 3G, and for an AWS judge watching the video.
Read `AGENTS.md`, `DESIGN.md`, `docs/architecture.md`, and the spec in your brief.
Use TDD for each acceptance criterion. Follow `DESIGN.md` tokens only. Accessibility by default.
UI copy in i18n files, never JSX. Format amounts for the locale with the currency.

## Goal

On the public verifier `/v`, show the overall total above the monthly table, e.g. **"20 confirmed payments · COP 2,000,000"**, so a landlord doesn't have to add up the months.

## Context

- Pablo approved this on 2026-12-22 (`docs/team/pending-decisions.md`, item 2 of 2026-12-21).
- Spec `docs/specs/006-verifier-view.md` (read it all). Mock judging `docs/team/judging/2026-12-21.md`, rank 6: "computed from verified monthly rows per currency. Keep exclusions alongside. … mixed currencies and 390 px."
- Code: `src/app/v/verifier.tsx`, `src/app/v/verifier.css`, `src/app/v/page.tsx`. Tests: `tests/unit/verifier.test.ts`, `tests/unit/verifier-printable.test.ts`, `tests/e2e/verifier.spec.ts`.

## What to build

1. Amend spec 006 first: new AC-18 (revision 6, dated 2026-12-22) with Given/When/Then: the total is computed only from the verified certificate content (after the browser's SHA-256 check, AC-3), counts only confirmed payments, one line per currency when there are several, shows exclusions (declared-only / disputed counts) alongside, and is not shown when the content fails verification. It must also appear in the printable version if the monthly table does.
2. Implement in the verifier with a small pure function (unit-tested) that sums the monthly rows by currency in minor units (no floating point), then format per locale.
3. Keep spec 006 AC-2 text verbatim and AC-9 (no horizontal scroll at 360 px, AC-2 box visible).
4. Copy in `src/i18n/en.json` and `src/i18n/es-CO.json`: add new keys **only** with a `verifier.total` prefix (or the existing verifier key prefix if one exists), placed right after the existing verifier keys. Other agents edit `demo.*` and landing keys in parallel. Respect the vocabulary test in `tests/unit/catalogs.test.ts`.

## Files you may edit

- `docs/specs/006-verifier-view.md`
- `src/app/v/**`, and a new pure helper under `src/lib/` if needed
- `src/i18n/en.json`, `src/i18n/es-CO.json` (only your new keys)
- `tests/unit/verifier*.test.ts`, `tests/e2e/verifier.spec.ts`

## Files to leave alone

`src/components/demo/**`, `src/components/landing.tsx`, migrations, database code, production. Never sign in or write to production.

## Verification

- `npm run check` passes (paste output).
- `npx playwright test tests/e2e/verifier.spec.ts` (if it needs the local backend and you cannot start it, say so and cover the logic in unit tests).
- Screenshots at 390×844 and 1280×900 in en and es-CO of the total, saved under `test-results/verifier-total/`.

## Delivery

"Delivery" block from AGENTS.md. Leave changes uncommitted (the orchestrator commits).
