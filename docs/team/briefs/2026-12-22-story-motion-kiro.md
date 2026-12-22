# Brief: story-motion-kiro — motion/visual designer + frontend (Kiro, Claude Opus 5.5, effort max)

## Goal

The landing's scroll story (`/`, below the hero) reads like a crafted, editorial piece: **no text ever overlaps a visual or another text at any scroll position, at any width**, the visual **alternates sides** scene by scene (text left / visual right, then visual left / text right, and so on) with a smooth, intentional transition between sides, and the copy is tight and human (anti-slop). Pablo looked at it live and said text sometimes collides and mixes with the drawings, and he wants better animations with the left↔right switching.

## What Pablo and the orchestrator saw live (2026-12-22, Chrome, ~1568 px wide, es-CO)

1. During transitions the outgoing visual fades **on top of** the incoming one: the October calendar is still visible over the "Pago recibido" slip; the slip slides over the "Solicitud de arriendo" form.
2. Scene 5 ("Los pagos confirmados se suman, mes tras mes.") jumps to the right column and the flying receipt + green "Confirmado por las dos partes" stamp land **on top of its heading**.
3. The phone of scene 4 is cut off at the right edge of the stage at one point.
4. Visuals sit always on the right except scene 5, so the side change looks accidental, not designed. Big empty bands between scenes (the stage waits with nothing on screen).

## Direction

- Use the `impeccable` skill (and/or `frontend-design`) to plan the motion before coding: one shared sticky stage, each scene owning a side; the visual travels or cross-fades between sides with **sequenced** (not simultaneous) exit → enter so two visuals are never drawn over each other; text enters from its own side. Respect `DESIGN.md` tokens and the existing illustration style — this is polish, not a new art direction.
- Keep spec 011 AC-8 to AC-14 (scenes, facts and amounts, server-rendered ordered list, reduced motion shows all scenes statically with no animation, keyboard/screen reader/no-JS access, 360–1920 px layout), the "Three-month illustration" label and "Open a separate six-month sample" link in the last scene, and the rule sentence in scene 4. Library: `motion` (already a dependency) or CSS scroll-driven animations; no new dependencies.
- Mobile (< 880 px): no sticky stage; each scene stacks text then visual, with a gentle reveal; nothing overlaps.
- Copy: run the `antislop` skill over every story string in `en` and `es-CO`; shorten where it helps the rhythm; natural Colombian Spanish; vocabulary rules in `tests/unit/catalogs.test.ts` and `docs/legal/risks.md` §2; no claims beyond what is built. After any catalog change run `node scripts/letter-evals --record-mock`.

## Definition of done (write the tests first)

1. Amend `docs/specs/011-public-landing.md` (rev. 8, 2026-12-22): add an AC for "no overlap at any scroll position" and one for "alternating sides with sequenced transitions"; keep the others.
2. A Playwright test that scrolls the story in small steps (e.g. every 40 px) at 1280×900, 1568×773 and 390×844, and at each step asserts that no visible text box (`.story-text` headings/paragraphs) intersects any visible visual's bounding box with opacity > 0.05, and that no two visuals with opacity > 0.05 overlap; and that each visual stays inside the viewport horizontally. It must fail on today's `main` and pass on your branch. Also a test that scene sides alternate on wide screens.
3. A frame sequence for Pablo: screenshots every ~120 px of scroll at 1568×773 (es-CO and en) and at 390×844 (es-CO) under `test-results/story-motion/`, plus a short screen recording if feasible (Playwright video) of a full scroll at 1568×773. Look at every frame yourself and fix anything that touches, clips or looks empty before delivering.
4. `npm run check` passes; `npx playwright test tests/e2e/landing.spec.ts tests/e2e/story-scroll.spec.ts tests/e2e/pages.spec.ts` passes.

## Files you may edit

`docs/specs/011-public-landing.md`, `src/components/story-scroll.tsx`, `src/components/story/**`, `src/app/layout.css` (story section only), `src/i18n/*.json` (only `landing.story.*` keys), `tests/unit/story-scroll.test.ts`, `tests/e2e/story-scroll.spec.ts` (and a new `tests/e2e/story-overlap.spec.ts`), `tests/evals/letter/results/prompt.v3.amazon.nova-lite-v1-0.json` (only via `--record-mock`).

## Files to leave alone

Hero (`src/components/landing.tsx` except passing props if strictly needed — say so), `/demo`, `/v`, `next.config.ts`, database, production. Stop any server you start.

## Delivery

"Delivery" block from AGENTS.md, with the list of frame files. Commit atomically with conventional messages on your branch. Leave the dev server command you used in the delivery so the orchestrator can open it in Chrome.

## Note for this run

Another agent is solving the same brief on branch `story-motion`; the orchestrator will compare both in a browser and keep the better one. Work only in your worktree. Put your frames under `test-results/story-motion-kiro/`. Read `.claude/skills` or `~/.claude/skills/` design guidance if you can (e.g. `impeccable`, `frontend-design`, `antislop` SKILL.md files) since you may not have them as native skills; otherwise apply their principles from this brief. Commit on your branch.
