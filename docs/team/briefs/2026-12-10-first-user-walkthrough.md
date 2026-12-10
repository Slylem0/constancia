# Brief: first-user-walkthrough — UX researcher + frontend engineer (Kiro)

Read first: `AGENTS.md`, `DESIGN.md`, `.claude/agents/ux-designer.md`, `docs/team/roles/frontend-engineer.md`,
`docs/product/prd.md` (users), `docs/product/research/pilot/usability-test.es.md`, specs 001–003 and 005–006.

## Goal
Simulate, screen by screen, a real first-time user and fix what would stop or confuse them.
Persona: Marisol, 46, caregiver in Bogotá, Android phone (360×800), Spanish (es-CO), low digital
confidence, never heard of "time zones". Second pass: her payer, Doña Luz, 68, who opens an invitation
link and confirms a payment. Third pass: a landlord who only opens a certificate link at `/v`.

Walk every step with Playwright against the mocked backend the e2e suite already uses (`tests/e2e`,
no docker): landing → sign in → email code → set up profile → record payment → invite witness → witness
accepts and confirms → issue certificate → share → verifier. Take a screenshot of each step at 360 px in
es-CO into `test-results/walkthrough/`. For each step write in `docs/product/research/walkthrough-2026-12-10.md`:
what she sees, what she would do, where she hesitates or fails, severity (blocker / confusing / polish), fix.

## Known problems to fix (start here)
1. **Time zone is a free-text field** (`src/components/account.tsx`, profile setup and settings): the user
   must type `America/Bogota`. Replace it with a `<select>` labelled as the country ("País" / "Country"):
   Colombia, Perú, Chile, México, Brasil, Argentina, Estados Unidos… mapped to IANA zones (one zone per
   country; for Mexico, Brazil, US offer the main city zones as separate options, e.g. "México (Ciudad de
   México)"). Default: the browser zone if it is in the list, else America/Bogota. Keep storing the IANA
   value in `time_zone`; existing profiles with any valid zone must still show correctly (add it as an
   option if missing). Keep the existing validation tests passing; add tests for the select.
2. **"[operator name]" placeholder in the consent text** comes from a missing env var. Do NOT invent a
   name. Leave it; list it under "needs Pablo" in your report.

Then fix the other blocker and confusing issues you find that are presentation or copy only.

## Files you may touch
`src/components/*.tsx` (presentation and form controls only, no API/data changes), `src/app/*.css`,
`src/i18n/*.json` (en and es-CO together; after any i18n change run `node scripts/letter-evals --record-mock`),
`tests/e2e/*`, `tests/unit/*`, `docs/product/research/walkthrough-2026-12-10.md`.
Not: `src/lib/`, `src/app/api/`, `migrations/`, specs, AWS config, deploys.

## Verify and deliver
`npm run check` and `npx playwright test` green (if node fails with a libffi error use `env -u LD_LIBRARY_PATH`).
Commit on your branch (conventional messages ending with `Co-Authored-By: Kiro <noreply@kiro.dev>`).
Do not push, merge or deploy. Final message: the walkthrough findings table (step, problem, severity,
fixed yes/no), files changed, check output, and what needs Pablo.
