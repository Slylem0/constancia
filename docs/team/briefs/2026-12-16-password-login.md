# Brief: password-login — backend + frontend engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/` (backend and frontend preambles), `DESIGN.md`,
`docs/specs/_template.md`, the current sign-in code (`src/components/core-app.tsx` and what it imports),
`amplify.jsonc`, and `/home/pablo/.claude/skills/aws-amplify/references/backend-auth-config.md`, `/home/pablo/.claude/skills/aws-amplify/references/backend-auth-signin.md`, `/home/pablo/.claude/skills/aws-amplify/references/backend-auth-signup-email.md`,
`/home/pablo/.claude/skills/aws-amplify/references/backend-auth-email-templates.md`, `/home/pablo/.claude/skills/aws-amplify/references/backend-sdk-auth.md`.

## Goal (Pablo, 2026-12-16)
Sign-in with **email + password, then a 6-digit code sent by email** (two steps), shown with the "split field"
interaction below. Keep Google and magic link as alternatives. **No liquid glass**, no gradients, no glow.

## Step 1 — spec (commit it first)
Write `docs/specs/012-password-login.md` with the template: sign-up with password (strength rule, notice version
`2026-12-07` still accepted), sign-in = password then email OTP second step, wrong password / wrong code / expired
code / resend / forgot password (reset by email), rate limits, accessibility, both locales. Acceptance criteria
testable. Only use what Amplify Gen 3 auth supports per the references (emailAndPassword, emailOtp plugin, two-factor
if listed); if a true second factor is not supported, say so in the spec and use the supported flow that is closest.

## Step 2 — implement with TDD
- `amplify.jsonc`: enable emailAndPassword in the root auth block (local) and in production; keep the rest.
- New `src/components/split-field.tsx`: a port of the "SplitField" interaction Pablo shared — one input that,
  after the password is accepted, splits into 6 code boxes (dots line up, a light sweeps the seams, boxes close
  into one green field with a check on success; shake on error; Escape = back to password; `prefers-reduced-motion`
  respected; one-time-code autocomplete; screen-reader status). Implement it with the `motion` package (add it)
  and **plain CSS with DESIGN.md tokens** (this project has no Tailwind/shadcn; do not add them). Square-ish
  radius per DESIGN.md, ink/paper colors, success = the confirmed-stamp green. No glass, no gradients, no glow.
- Wire it into the sign-in screen; all copy in `src/i18n/en.json` + `es-CO.json` (plain, short; then
  `node scripts/letter-evals --record-mock`).
- Unit tests for the state machine, Playwright tests for the flow with the existing mocks; keep
  `tests/e2e-real/journey.spec.ts` passing (it may use the email-code path; keep that path working).

## Files you may touch
`docs/specs/012-password-login.md`, `amplify.jsonc`, `package.json`/lock (only `motion`),
`src/components/split-field.tsx` (new), sign-in components, `src/lib/api/*auth*` if needed, `src/app/*.css`,
`src/i18n/*`, `tests/**`. Not: migrations, landing.tsx (another agent edits it), deploys, AWS changes.

## Verify and deliver
`npm run check` and `npx playwright test` green (`env -u LD_LIBRARY_PATH` if libffi errors). Screenshots of each
phase at 390x844 and 1440x900 in `test-results/password-login/`. Do not commit (orchestrator commits). Delivery
block from AGENTS.md.
