# Brief: story-premium — motion designer + frontend (Claude)

## Goal
The scroll story on `/` feels like an authored, premium piece, and its climax acts out the correction
rule. Pablo's words: better scroll, better storytelling, more premium animations.

## Context
- Spec `docs/specs/011-public-landing.md` rev. 10: AC-24, AC-25, AC-26 are yours; AC-8 to AC-14 and AC-20 to
  AC-23 still hold except where rev. 10 supersedes them. `DESIGN.md` §1 and "Motion".
- Seen live on 2026-12-25 at 1440x810 and 390x844: drawings use about a quarter of the window, pale lines
  on pale paper; long stretches with one small heading and nothing else; scene headings are small; every
  scene has the same weight, so there is no climax; on phones the calendar repeats in scene 2 and the
  certificate appears three times almost unchanged.
- Why the climax matters: mock judges (`docs/team/judging/2026-12-23.md`) say a rushed reviewer sees "a
  familiar receipt tracker". Originality is also the tie-break criterion.

## Direction
Load the `impeccable` skill and its `animate` reference first. Write a short motion thesis (focal moment,
continuity, budget) in your delivery. Then:
- One sheet of paper is the protagonist from "she writes it down" to the certificate; the visitor follows it.
- Much larger drawings and scene headings, stronger ink contrast, real paper presence (crisp edge, the one
  `--shadow-paper`). Vary the scale: quiet scenes, then the focal scene at full stage size. The focal scene
  may use a full-bleed token color field (`--ink` or `--carbon`) if contrast passes AA.
- Tighten dead scroll. Exits are faster than entrances; no bounce.
- Phones get their own composition of the focal scene, not a shrunken desktop.
- Stay on the existing `motion` library and `story/choreography.ts` approach. No new dependency. Only
  `transform`, `opacity` and, for the strike or ink, `clip-path`. Never intercept or snap scrolling.
- Copy: short, plain; run the `antislop` skill on new strings in `en` and `es-CO`. No invented facts.

## Files you may edit
`src/components/story-scroll.tsx`, `src/components/story/**`, `src/app/layout.css` (only the "Scroll story"
section and the `.sv-*` rules), `src/i18n/*.json` (only `landing.story.*`), `tests/unit/story-scroll.test.ts`,
`tests/e2e/story-scroll.spec.ts`, `tests/e2e/story-overlap.spec.ts`, letter eval results via `--record-mock`,
and the story notes of spec 011.

## Files to leave alone
Hero (`landing.tsx`, `hero-illustration.tsx`, `.hs-*`, `.hero-*`), `/demo`, `/v`, database, config. Another
agent is editing the hero and `/demo` now.

## Verification
1. Failing test first for each AC. Update tests that encode superseded behavior (seven scenes, total
   300,000, disputed slip) to rev. 10; never weaken the overlap checks.
2. `node scripts/letter-evals --record-mock`, then `npm run check`.
3. Full `npx playwright test` (you change strings; also grep `tests/` for each old string).
4. Look at frames yourself at 1440x810, 1280x800 and 390x844 (en and es-CO), plus reduced motion. Save them
   and one full-scroll video under `test-results/story-premium/`. Check smoothness with 4x CPU throttling
   and report long frames.
Keep feedback fast without skipping checks: run independent checks side by side (lint, typecheck, unit),
keep capture scripts to about a minute, and leave Playwright workers at their default (another agent
shares this machine).

## Delivery
Work alone until done, without asking. If something is unclear, choose the most reasonable option and note
it. Do not merge, publish or deploy, and do not work around a permission block. Commit atomically. Stop
servers you started. Use the "Delivery" block in AGENTS.md and list the frame files.
