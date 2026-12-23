# Brief: demo-old-amount — frontend + design (Codex; reassigned from Kiro, monthly limit reached)

Preamble: read and adopt `docs/team/roles/frontend-engineer.md`. Read `AGENTS.md` and `docs/specs/012-judge-demo.md` first.

## Goal

The judge demo (`/demo`) shows the correction rule: a payer corrects 100,000 to 90,000 and neither amount counts until the worker agrees. Two changes ranked 4 and 9 in `docs/team/judging/2026-12-22b.md` ("Ten changes ranked") make that rule provable inside the demo:

1. **Counted-step copy (rank 4).** On the counted December step, `demo.guide.counted` ends with "Last, read a sample letter." Replace the ending with: **"December is outside the sample. See what a landlord receives."** (es-CO natural translation, e.g. "Diciembre no está en la muestra. Mira lo que recibe un arrendador."). Check `demo.guide.letter` too, so the two lines don't repeat each other.
2. **"Try confirming the old amount" (rank 9).** After the correction is confirmed as version 2 (90,000), offer an optional, clearly secondary action **"Try confirming the old amount"**. When the judge presses it, the demo simulates the server's answer: the old version 1 (100,000) is rejected because it is stale, the counted total stays 90,000, and a short line explains why ("Version 1 was replaced. Only the version both people agreed to counts."). The screen must label this explicitly as a simulation of the server rule (the demo makes no network calls; keep it that way) and link to the real server test: `https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/tests/db/core.test.ts#L232` (open in a new tab, `rel="noopener"`). The action is optional: the tour must still flow to the end without it, Back/Reset must restore state, and the counted total must never change. Both locales. Keyboard and screen-reader accessible (focus moves to the result, it is announced with `role="status"`). Mobile 390 px and desktop 1280 px must both look intentional, not cramped. No generic "AI" styling: reuse the existing demo visual language.

## Process

Spec first: add a rev entry and ACs (one for each change) to `docs/specs/012-judge-demo.md`, marked "approved by the orchestrator 2026-12-23 from judging 2026-12-22b". Then TDD: failing tests in `tests/unit/demo-tour.test.ts` (state machine: stale attempt rejected, total unchanged, reset restores) and `tests/e2e/judge-demo.spec.ts` (both locales, 390 and 1280), then the code. After any catalog change run `node scripts/letter-evals --record-mock`. Codex cannot commit: leave changes uncommitted.

## Files you may edit

`src/components/demo/*`, `src/app/demo/*` (only if needed), demo stylesheet(s) already used by the demo, `src/i18n/en.json` and `src/i18n/es-CO.json` (**only `demo.*` keys**: another agent edits landing and verifier keys at the same time), `tests/unit/demo-tour.test.ts`, `tests/e2e/judge-demo.spec.ts`, `tests/evals/letter/results/*` (only via `--record-mock`), `docs/specs/012-judge-demo.md`.

## Files to leave alone

Everything else: landing, verifier, story, migrations, README, article. No deploy, no production writes.

## Verification

`npm run check` green, then `npx playwright test tests/e2e/judge-demo.spec.ts` green. Take two screenshots (390 and 1280) of the rejected-stale state into the scratch folder `/tmp/demo-old-amount/` (outside the repo) and mention their paths.

## Delivery

"Delivery" block from AGENTS.md.
