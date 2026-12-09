# Brief: public-landing — frontend engineer + UX (Claude)

Read first and follow: `AGENTS.md`, `docs/specs/011-public-landing.md` (**approved** by Pablo on
2026-12-09), `DESIGN.md` and `design/brand/`, `docs/team/roles/frontend-engineer.md`,
`.claude/agents/ux-designer.md`, `docs/legal/risks.md` §2 (vocabulary: never "verified income"),
`docs/team/judging/2026-12-09.md` (why this matters: judges and landlords see only a sign-in form
today), `README.md` (product wording to stay consistent with).

## Goal
Implement spec 011: a public, static landing at `/` for signed-out visitors that explains
Constancia in one sentence and three steps, with "See a sample certificate" as the primary action
(opens the real demo certificate) and sign-in as a secondary action. Signed-in users keep their
home screen. It must look designed for the product, not like a template: it is the first thing a
judge sees.

## Facts you need
- The demo certificate URL is provided at build time as `NEXT_PUBLIC_DEMO_CERTIFICATE_URL` (already
  set in production; locally, test both with a value and empty → no button, AC-2).
- `/` today renders `<CoreEntry entry="home" />` → `src/components/core-app.tsx`, which shows the
  sign-in form when there is no profile. Keep the sign-in flow intact (specs 001–010 e2e must stay
  green); the landing replaces only the signed-out view of `/`, and must render with no backend call
  before the visitor acts (AC-3: backend paused → landing still complete).
- Bilingual: en default, es-CO full translation, every string in `src/i18n/*.json` under
  `landing.`; the existing language switch must work on the landing.

## TDD
Failing test first per AC: Playwright `tests/e2e/landing*.spec.ts` (AC-1, AC-2 with and without the
env var, AC-3 with the backend mocked unreachable, AC-4 signed-in regression, AC-5 360 px and desktop
with no horizontal scroll and an axe accessibility check if the project has it, otherwise contrast
checks), unit tests in `tests/unit/landing*` for the vocabulary rule (AC-6, reuse the forbidden-terms
list).

## Files you may touch
`src/app/page.tsx`, new `src/components/landing*.tsx`, minimal changes in
`src/components/core-app.tsx` only to render the landing when signed out on `/`,
`src/app/layout.css` / `src/app/tokens.css` (landing styles only, reuse tokens), `src/i18n/*.json`
(keys under `landing.`), `public/` (new landing images only, optimized), `tests/e2e/landing*`,
`tests/unit/landing*`.

## Do not touch
`src/components/payments.tsx`, `src/lib/api/`, `src/app/api/`, `src/lib/letter/`,
`src/lib/screenshot/`, `migrations/`, `src/app/v/`, `src/lib/verifier/`, docs, specs.
(Another agent is building spec 007 in `payments.tsx` and `src/lib/api/` in parallel.)

## Verify
`npm run check` and `npm run test:e2e` (the landing needs no database; do not start a docker stack
unless an existing e2e needs it, and stop only what you start). Attach desktop and mobile
screenshots in en and es-CO. No deploys. Do not commit. End with the Delivery block from AGENTS.md.
