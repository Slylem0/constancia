# Brief: demo-polish — product design + frontend (Claude)

## Goal

A judge who opens `/demo` discovers the correction path unaided, every sentence on screen is true at the moment it is shown, and the tour ends by sending them to the live sample.

## Context

Read `docs/team/judging/2026-12-22.md` (7.5/10) — the four app changes it ranks 1, 3, 5 and 8 are this brief. Screenshots it cites are in `docs/team/judging/2026-12-22-shots/` (look at 390-en-edit5…edit10, 390-en-tour8, 390-es-CO-edit7). Spec `docs/specs/012-judge-demo.md` (AC-12 was added today). Code: `src/components/demo/**`, `src/lib/demo/**`, `src/app/demo.css`. Tests: `tests/unit/demo-*.test.ts`, `tests/e2e/judge-demo.spec.ts` (has opt-in screenshots via `DEMO_DISPUTE_SHOTS=1`). `DESIGN.md` for tokens.

## Changes (amend spec 012 first, revision dated 2026-12-22 b; then TDD)

1. **Rank 1 — pending history copy.** `demo-screens.tsx` ~115: the history line "Only version 2 counts" shows while version 2 is still pending. Pick the copy by status: pending → "Neither version counts yet. Marisol must confirm version 2." (natural es-CO equivalent); confirmed → the counted copy. Check every other sentence in the dispute path for the same problem (statements that jump ahead of the state).
2. **Rank 3 — the ending.** On the final step (tour8), make "See a sample certificate" the filled/primary guide action and leave Exit secondary; remove the redundant home action when a sample URL exists. Keep the offline/no-sample behaviour (reset/home) intact.
3. **Rank 5 — discoverability.** At the moment Doña Luz is asked to confirm (edit4), offer the correction as a clearly labelled peer choice, e.g. "Try a correction · you paid COP 90,000", so judges find the branch without reading the guide. Confirm stays available.
4. **Rank 8 — visible consequence.** In the dispute path, show December's confirmed total changing from zero (while v2 is pending) to COP 90,000 (after Marisol confirms), with a line "June–November certificate unchanged" beneath, derived from the tour state (no hardcoded numbers in the view).
5. Copy in `src/i18n/en.json` and `src/i18n/es-CO.json`, only `demo.*` keys; vocabulary test applies. Then `node scripts/letter-evals --record-mock`.

## Files you may edit

`docs/specs/012-judge-demo.md`, `src/components/demo/**`, `src/lib/demo/**`, `src/app/demo.css`, `src/i18n/*.json` (only `demo.*`), `tests/unit/demo-*.test.ts`, `tests/e2e/judge-demo.spec.ts`, `tests/evals/letter/results/prompt.v3.amazon.nova-lite-v1-0.json` (only via `--record-mock`).

## Files to leave alone

Everything else (landing, verifier, README, content, database, production). Another agent edits README/article/video script in parallel.

## Verification

`npm run check` passes (paste). `npx playwright test tests/e2e/judge-demo.spec.ts` passes. Screenshots at 390×844 and 1280×900, en and es-CO, of edit4 (choice), pending (zero total + correct history line), counted (COP 90,000), and the final step, under `test-results/demo-polish/`; look at each yourself and fix anything cramped. Stop any server you start.

## Delivery

"Delivery" block from AGENTS.md. Commit atomically with conventional messages on your branch.
