# Brief: demo-ending — frontend (Codex)

Preamble: `docs/team/roles/frontend.md` if present.

## Goal

End the tour on the live proof, and label the landing's story as separate from the live sample. Implements ranks 3 and 8 of `docs/team/judging/2026-12-21.md`. Wording and order only: no new feature.

## Changes

1. `/demo` last step: replace "That is the whole tour" with a prompt to check the six months a landlord sees. Place the live sample link above the letter, with the note that the December payment is not in it. If the demo URL is not configured, keep a sensible ending without a dead link.
2. Landing, last story scene: say the card is a three-month illustration and that the sample certificate is a separate six-month example. Short, and only when the sample link is shown.
3. English and es-CO. Record both wording changes in specs 011 and 012.

## Files you may edit

`src/components/demo/**`, `src/app/demo.css`, `src/components/landing.tsx`, `src/components/story-scroll.tsx`, `src/components/story/**`, `src/app/layout.css`, `src/i18n/*.json`, specs 011 and 012, related tests, and `tests/evals/letter/results/*` only through `node scripts/letter-evals --record-mock` after i18n changes. Leave README, `content/**`, auth and `core-app.tsx` alone.

## Verification

Failing tests first. Both locales at 360 and 1280 px, no overlap or horizontal scroll, axe clean. `npm run check` and full `npx playwright test` pass. Temporary files stay in the worktree, not `/tmp`; stop any server you start.

## Delivery

"Delivery" block from AGENTS.md. Leave changes uncommitted.
