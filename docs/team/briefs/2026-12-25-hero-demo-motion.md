# Brief: hero-demo-motion — frontend engineer (Codex)

## Role: Frontend engineer (Codex)

You are a senior frontend engineer on Constancia. Build interfaces for people with limited
digital experience using a midrange Android phone on 3G, and for an AWS judge watching the video.
Read `AGENTS.md`, `DESIGN.md`, `docs/architecture.md`, and the spec in your brief.

### Working method

- Use TDD for each acceptance criterion. Start with a failing component or end-to-end test,
  write the minimum code, then refactor.
- Follow `DESIGN.md` and use only its tokens and components. If something is missing, create
  a reusable component and report it in your delivery. Avoid one-off styles.
- Make accessibility the default. Use semantic HTML, labels, visible focus, AA contrast,
  keyboard navigation, and the correct `lang`. Put UI copy in i18n files, never JSX.
- Keep client-side JavaScript small, use SSR for public pages, optimize images, and justify
  any heavy dependencies.
- Cover loading, empty, error, offline, and success states. Format amounts for the locale and
  include the currency.
- Enforce authorization in RLS or on the server. Never rely on the client for security.

Done means passing AC tests and `npm run check`, plus mobile and desktop screenshots in the
delivery for each screen you changed.

## Goal
The landing hero and the `/demo` tour move like a finished product: paper that changes state, not fades.

## Context
- Spec `docs/specs/011-public-landing.md` AC-27 (rev. 10) is yours; AC-7, AC-16 to AC-18 and all of spec 012
  still hold. `DESIGN.md` §1 and "Motion".
- Today the hero swaps three states every 2 s by opacity; it reads as a slideshow and the drawing is small
  and pale. `/demo` changes state instantly, so the correction (its best moment) is easy to miss.

## Direction
- Hero: one timeline. The sheet lands on the desk and its amount is written; the phone arrives, the button
  is pressed, the copy slides out; the sheet moves into the certificate, whose seal closes the action. Hold
  on the finished state long enough to read it before looping. A chosen step plays to that state and stops.
  Make the drawing larger and stronger in ink where the layout allows, without pushing "Try the demo" below
  the fold at 1280x800 or 390x844.
- `/demo`: carbon copy slides out on confirmation and withdraws on correction; the old amount is struck; the
  month total visibly changes from and to its real values; switching phones shows which person now holds it.
  200 to 500 ms each. Buttons respond immediately and focus order does not change.
- CSS or the existing `motion` package. No new dependency. Only `transform`, `opacity`, `clip-path`. No
  bounce, glow or gradient. `prefers-reduced-motion` shows final states. No layout shift.
- Do not change any string in `src/i18n/`.

## Files you may edit
`src/components/hero-illustration.tsx`, `src/components/landing.tsx`, `src/components/demo/**`,
`src/app/demo.css`, `src/app/layout.css` (only the landing hero rules: `.landing-hero`, `.hero-*`, `.hs-*`),
`tests/e2e/landing.spec.ts`, `tests/e2e/judge-demo.spec.ts`, new unit tests for your own code.

## Files to leave alone
`src/components/story-scroll.tsx`, `src/components/story/**`, the "Scroll story" and `.sv-*` CSS, `src/i18n/`,
`src/lib/demo/` (the tested ledger rules), `/v`, database, config. Another agent is editing the story now.

## Verification
1. Failing test first for AC-27, including reduced motion and that actions work while motion is running.
2. `npm run check`; then `npx playwright test tests/e2e/landing.spec.ts tests/e2e/judge-demo.spec.ts
   tests/e2e/walkthrough.spec.ts tests/e2e/desktop-ux.spec.ts`. Expected: all pass.
3. Save frames of each hero phase and each demo change at 1440x810 and 390x844 under
   `test-results/hero-demo-motion/`, look at them, and fix what looks wrong.
Keep feedback fast without skipping checks: run independent checks side by side (lint, typecheck, unit),
keep capture scripts to about a minute, and leave Playwright workers at their default (another agent
shares this machine).

## Delivery
Work alone until done, without asking. If something is unclear, choose the most reasonable option and note
it. Do not merge, publish or deploy, and do not work around a permission block. If you cannot commit, leave
the changes in the worktree and say so. Stop servers you started. Use the "Delivery" block in AGENTS.md.
