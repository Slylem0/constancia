# Brief: judge-demo-tour — product designer + frontend (Kiro)

Read first: `AGENTS.md`, `DESIGN.md`, `docs/specs/012-judge-demo.md` (approved), specs 003, 008 (AC-7, AC-11) and 011, `docs/legal/risks.md` §2, `src/components/landing.tsx`, `src/components/payments.tsx`, `src/components/app-shell.tsx`, `src/components/letter-panel.tsx`, `src/lib/letter/`, and `/home/pablo/.claude/plugins/cache/impeccable/impeccable/4.8.0/skills/impeccable/reference/craft-floor.md`.

## Goal

A judge clicks "Try the demo" on the landing and, in about a minute and without an account, records a payment as Marisol, switches to Doña Luz, confirms it, and sees a corrected payment's history and a sample letter. Everything is a local simulation.

## Scope

Spec 012 AC-1, AC-2, AC-3, AC-4, AC-6 (the tour's view of the history), AC-8, AC-10, and the template part of AC-9. Another agent builds the database seed (AC-5, AC-7, AC-11, the ledger half of AC-6).

- New static route `/demo`. No backend call of any kind, no storage, no analytics. Reload resets it.
- Reuse the app's real presentational components and wording where they do not pull in the API client; otherwise mirror them. The tour must look like the product. The role switch is the memorable moment: make it obvious whose screen this is.
- One short instruction per step, one clear next action. Persistent label with role, "fictional data", "local simulation", and Exit and Reset controls.
- Put state in a pure reducer (`src/lib/demo/`) and test its transitions against spec 003. The worker alone can never reach "confirmed".
- Letter: no reviewed AI output exists for this sample yet. Render the validated standard template (spec 008) from the sample data, labelled as the standard template with no AI attribution. Build the artifact slot so a reviewed AI letter can be added per locale and digest later. Do not call Bedrock and do not write a fake AI letter. Until a digest exists for this sample, show no invented digest or code: say the letter belongs to the simulation.
- The live sample certificate still shows an older, different sample. When linking to it, say it is a separate live example. Never imply its totals match the tour.
- Landing: "Try the demo" becomes the primary action, the sample certificate second, sign-in stays visible. Also offer it at the end of the story.

## Shared sample (both agents use exactly this; do not change it)

- Worker Marisol; clients Alba and Doña Luz; every name is synthetic and labelled demo.
- Period June 1 to November 30, 2026. 20 confirmed payments, COP 100,000 each (10000000 minor units), COP 2,000,000 total.
- Payment dates: Jun 5, 15, 25 · Jul 4, 11, 18, 25 · Aug 5, 15, 25 · Sep 5, 15, 25 · Oct 4, 11, 18, 25 · Nov 5, 15, 25 (3/4/3/3/4/3).
- Clients alternate in date order starting with Alba: odd positions Alba, even positions Doña Luz (10 each).
- The corrected payment is Jun 15 (position 2, Doña Luz): v1 COP 110,000 by Marisol; Doña Luz answers "Does not match" and corrects to COP 100,000 (v2); Marisol confirms v2.
- Alba's account was created 30 days before her first confirmation on the link and Doña Luz's 29 days before hers, so only Doña Luz has the new-account flag.
- The tour exercise is a separate payment of COP 100,000 dated Dec 5, 2026, outside the period. It never changes the sample.

## Files you may edit

New `src/app/demo/**`, `src/components/demo/**`, `src/lib/demo/**`; `src/components/landing.tsx` and `src/components/story-scroll.tsx` (only the actions); CSS in `src/app/`; `src/i18n/*.json`; `docs/specs/011-public-landing.md` (AC-1 and AC-14 actions, revision line); `docs/specs/012-judge-demo.md` (clarifications only); tests; letter-eval mock via `node scripts/letter-evals --record-mock`; screenshots `docs/team/judging/2026-12-20-shots/demo-tour-*.png` (< 400 KB each).

Minimal extraction of a presentational component from `payments.tsx` or `letter-panel.tsx` is allowed if behaviour stays identical. Leave alone `account.tsx`, `src/components/sign-in/**`, `core-app.tsx` (another agent is editing them), auth, migrations, `scripts/`, `package.json`.

## Tests and delivery

TDD. Unit tests for the reducer. `tests/e2e/judge-demo.spec.ts`: full journey in en and es-CO at 360 px and 1280 px, keyboard only, axe, two independent tabs, reset, and a network recorder proving only static assets are requested with the backend blocked. `npm run check` and the full `npx playwright test` pass. Commit on your branch with conventional messages; do not push. Finish with the "Delivery" block from AGENTS.md.
