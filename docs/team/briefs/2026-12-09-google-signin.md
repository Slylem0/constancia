# Brief: google-signin — frontend + backend engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/frontend-engineer.md`, spec 001, `amplify.jsonc`, `src/lib/api/`, the Amplify skill notes on social providers (`~/.claude/skills/aws-amplify/references/backend-auth-config.md`, `backend-auth-signin.md`).

## Decision by Pablo (2026-12-09)
Add **"Continue with Google"** as a sign-in option next to the 6-digit email code (which stays, as the fallback that always works).

## Do
1. **Spec first:** amend `docs/specs/001-accounts-and-link.md` (Rev., dated, "amended per Pablo 2026-12-09") with ACs for Google sign-in: button on every sign-in screen (worker, invitation `/join`, `/confirm`); same account if the Google email matches an existing email-code account; consent/notice steps unchanged after a Google sign-in; and **WhatsApp in-app browser**: Google blocks OAuth in embedded webviews (`disallowed_useragent`), so detect in-app browsers and either hide the Google button or show "Open in Chrome/Safari to use Google" while keeping the email code.
2. `amplify.jsonc`: `backend.auth.socialProviders.google` with `clientId` from env-safe config and `clientSecret: "${env:GOOGLE_CLIENT_SECRET}"`. The clientId will be provided by Pablo; use the placeholder `GOOGLE_CLIENT_ID_PLACEHOLDER` until then and make the button hidden when Google is not configured.
3. UI: Google button per Google branding guidelines (official "G" logo, "Continue with Google" / es-CO "Continuar con Google"), bilingual, accessible; sign-in via `auth.signIn.social({ provider: 'google', callbackURL })`.
4. TDD: unit + Playwright tests with mocked auth for every new AC (button shown/hidden, in-app browser notice, callback lands on the right page).

## Files you may touch
`docs/specs/001-*`, `amplify.jsonc`, `src/app/` (not `src/app/v/`), `src/components/`, `src/lib/api/`, `src/i18n/*.json`, `public/` (Google logo asset), `tests/unit/`, `tests/e2e/`. No secrets in the repo; never write the client secret anywhere.

## Verify
`npm run check` and `npm run test:e2e` green. Do not deploy and do not commit. Delivery block with AC → test table.
