# Brief: desktop-ux — product designer + frontend engineer (Kiro)

Read first: `AGENTS.md`, `DESIGN.md`, `PRODUCT.md` if present, `docs/product/research/walkthrough-2026-12-10.md`,
`docs/team/judging/2026-12-10.md`, and these design guides (read them fully before editing):
`/home/pablo/.claude/plugins/cache/impeccable/impeccable/4.8.0/skills/impeccable/reference/craft-floor.md`,
`.../reference/operate.md`, `.../reference/layout.md`, `.../reference/onboard.md`.

## Problem (Pablo, 2026-12-10)
"En PC se pierde mucho." On desktop the signed-in app is the phone layout stretched: one 640 px column in the
middle of a 1280–1920 px screen, small text tabs, a full-width button, one card per payment with lots of empty
space, "Sign out" floating at the bottom. Nothing tells the user where she is, what is pending, or what to do next.
The phone layout (≤ 720 px) works and was just tested with a first-user walkthrough: keep it as it is.

## Goal: a clear desktop app (≥ 1024 px), same identity (DESIGN.md tokens, fonts, receipt/carbon-copy motif)
1. **App shell:** a left sidebar (≈ 240 px) with the wordmark, the four sections with simple icons and labels
   (Mis pagos, Mis clientes, Mis constancias, Perfil), the current section clearly marked, and the account at the
   bottom (name, language switch, sign out). Main area uses the width (max ≈ 1120 px), not a centered phone column.
2. **"Mis pagos" home:** a short summary row at the top (confirmed this month, waiting for confirmation, disputed),
   each clickable as a filter; the primary action "Registrar pago" as a normal-size button in the page header;
   payments as a scannable list/table on desktop (date, client, amount right-aligned with tabular figures, status
   stamp), newest first; selecting one opens its detail in a right-hand panel (list + detail) instead of navigating
   away. Keep cards on phone.
3. **Next step guidance:** for a new user, a visible 3-step checklist (invite a client → record a payment → issue a
   certificate) that ticks off as she goes; for each payment waiting on the client, a clear "Pedir confirmación" action.
4. **Other sections:** same shell; clients list and certificates list as tables on desktop; forms in a comfortable
   width (≈ 560 px) aligned left within the main area, with the explanation text beside or above them, not floating.
5. Accessibility: keyboard navigation, focus states, landmarks, WCAG AA, `prefers-reduced-motion`. No horizontal
   scroll from 360 px to 1920 px.
6. Copy: reuse existing i18n strings; new strings in both `en` and `es-CO`, plain and short (antislop rules).

## Files you may touch
`src/components/*.tsx` (layout and presentation; data flows and API calls stay as they are), `src/app/*.css`,
`src/i18n/*.json` (then run `node scripts/letter-evals --record-mock`), `public/` (icons as inline SVG preferred),
`tests/e2e/*`, `tests/unit/*`. Not: `src/lib/`, `src/app/api/`, `src/app/v/`, migrations, specs, AWS, deploys.
The real-backend journey `tests/e2e-real/journey.spec.ts` must still pass: keep roles/labels it uses working
(you cannot run it without the local stack; read it and keep its selectors valid).

## Verify and deliver
`npm run check` and `npx playwright test` green (use `env -u LD_LIBRARY_PATH` if node fails with libffi). Take
before/after screenshots at 1440×900 and 390×844 of: landing, payments (empty and with 6 payments in mixed states),
payment detail, clients, certificates, certificate form, profile into `test-results/desktop-ux/{before,after}/`
(write a small Playwright spec for it using the existing mocks). Commit on your branch (conventional messages ending
with `Co-Authored-By: Kiro <noreply@kiro.dev>`). Do not push, merge or deploy. Final message: what changed, screenshot
folder paths, check output.

## Anti-slop (Pablo, mandatory)
Words: no "seamless", "effortless", "empower", "unlock", "journey", "all in one place", "at a glance", "not X but Y",
rule-of-three filler, exclamation marks, emoji, cheerful filler ("Great job!"). Short, concrete Spanish a caregiver uses.
Design — avoid the generic AI-dashboard look:
- no KPI cards with big number + tiny label + colored trend arrow + icon in a tinted circle;
- no gradient backgrounds or gradient text, no glassmorphism, no glow, no colored left border stripes on cards;
- no rounded pill badges with icons everywhere (keep the existing square stamps), no card-inside-card;
- no generic icon set sprinkled on every label; icons only in the sidebar, simple line icons, same stroke;
- no identical boxes in a perfect grid; the summary should read like a ledger header (numbers in the display font,
  tabular figures, thin rules), consistent with the receipt/carbon-copy identity in DESIGN.md;
- no avatar placeholders with initials in colored circles, no fake charts, no empty "Welcome back!" hero.
Before delivering, list in your final message which of these you checked on your screenshots.
