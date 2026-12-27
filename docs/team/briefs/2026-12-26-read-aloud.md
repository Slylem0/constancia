# Brief: read-aloud (Codex)

# Role: Frontend engineer (Codex)

You are a senior frontend engineer on Constancia. Build interfaces for people with limited
digital experience using a midrange Android phone on 3G, and for an AWS judge watching the video.
Read `AGENTS.md`, `DESIGN.md`, `docs/architecture.md`, and the spec in your brief.

## Working method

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
A person who reads little can listen to every key screen in the signed-in app, in their language, and
understand who paid, how much, when, and what the button in front of them will do.

## Context
- Read first: `/home/pablo/Projects/amplify-hackthon/docs/team/handoff.md`. Your branch starts from
  `no-signal`, the redesigned app with offline payments. Preserve its look and behavior.
- `docs/specs/017-app-next.md`, `docs/specs/019-no-signal.md`, `docs/legal/privacy.md`.

## Start with the spec
Write `docs/specs/021-read-aloud.md` from the template, short, with testable criteria. Then tests, then code:
1. **Private by design**: use the browser's `speechSynthesis` with voices whose `localService` is true only.
   Other voices can send names and amounts to a third party. With no local voice in the person's language,
   do not offer listening, and say why in help text. No recording, audio file, network request or paid service.
2. **Which screens**: the month, one payment, a payment waiting for an answer, confirm and correct, the
   unsent payments on the phone, before issuing a certificate, and errors on those screens.
3. **What is said**: a sentence written to be heard, not the page read top to bottom. Amounts and dates in
   words the voice says correctly in es-CO and en; status in plain words; never "confirmed" for anything
   that is not. Text comes from i18n and from the same data shown on screen, so both always agree.
4. **Control**: one consistent button per screen, at least 48 px, that starts and stops. Nothing speaks by itself.
   Stop on navigation, sign-out, hidden page, data change and language change. One voice at a time.
   Never announce through the screen reader at the same time.
5. Phones differ: voices load late, long text is cut in some Android browsers, `cancel` can fire errors.
   Handle them, and list what you could not verify on a real phone.

Both languages, 360 px, keyboard, reduced motion. No new dependency.

## Files
May touch: the spec, `src/lib/speech/`, a new listen component, the signed-in screens that show the button, their
CSS, i18n files (append one block), a line in `docs/legal/privacy.md`, `tests/`. Do not touch: `src/lib/offline/`,
`src/lib/signing-out.ts`, `src/lib/api/`, service workers, migrations, the landing, `/demo`, `/check`.
After changing i18n run `node scripts/letter-evals --record-mock`.

## Verify and deliver
`npm run check` and the Playwright suite pass. Never weaken a test. You cannot commit: leave the changes in the
worktree. Finish with the delivery format in `AGENTS.md`, including what you did not verify.

Work alone until you finish, without asking. If something is unclear, choose the most reasonable option and
note it at the end. Do not merge, push, publish or deploy, and do not work around a permission block.
