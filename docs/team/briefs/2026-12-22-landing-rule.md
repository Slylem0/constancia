# Brief: landing-rule — product design + frontend (Claude)

## Goal

In the first screen of `/`, a judge understands Constancia's most original rule — **if anyone changes the amount, both must confirm again; until then it doesn't count** — and the landing reads as one coherent, finished product.

## Context (read-only audit 2026-12-22 and mock judging `docs/team/judging/2026-12-21.md`)

- The headline "Your payments, confirmed by the people who paid you" and the CTAs are clear, but the original rule (changing the amount voids earlier assent) appears nowhere on the landing. The judging report says: "The strongest claim is that changing the amount invalidates prior assent. Leading with AI letter writing buries it."
- The page `<h1>` is the wordmark "constancia"; the value proposition is an `<h2>`. Make the value proposition the `h1` and the wordmark a non-heading link.
- The hero chip says "Confirmed by Demo Worker and Demo household Luz" (`en.json` ~407) while the story uses Marisol and Doña Luz. Use Marisol / Doña Luz, keeping a visible "made-up example" tag.
- `public/og.png` shows COP 105,000; the landing shows COP 100,000. Regenerate it at COP 100,000 (find its generator under `design/` or `scripts/`; if none exists, recreate it faithfully as 1200×630 from the existing design and say how).
- At 1280 px the hero has a big empty band and the story has long blank scroll gaps (scrollHeight ≈ 5152). Tighten them without breaking the scroll story's motion (spec 011 AC-10–AC-12) or reduced-motion behaviour.
- Footer: add a "Source code" link to https://github.com/Slylem0/constancia next to Privacy (MIT license).
- Earlier today `landing-labels` merged: the final scene is labelled "Three-month illustration" and its link "Open a separate six-month sample" — keep that.
- Spec `docs/specs/011-public-landing.md` (rev. 6). `DESIGN.md`. Code: `src/components/landing.tsx`, `src/components/story-scroll.tsx`, `src/components/story/*` (if present), `src/components/hero-illustration.tsx`, `src/app/layout.css`. Tests: `tests/unit/landing.test.ts`, `tests/unit/story-scroll.test.ts`, `tests/e2e/landing.spec.ts`, `tests/e2e/story-scroll.spec.ts`.
- Vocabulary rules: no "employer", "salary", "official", "tamper-proof", "guarantee" etc. (see `tests/unit/catalogs.test.ts`, `docs/legal/risks.md` §2). Make no claim beyond what is built (AC-6).

## What to build

1. Amend spec 011 (rev. 7, 2026-12-22) with new/changed ACs for: the rule stated in the hero (and once in the story scene where the payer confirms), value prop as `h1`, consistent names, og image amount, footer source link.
2. Implement. You may use the `impeccable` or `frontend-design` skill, but stay inside the existing visual system; this is polish, not a redesign.
3. Copy in `src/i18n/en.json` and `src/i18n/es-CO.json` — only `landing.*` and `meta.*` keys. Then run `node scripts/letter-evals --record-mock` and include that results file.

## Files you may edit

`docs/specs/011-public-landing.md`, `src/components/landing.tsx`, `src/components/story-scroll.tsx`, `src/components/story/**`, `src/components/hero-illustration.tsx`, `src/app/layout.css`, `public/og.png` and its generator, `src/i18n/*.json` (only `landing.*`, `meta.*`), the landing/story tests listed above, `tests/evals/letter/results/prompt.v3.amazon.nova-lite-v1-0.json` (only via `--record-mock`).

## Files to leave alone

`src/app/v/**`, `src/lib/verifier/**`, `src/components/demo/**`, `next.config.ts`, `src/app/layout.tsx`, database code, production.

## Verification

`npm run check` passes (paste). `npx playwright test tests/e2e/landing.spec.ts tests/e2e/story-scroll.spec.ts` passes. Before/after screenshots at 390×844 and 1280×900, en and es-CO, of the hero and full page under `test-results/landing-rule/`; look at them yourself and fix anything cramped or misaligned. Stop any server you start.

## Delivery

"Delivery" block from AGENTS.md. Commit atomically with conventional messages on your branch.
