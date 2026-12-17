# Brief: code-boxes — frontend engineer (Codex)

Context: branch `password-login` was dropped (Gen 3 cannot enforce the second factor on first password sign-in).
Salvage its split-field idea for the **existing email-code sign-in** (no passwords).

Read: `AGENTS.md`, `DESIGN.md`, the current sign-in in `src/components/core-app.tsx` (and what it imports), and
for reference only the old work: `git show password-login:src/components/split-field.tsx`.

## Do (TDD)
After the person submits their email and the code is sent, the email field visually splits into 6 code boxes
(the dots/light-sweep "split" moment, then one box per digit, auto-advance, paste of 6 digits, `one-time-code`
autocomplete, `inputMode=numeric`), shake + red on a wrong code, boxes close into one field with the confirmed-stamp
green and a check on success, "Back" / Escape returns to the email. `prefers-reduced-motion` = no motion.
Screen-reader status messages. Use the `motion` package and plain CSS with DESIGN.md tokens (no Tailwind,
no glass, no gradients, no glow). Keep magic link and Google. Copy in both locales (then
`node scripts/letter-evals --record-mock`). Keep `tests/e2e-real/journey.spec.ts` selectors working.

## Files
`src/components/split-field.tsx` (new), sign-in component(s), `src/app/*.css`, `src/i18n/*`, `package.json`/lock
(`motion` only), `tests/**`. No auth config, no migrations.

## Verify
`npm run check` and `npx playwright test` green (`env -u LD_LIBRARY_PATH` if libffi). Screenshots of each phase at
390x844 and 1440x900 in `test-results/code-boxes/`. Do not commit; AGENTS.md delivery block.
