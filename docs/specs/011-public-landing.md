---
id: 011
title: Public landing with a sample certificate
status: approved   # draft | approved | implemented | rejected
author: orchestrator (from the 2026-12-09 mock judging)
date: 2026-12-25
---

# Public landing with a sample certificate

English screen amounts follow [025](025-sample-currency.md). Spanish examples and the public database certificate retain COP.

> Rev. 2 (2026-12-20): Added AC-7 for the sample illustrations.

> Rev. 3 (2026-12-20): below the hero, the three-step "How it works" list becomes a scroll story
> (AC-8 to AC-13). The three steps of AC-1 are now the hero drawing and story scenes 3, 4 and 6.
> Numbered after Rev. 2 (AC-7, sample illustrations); where AC-7 names the three "How it works"
> illustrations, the story's own visuals take their place and keep its amounts (AC-9).
>
> Rev. 4 (2026-12-20, amended per Pablo): sign-in moves to its own page, `/sign-in` (spec 001
> AC-25 to AC-28). The landing keeps only the link to it; the form and its section at the bottom
> of the landing are gone. AC-1 and AC-3 changed, AC-15 new.
>
> Rev. 5 (2026-12-21, spec 012): the primary action is "Try the demo" (`/demo`, the judge tour). "See a
> sample certificate" is the second action, and sign-in stays visible as a link. AC-1 and AC-14 changed.
> The hero and the last story scene offer the same three actions in the same order.
>
> Rev. 6 (2026-12-22) distinguishes the two periods in the final scene (AC-14).
>
> Rev. 7 (2026-12-22, from the 2026-12-21 mock judging): the hero states the correction rule (spec 003
> AC-5, AC-6, AC-11), and the payer's scene repeats it once. The value proposition is the page's only
> `h1`. The hero uses the story's made-up names, with a visible tag. The share image shows the same
> amount as the page, and the page ends with a footer that links to the source code. The wide story is
> shorter. AC-16 to AC-20 new; AC-7 amended.
>
> Rev. 8 (2026-12-22, from Pablo's live review): on a wide screen, text sometimes slid under a drawing
> and an outgoing drawing faded over the incoming one. The story now alternates sides scene by scene,
> and changes are sequenced. AC-21 and AC-22 new; AC-10 amended (the side rule); the others unchanged.

> Rev. 9 (2026-12-23) names both date ranges in the final scene (AC-23).
>
> Rev. 10 (2026-12-25, Pablo asked for more premium motion and storytelling): the drawings were small,
> pale and surrounded by empty space, and the story never showed the correction rule, the product's most
> original idea. The story gains one focal scene that acts the rule out. AC-24 to AC-27 new. They
> supersede earlier criteria where they differ: eight scenes instead of seven (AC-8, AC-11), the disputed
> slip leaves the "months add up" scene, and the focal scene is exempt from AC-20 (length) and AC-22 (sides).
>
> Rev. 11 (2026-12-25, Pablo likes how the story is told and asked for better drawings, above all the
> phone, that also work well on a phone): the phone was a flat slab with placeholder blocks, sheets
> faded in see-through, and two drawings hid parts of each other. Scenes, order and copy do not change.
> AC-28 to AC-30 new; they allow soft material shading on the phone and the paper (DESIGN.md, Motion).

## Problem
Today `/` is only a sign-in form ("Email address / Send code / Continue with Google"). A judge,
landlord or visitor who does not create an account sees nothing of the product: not what it
does, not a certificate, not the verifier. The 2026-12-09 mock judging names this as one of the
three biggest point losses (communication and impact), and it is also a live-app risk: if the
backend is paused or sign-in fails, the public URL shows an error and no product.

## User and context
- A **judge** opening the public URL for 2 minutes during Gates 1–3.
- A **landlord or lender** who received a certificate link and wants to know what Constancia is.
- A **worker** (Emily Carter) arriving from a shared link, who needs to know it is for her before
  signing up.

## Scope
- In scope: a public, static landing at `/` for signed-out visitors; a "See a sample
  certificate" button that opens the seeded **demo** certificate in the verifier (`/v`); sign-in
  as a secondary action on the same page; signed-in users still land on their home screen.
- Out of scope: marketing pages, pricing, blog, analytics/tracking, any new data collection.

## Acceptance criteria
- **AC-1** — Given a signed-out visitor, when `/` loads, then it shows the product in one
  sentence, a three-step explainer (record a payment → the payer confirms → share a verifiable
  certificate), the "See a sample certificate" button, and "Sign in / Create account" as a
  secondary action, in the UI language (en default, es-CO), with every string in the i18n files.
  The three steps are told by the hero drawing and by scenes 3, 4 and 6 of the story (AC-8).
  (Changed in rev. 4: "Sign in / Create account" is a link to `/sign-in`. The landing holds no
  sign-in form.
  (Changed in rev. 5: the first action is "Try the demo", a link to `/demo` that needs no account. "See a
  sample certificate" is second, and sign-in stays visible as a link. A note says the tour is a made-up
  simulation and that the sample certificate is live, with six months of demo data.)
- **AC-2** — Given the button, when it is tapped, then it opens the demo certificate URL configured
  at build time (`NEXT_PUBLIC_DEMO_CERTIFICATE_URL`); if the variable is empty, the button is not
  shown (no broken link). The demo certificate shows the spec 010 "Demo data" banner first.
- **AC-3** — Given the backend is paused or unreachable, when `/` loads, then the landing still
  renders completely (it is static and makes no backend call before the visitor acts). Only the
  sign-in page, `/sign-in`, reports the backend problem (changed in rev. 3).
- **AC-4** — Given a signed-in user, when `/` loads, then they see their home screen as today
  (no regression in specs 001–010 e2e tests).
- **AC-5** — Given mobile (360 px) and desktop, when the landing renders, then it follows
  `DESIGN.md`, has no horizontal scroll, meets WCAG AA contrast, and its Lighthouse accessibility
  score is ≥ 95.
- **AC-6** — Given the landing, when it is read, then it makes no claim beyond what is built
  (vocabulary rules of `docs/legal/risks.md` §2: never "verified income").

- **AC-7** — The hero and all three “How it works” illustrations show October’s single
  confirmed payment of USD 100 in English or COP 100,000 in Spanish. The hero certificate shows
  16 illustrative hexadecimal characters in four hyphen-separated groups.
  (Amended in rev. 7: the share image `public/og.png` and its alt text, `meta.imageAlt`, also show
  USD 100 in the English image.)
- **AC-8** (story: scenes) — Given a signed-out visitor, when they scroll below the hero, then an
  ordered list named by the story heading holds eight scenes in this order: who (Emily looks
  after Margaret and is paid in cash), the problem (the landlord asks for a payslip, and the
  DANE figure; the cash leaves the week and the empty payslip field gets a dashed "missing"
  outline and a quiet "Nothing to attach" note, with no alarm color), she records, the payer confirms, months add up (a disputed payment is set
  aside, not counted), she shares one link or printout that a landlord checks by QR code, and
  the honest limit (not a government or bank document). Each scene has a heading and one short sentence of
  at most 14 words, plus one visual that builds on the previous one.
- **AC-9** (story: copy and facts) — Every scene string exists in `en` and in `es-CO` (natural
  Colombian Spanish, not literal), with no string in code. The story says it is a made-up
  example. Amounts and dates match the sample certificate (October: one confirmed payment of
  USD 100, formatted by `Intl` for the locale). The only statistic is the README's 54.5% of
  employed people in informal work (July to September 2026), with a link to DANE.
- **AC-10** (story: motion) — On a wide screen (880 px and up) one sticky stage holds the story and
  the same objects travel between scenes, driven by scroll position through a spring: the slip is
  written by Emily (scene 3), moves across to Margaret's phone and is stamped, with its carbon
  copy sliding out (scene 4), flies down into a stack with the other months (scene 5), and the
  stack folds into the certificate (scene 6). The text and the drawing alternate sides (AC-22) and the
  active text shares one horizontal axis with the stage. Scrolling back up reverses every
  movement exactly. Scrolling is never intercepted, snapped or slowed. Only `transform` and
  `opacity` change, on layers promoted with `will-change`. On a phone each scene holds its own
  drawing, which builds as it enters the viewport.
- **AC-11** (story: reduced motion) — Given `prefers-reduced-motion: reduce`, then all seven
  scenes and their finished visuals are visible at once, in order, with no sticky stage and no
  transitions.
- **AC-12** (story: layout) — Given 360 to 1920 px, when the story reveals its visuals, then the
  page does not shift (cumulative layout shift 0), has no horizontal scroll and passes axe.
- **AC-13** (story: access) — Given a screen reader, a keyboard or no JavaScript, then the scenes
  are in the server HTML as an ordered list with headings, in reading order; the drawings are
  hidden from assistive technology and the month totals have a text equivalent.
- **AC-14** (story: call to action) — Given the last scene, then it says "It is not a government
  or bank document. It is evidence two people agreed on." and offers "Try the demo", "Open the June–November sample" (only when
  the demo URL is configured, as AC-2) and the sign-in link to `/sign-in`, in that order. (Changed in
  rev. 5: "Try the demo" added first.)
  Label the final card "Illustration · October–December" even without a sample URL. In both English and
  es-CO, assert that the card names three months and the separate sample link names six months.
  Only alongside the sample link, explain that the card illustrates three months and the sample
  certificate is a separate six-month example.

- **AC-15** (new, rev. 4) — Given an old link to `/#sign-in`, when the landing loads, then the
  browser is sent to `/sign-in`.

- **AC-16** (new, rev. 7: the rule) — Given a signed-out visitor, when the hero renders, then before
  the first action it states the correction rule in plain words: if anyone changes the amount, both
  must confirm again, and until then the payment doesn't count. Scene 4 (the payer confirms) states the
  same rule once, as a note under its sentence. Both strings are in `en` and `es-CO`. The rule claims
  only what spec 003 builds: a correction creates a new version, earlier confirmations do not count for
  it, and an unconfirmed payment is not counted in a certificate.
- **AC-17** (new, rev. 7: headings) — Given the landing, then the value proposition (`landing.title`)
  is the page's only `h1`; the wordmark in the header is a link to `/` and not a heading.
- **AC-18** (new, rev. 7: names) — Given the hero, then its confirmed state names the story's people,
  "Emily Carter and Margaret Collins" (es-CO: "Mariana Torres y Laura Restrepo"), and the hero shows a visible "Made-up example"
  tag. Use full names for both signatures.
- **AC-19** (new, rev. 7: footer) — Given the landing, then it ends with a footer holding the privacy
  notice link and a "Source code" link to `https://github.com/Slylem0/constancia` that names the MIT
  license, in the UI language.
- **AC-20** (new, rev. 7: length) — Given a wide screen with motion (880 px and up), then each story
  scene is at most half the viewport tall (padding above and below the scenes keeps the stage pinned on
  the active text's axis), so the story is shorter than in rev. 6, and AC-10 to AC-12 still hold.
- **AC-21** (new, rev. 8: no overlap) — Given any width from 360 px to 1920 px and any scroll position
  through the story, then no story text (heading, sentence, fact or action) intersects a drawing whose
  opacity is above 0.05, no two different drawings above that opacity intersect, and every drawing
  stays inside the window horizontally. On a phone each scene's drawing sits below its own text. Checked
  every 40 px of scroll at 1280x900, 1568x773 (en and es-CO), 1366x657, 960x600 and 390x844.
- **AC-22** (new, rev. 8: alternating sides) — Given a wide screen with motion, then odd scenes put the
  text on the left and the drawing on the right, and even scenes the reverse. Each drawing is fastened
  to the page beside its text: it parks while its text is centered and otherwise scrolls with the page,
  so it keeps its distance from the texts above and below, and it shrinks to fit when the window leaves
  less room. Changes are sequenced: an outgoing drawing has faded before the incoming one appears. The
  object that carries the story (the slip, then the stack, then the certificate) crosses through the
  empty middle column between the two text columns.

- **AC-23** — In English and es-CO the final illustration names October through December,
  even without a sample URL. When configured, the sample link names June through November.

- **AC-24** (new, rev. 10: the correction, focal scene) — Given the story, then between "the payer
  confirms" and "months add up" one scene acts out the rule with December's payment: it is confirmed at
  USD 100 with its carbon copy; Margaret corrects it to USD 90; the old amount is struck but stays
  legible, the copy withdraws, the edge turns dashed and December counts USD 0; Emily confirms the new
  amount; the copy returns and December counts USD 90, once. The rule sentence moves here from scene 4
  (the hero keeps its own). Scroll drives it both ways, and it is the longest scene.
- **AC-25** (new, rev. 10: facts) — October and November stay at USD 100 and December is USD 90
  after the correction, so the stack, the certificate and the text equivalent total USD 290.
- **AC-26** (new, rev. 10: scale) — Given 1280x800 and up with motion, when a scene is centered, then its
  drawing is at least 40% of the window's width or 60% of its height, and at no scroll position inside the
  pinned story is the window without both a drawing and a text. AC-21 (no overlap) still holds.
- **AC-27** (new, rev. 10: hero and demo) — The hero drawing plays as one continuous action, with the
  sheet, copy and certificate moving as objects instead of cross-fading, and keeps its controls, pause
  behavior and reduced-motion state. In `/demo`, a confirmation slides the carbon copy out, a correction
  withdraws it, and the month total changes visibly; no motion delays an action or hides an instruction.
- **AC-28** (new, rev. 11: the phone) — Given the hero and scenes 4 and 7, then all draw the same device (rail,
  bezel, camera, status bar), never cut by an empty edge: whatever is not visible lies behind paper. In
  scene 4 it shows the app's own confirmation (`reviewPayment`, the amount, `confirmPayment`); a touch
  presses the button, the button answers with `confirmedMessage`, and only then the slip is signed and
  its copy slides out. Every word on the screen comes from the i18n files.
- **AC-29** (new, rev. 11: the scan) — Given scene 7, then the phone's camera sees the certificate, the
  brackets settle on its QR code, and a result slides up with `landing.step3.state` and the total. On a
  phone layout the press and the scan wait until they are in view, and the device covers none of the certificate's months or amounts, from 360 px up.
- **AC-30** (new, rev. 11: solid paper) — Given the wide story, when December's slip enters the focal
  scene, then it is opaque by the time more than a quarter of it is in the window: no text shows through
  a sheet. Paper and phone share one light, from the top left.

## Design and technical notes
- `src/app/page.tsx` becomes a static landing for signed-out visitors; the signed-in check
  happens client-side after render so AC-3 holds. Reuse the verifier's visual language.
- The demo certificate comes from the spec 010 seed (`scripts/seed-demo.mjs`), run once against
  production by the orchestrator after Pablo's ok (it creates three `+constancia-demo` accounts and
  synthetic payments; it touches no real row).
- Cost: none (static page, CDN).

- Story (AC-8 to AC-14, AC-20 to AC-26): `src/components/story-scroll.tsx` and `src/components/story/`.
  One sheet of paper is followed from the first slip to the certificate.
  - `sheet.tsx` draws the paper (slip, December's slip, counter, certificate) for both layouts, in
    its own unit `--u`, so one drawing serves every size. `sample.ts` holds the amounts.
  - Wide screens mount `StoryStage` (`story-stage.tsx`): a fixed 1200 x 720 world fitted to the
    window, every object a layer placed by its center, with `x`, `y`, `scale`, `rotate` and `opacity`
    read from scroll. Positions come from `choreography.ts` (frames fastened to the page, stops
    between them, each frame fitted between its neighbouring texts). Frames follow the raw scroll
    position so they stay exactly on the page; everything else follows a spring.
  - The focal scene (AC-24) is 260svh tall and its inside is `position: sticky`, so the page scrolls
    normally while it stays. Its progress, the "beat" (0 to 1), drives the tracks in `paper.ts`. It
    sits on a full-width `--ink` field with a margin above and below, which keeps the neighbouring
    drawings on paper.
  - Phones and the static layout (reduced motion, short window) use `StoryVisual`
    (`story-visual.tsx`), one drawing per scene. Phones at least 700 px tall get their own held
    composition of the focal scene (`focal-visual.tsx`): text, slip and a large counter stacked.
    Without motion it stands finished: old amount struck, new one confirmed and counted.
  - No new dependency. Only `transform`, `opacity` and, for handwriting, `clip-path` change.
- Story vocabulary: AC-6 and `docs/legal/risks.md` §2 ban "proof of income" and "official", so the
  landlord asks for a "payslip" (the word the hero line already uses) and the limit is "not a
  government or bank document". The brief's literal wording was not used for that reason.

- Share image (AC-7, rev. 7): `design/og/og.html` is the source, rendered to `public/og.png` at
  1200 x 630 by `node design/og/render.mjs` (Playwright, already a dev dependency). Edit the HTML,
  then run the script; never edit the PNG by hand.

## Demo
Video opening shot: the landing, then "See a sample certificate" → the verifier. README "Try it"
links the same demo certificate.
