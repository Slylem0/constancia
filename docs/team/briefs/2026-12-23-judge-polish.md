# Brief: judge-polish — frontend (Codex)

Preamble: read and adopt `docs/team/roles/frontend-engineer.md`.

## Goal

Two copy changes ranked 2 and 6 in `docs/team/judging/2026-12-22b.md` ("Ten changes ranked"), plus one wording fix. Each one makes a judge's first reading more accurate.

## Tasks

1. **Landing periods (rank 2, spec 011).** The last story scene labels the certificate "Three-month illustration" and the CTA "Open a separate six-month sample". Name the periods so nobody confuses them: label **"Illustration · October–December"** and CTA **"Open the June–November sample"** (es-CO: "Ilustración · octubre–diciembre", "Abrir la muestra de junio a noviembre"). Keys `landing.story.s7.label`, `landing.story.s7.sample`, and check `landing.story.s7.periods` still reads well (shorten it or drop the redundancy if the new labels already say it). First add a short rev entry and one AC to `docs/specs/011-public-landing.md`. Then update the tests that assert these strings (`tests/e2e/story-overlap.spec.ts`, `tests/e2e/story-scroll.spec.ts`, `tests/e2e/landing.spec.ts` as needed). The overlap test must stay green at 1568 px and 390 px (the label may get longer).
2. **Verifier limit beside the result (rank 6, spec 006).** In `src/app/v/verifier.tsx`, right beside the green result (`verifier.match`, before the amount and table), add one short line: **"The code matches this record. Identity and source of funds are not checked."** (es-CO: "El código coincide con este registro. No se verifican la identidad ni el origen del dinero."). Keep it visually secondary to the seal, but readable (contrast AA). Do not remove the longer `verifier.limits` section. Add a rev entry and one AC to `docs/specs/006-verifier-view.md`, a failing test first (e2e in `tests/e2e/verifier.spec.ts`, and unit if a verifier unit test exists), both locales.
3. **Gender-neutral wording.** `verifier.referencesCheck` says "in her bank or wallet app, or in her statement". The worker can be anyone: use "their" in English, and check the es-CO string is neutral ("su"). Search both catalogs for other "her"/"his"/"she"/"he" that refer to `{worker}` or a generic user and neutralize them (story characters with names, like Marisol, keep their pronouns). List what you changed.

After any catalog change run `node scripts/letter-evals --record-mock`.

## Files you may edit

`src/components/landing.tsx`, `src/components/story-scroll.tsx` (only if markup must change), `src/app/v/verifier.tsx`, `src/app/v/*.css` or the verifier stylesheet it already uses, `src/i18n/en.json`, `src/i18n/es-CO.json`, `tests/e2e/story-overlap.spec.ts`, `tests/e2e/story-scroll.spec.ts`, `tests/e2e/landing.spec.ts`, `tests/e2e/verifier.spec.ts`, `tests/e2e/pilot-verifier.spec.ts` (only if a string assertion breaks), `tests/unit/*verifier*`, `tests/evals/letter/results/*` (only via `--record-mock`), `docs/specs/011-public-landing.md`, `docs/specs/006-verifier-view.md`.

## Files to leave alone

Everything else, in particular `src/components/demo/*` and the `demo.*` keys (another agent is editing the demo at the same time). No deploy, no production writes.

## Verification

`npm run check` green, then `npx playwright test tests/e2e/landing.spec.ts tests/e2e/story-overlap.spec.ts tests/e2e/story-scroll.spec.ts tests/e2e/verifier.spec.ts tests/e2e/pilot-verifier.spec.ts` green.

## Delivery

"Delivery" block from AGENTS.md. Codex cannot commit; leave changes uncommitted.
