# Brief: landing-labels — frontend engineer (Codex)

# Role: Frontend engineer (Codex)

You are a senior frontend engineer on Constancia. Read `AGENTS.md`, `DESIGN.md` and the spec in
your brief. Use TDD for each acceptance criterion. Follow `DESIGN.md` tokens only.
Accessibility by default. UI copy in i18n files, never JSX.

## Goal

The landing's scroll story makes clear that its three-month example (October–December, one excluded dispute) is an **illustration**, and that the link at the end opens a **separate six-month sample**, so judges don't think the two examples should match.

## Context

- Pablo approved this on 2026-12-22. Mock judging `docs/team/judging/2026-12-21.md`, rank 8: "Label the final scroll card 'Three-month illustration' and its link 'Open a separate six-month sample'. … Assert the different periods in both locales."
- Spec `docs/specs/011-public-landing.md` (AC-7, AC-9, AC-14). Code: `src/components/landing.tsx` and any story component it uses (find them with grep for the story scenes). Tests: `tests/unit/landing.test.ts`, `tests/unit/story-scroll.test.ts`, `tests/e2e/landing.spec.ts`, `tests/e2e/story-scroll.spec.ts`.

## What to build

1. Amend spec 011 (revision dated 2026-12-22): AC-14 gets the labels; add the assertion that the illustration's period and the sample's period are named differently in both locales.
2. Label the final story card / illustration as a three-month illustration and the sample link as opening a separate six-month sample. Keep the order of actions in AC-14 and AC-2's behaviour.
3. Copy in `src/i18n/en.json` and `src/i18n/es-CO.json`: change existing landing/story keys or add new ones next to the existing landing/story keys only. Other agents add `demo.*` and verifier keys in parallel. Respect the vocabulary test.

## Files you may edit

- `docs/specs/011-public-landing.md`
- `src/components/landing.tsx` and the story components under `src/components/` it imports (not `src/components/demo/**`)
- `src/i18n/en.json`, `src/i18n/es-CO.json` (only landing/story keys)
- `tests/unit/landing.test.ts`, `tests/unit/story-scroll.test.ts`, `tests/e2e/landing.spec.ts`, `tests/e2e/story-scroll.spec.ts`

## Files to leave alone

`src/app/v/**`, `src/components/demo/**`, database code, production.

## Verification

- `npm run check` passes (paste output).
- `npx playwright test tests/e2e/landing.spec.ts tests/e2e/story-scroll.spec.ts` (say so if it needs the local backend).
- Screenshots 390×844 and 1280×900 in en and es-CO of the final card under `test-results/landing-labels/`.

## Delivery

"Delivery" block from AGENTS.md. Leave changes uncommitted (the orchestrator commits).
