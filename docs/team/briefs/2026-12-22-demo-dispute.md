# Brief: demo-dispute — frontend + product (Claude)

## Goal

In `/demo`, a judge on Doña Luz's screen can press **"Doesn't match"** on Marisol's pending payment, see that payment excluded from the counts, watch Marisol correct the amount, and see it counted once only after Doña Luz confirms the new version. This is the product's most original rule (changing the amount voids prior assent) and today the tour only shows it already finished.

## Context

- Pablo approved this on 2026-12-22 (`docs/team/pending-decisions.md`, item 1 of 2026-12-21).
- Spec `docs/specs/012-judge-demo.md` — read it all, especially AC-2, AC-3, AC-4, AC-6, AC-10 and "Clarifications from the tour build". The real rule lives in spec 003 AC-5–7 (resolved amount disagreement), distinct from 003 AC-8 (unrecognised payment).
- Latest mock judging `docs/team/judging/2026-12-21.md`, rank 10: "Add a local 'Doesn't match' replay on Doña Luz's screen. Show the amount excluded until Marisol reconfirms, then counted once. Keep the live sample immutable."
- Existing code: `src/components/demo/demo-tour.tsx`, `demo-screens.tsx`, `demo-parts.tsx`, `use-locale.ts`; tests `tests/unit/demo-tour.test.ts`, `demo-ui.test.ts`, `demo-ledger.test.ts`, `tests/e2e/judge-demo.spec.ts`. Reuse the existing demo ledger logic; if the real app has a pure function for counting versions, reuse it rather than duplicating the rule.
- Design: `DESIGN.md`. Use its tokens only. Run the `impeccable` or `frontend-design` skill if you want, but stay inside the existing visual system.

## What to build

1. Amend spec 012 first: add an AC (e.g. AC-12) with Given/When/Then for the replay, in English, revision note dated 2026-12-22. Keep it a local, in-memory simulation (AC-3/AC-4 still hold: no backend calls, no storage beyond what exists).
2. On Doña Luz's confirm screen, next to "Confirm", offer "Doesn't match" (amount differs). She enters the amount she actually paid (or picks a preset, your call; keep it fast for a judge). The payment shows as disputed/excluded with the counts updated.
3. The tour switches back to Marisol, who sees the disagreement and records the corrected amount (version 2). Counts still exclude it until Doña Luz confirms v2. Then it counts once. History shows the three events in order.
4. The guided rail (`demo.guide.*`) must lead a judge through this path without reading docs; keep the existing happy path reachable (a judge can still just press Confirm). Reset returns to the opening state.
5. All copy in `src/i18n/en.json` and `src/i18n/es-CO.json` (natural Colombian Spanish). Add new keys **only** with the `demo.` prefix, placed right after the existing `demo.*` keys, so other branches editing other parts of the catalogs don't conflict. Respect the vocabulary test (no "employer", "salary", "official", "tamper-proof", etc. — see `tests/unit/catalogs.test.ts` and spec 006 AC-15).

## Files you may edit

- `docs/specs/012-judge-demo.md`
- `src/components/demo/**`
- `src/i18n/en.json`, `src/i18n/es-CO.json` (only `demo.*` keys)
- `tests/unit/demo-*.test.ts`, `tests/e2e/judge-demo.spec.ts`

## Files to leave alone

Everything else, in particular `src/app/v/**`, `src/components/landing.tsx`, the real ledger/database code, migrations, and production. Another agent is editing the verifier and another the landing in parallel.

## Working method

TDD: failing test for each new AC clause → minimum code → refactor. Never weaken an existing test.

## Verification

- `npm run check` passes (paste output).
- `npx playwright test tests/e2e/judge-demo.spec.ts` passes (it should not need the local backend; if it does, say so).
- Screenshots at 390×844 and 1280×900, in en and es-CO, of: the "Doesn't match" step, the excluded state, and the counted-once state. Save them under `test-results/demo-dispute/` and list them.

## Delivery

"Delivery" block from AGENTS.md. Commit atomically with conventional messages on your branch.
