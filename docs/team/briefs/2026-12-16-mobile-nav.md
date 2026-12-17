# Brief: mobile-nav — frontend engineer (Codex)

Read first: `AGENTS.md`, `docs/team/roles/frontend-engineer.md` (if present), `DESIGN.md`,
`docs/team/judging/2026-12-10.md` (item: mobile tabs wrap to two rows).

## Problem
On phones (360–414 px wide) the signed-in section tabs (My payments / My clients / My certificates / Profile,
and the Spanish labels, which are longer) wrap to two rows. Desktop (>= 1024 px) now uses a sidebar: do not change it.

## Do
Make the phone navigation fit one row at 360 px in both `en` and `es-CO`: e.g. a fixed bottom tab bar with the
same four sections (icon + short label, current one marked, 44 px touch targets, safe-area inset), or a single
scrollable row. Keep DESIGN.md tokens, keep roles/labels used by `tests/e2e/*` and `tests/e2e-real/journey.spec.ts`
working. Short labels in i18n only if needed (both locales; then run `node scripts/letter-evals --record-mock`).

## Files you may touch
`src/components/*.tsx` (presentation only), `src/app/*.css`, `src/i18n/*.json`, `tests/e2e/*`, `tests/evals/*` mock.

## Verify
TDD: a Playwright test that fails today: at 360x740 in `es-CO`, the nav fits one row and no horizontal scroll.
`npm run check` and `npx playwright test` green (use `env -u LD_LIBRARY_PATH` if node fails with libffi).
Screenshots at 360x740 and 1440x900 in `test-results/mobile-nav/`.

## Deliver
Do not commit (the orchestrator commits). Delivery block from AGENTS.md with the check output.
