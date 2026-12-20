# Brief: story-scroll — product designer + frontend (Kiro)

Read first: `AGENTS.md`, `DESIGN.md`, `docs/specs/011-public-landing.md`, `src/components/landing.tsx`, `src/components/hero-illustration.tsx`, the landing CSS, `README.md` section "Problem", and the impeccable guides
`/home/pablo/.claude/plugins/cache/impeccable/impeccable/4.8.0/skills/impeccable/reference/craft-floor.md` and `.../reference/animate.md`.

## Goal (Pablo, 2026-12-20, top priority)

Turn the landing below the hero into a **scroll-driven story** (scrollytelling): as the visitor scrolls, one short story unfolds scene by scene and the pieces appear and assemble, so anyone understands the problem and the solution in ~30 seconds without reading a paragraph. Pablo's words: "that you understand the problem it solves without being a genius, good UI/UX, without so much AI that it shows."

## The story (synthetic persona, clearly fiction; reuse the demo names so it matches the sample certificate: worker "Marisol", client household "Doña Luz")

Each scene = one short sentence (max ~14 words) + one visual that builds from the previous one. Use a sticky visual stage on desktop (text steps scroll past on the left, stage on the right changes); on phones, stack scene by scene with each visual revealing as it enters the viewport.

1. **Who.** Marisol looks after Doña Luz three days a week. She is paid in cash. (Visual: a calendar week with three marked days, cash notes.)
2. **The problem.** She wants to rent a room. The landlord asks: "Proof of income?" (Visual: a landlord's form with an empty "proof of income" field; the cash disappears; nothing to show.) One fact, cited: 54.5% of workers in Colombia are informal (DANE; reuse exactly the figure and source already in README).
3. **Step 1, she records.** After each payment Marisol writes it down: COP 100,000, 14 Oct. (Visual: the receipt slip from the hero draws in.)
4. **Step 2, the payer confirms.** Doña Luz confirms from her own phone, no app to install. (Visual: phone, the slip gets the "confirmed by both" stamp.)
5. **Months add up.** Confirmed payments stack into a history. (Visual: slips stack, a small month bar fills Oct → Dec; a disputed one is set aside, not counted, to show honesty.)
6. **Step 3, the proof.** She shares one link or printout; the landlord scans the QR and sees it is genuine. (Visual: certificate assembles from the stack, QR, "content matches" check.)
7. **Honest limit + call to action.** "It is not an official document. It is evidence two people agreed on." Buttons: "See a sample certificate" (existing) and sign in.

Amounts and dates must match the demo certificate (October: one confirmed payment of COP 100,000). All copy in `src/i18n/en.json` and `src/i18n/es-CO.json` (English default, es-CO natural Colombian Spanish, not literal). Write copy like a person: plain, concrete, no "seamless", "empower", "revolutionize", no em-dash chains, no emoji.

## Motion rules

- Use the `motion` package already installed (`useScroll`, `useTransform`, `whileInView`) or CSS scroll-driven animations; no new dependencies.
- Scroll drives the reveal; never hijack or snap scroll; normal scroll speed.
- Animate only transform and opacity; 60 fps on a mid phone; no layout shift (CLS ~0).
- `prefers-reduced-motion`: everything visible, static, in order.
- Content is in the DOM and readable without JS animation (screen readers get the scenes as an ordered list / headings).
- Visual language: DESIGN.md tokens and fonts only, flat inline SVG in the receipt / carbon-copy identity of the hero. No gradients, glow, glassmorphism, 3D blobs, stock icons sets, purple AI look, or dashboard cards.
- 360 to 1920 px.

## Coordination

Another agent (`public-polish`) is editing `src/components/landing.tsx`, the hero amounts and `tests/e2e/landing.spec.ts` right now. To avoid collisions: build the story as a new component `src/components/story-scroll.tsx` (+ small SVG subcomponents in `src/components/story/`), and in `landing.tsx` only replace the existing "How it works" section with `<StoryScroll />`. Do not touch the hero or `hero-illustration.tsx` beyond what's needed.

## Spec and tests (non-negotiable)

1. First amend `docs/specs/011-public-landing.md`: add ACs for the scroll story (seven scenes in order, copy in both locales, reduced-motion static fallback, CTA at the end, no CLS, keyboard/screen-reader order). Bump the revision line.
2. TDD: add `tests/e2e/story-scroll.spec.ts` (scenes present in order in en and es-CO; reduced-motion shows all scenes; CTA links to the sample certificate) and unit tests if useful.
3. Playwright screenshots at 390 and 1280 px of scenes 1, 2, 4 and 6 into `docs/team/judging/2026-12-20-shots/story-*.png` (< 400 KB each). Also record one short scroll video if Playwright allows (`docs/team/judging/2026-12-20-shots/story.webm`, < 5 MB).
4. `npm run check` and the e2e specs pass. If i18n changes need it, run `node scripts/letter-evals --record-mock`.

## Files you may edit

`docs/specs/011-public-landing.md`, `src/components/landing.tsx` (only the section swap), new `src/components/story-scroll.tsx`, new `src/components/story/*`, landing CSS in `src/app/`, `src/i18n/*.json`, new `tests/e2e/story-scroll.spec.ts`, screenshots above. Not `package.json`, not sign-in files, not README/content.

## Delivery

"Delivery" block from AGENTS.md with `npm run check` and e2e output. Commit your work on your branch with conventional messages if you can; otherwise leave it uncommitted.
