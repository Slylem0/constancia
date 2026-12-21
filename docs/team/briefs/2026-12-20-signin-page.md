# Brief: signin-page — product designer + frontend (Kiro)

Read first: `AGENTS.md`, `DESIGN.md`, `docs/specs/001-accounts-and-link.md`, `docs/specs/011-public-landing.md`, `src/app/page.tsx`, `src/app/core-entry.tsx`, `src/components/landing.tsx`, `src/components/account.tsx`, `src/components/split-field.tsx`, `src/app/join`, `src/app/confirm`, and the impeccable guides `/home/pablo/.claude/plugins/cache/impeccable/impeccable/4.8.0/skills/impeccable/reference/craft-floor.md` and `.../reference/animate.md`.

## Goal (Pablo, 2026-12-20)

Sign-in becomes **its own page**, `/sign-in`, with a distinct, memorable design, instead of a section at the bottom of the landing. Pablo: "that it is a page and different, unique."

## Design direction

- Split layout on desktop: a brand panel (one side) + the form (other side). The brand panel shows a calm, living version of the product's receipt / carbon-copy identity: e.g. a receipt slip that gets the "confirmed by both" stamp in a slow loop, plus one line of copy ("Your payments, confirmed by the people who paid you." reuse the landing headline key if it exists). On phones: the panel shrinks to a short header band above the form.
- The form keeps every current method and behaviour (six-box email code, email link, Google) — only presentation changes. Clear step state: email → code → done, with smooth transitions (motion, transform/opacity only).
- Distinct but on-brand: DESIGN.md tokens and fonts only. No gradients, glow, glassmorphism, purple AI look, stock illustrations, or generic SaaS card-on-grey.
- Back link to `/`, language switch, privacy link as today.
- `prefers-reduced-motion` respected; keyboard and screen reader order correct; 360–1920 px; no layout shift.

## Behaviour that must not change (security)

- Auth flows, tokens, redirects and session handling are untouched: you are moving and restyling UI, not changing auth logic. Do not edit anything under `src/lib/` auth code, migrations, or API routes.
- After sign-in the user lands where they land today. Email-link / OAuth return URLs keep working (if they currently return to `/`, keep that; `/` already shows the signed-in home, spec 011 AC-4).
- `/join` and `/confirm` invitation flows still work: if they embed the sign-in form, they keep doing so (may reuse the new form component) or link to `/sign-in` preserving their return path. Verify with the existing e2e specs.
- Signed-in visitors opening `/sign-in` are sent to `/`.

## Landing changes (minimal; another agent, story-scroll, is editing landing.tsx)

In `src/components/landing.tsx` only: change the sign-in CTA(s) to link to `/sign-in`, and remove the bottom `#sign-in` section and its focus-handling code. Touch nothing else in that file. Keep `#sign-in` working by redirecting `/#sign-in` to `/sign-in` client-side if cheap.

## Spec and tests

1. Amend spec 001 (new AC: dedicated `/sign-in` page, behaviours above) and spec 011 (AC-1/AC-2 now link to `/sign-in`). Bump revision lines.
2. TDD: new `tests/e2e/sign-in-page.spec.ts` (renders in en/es-CO, all methods present, keyboard flow through the six boxes, signed-in redirect, landing CTA goes to /sign-in, reduced-motion). Update existing e2e specs that assumed the landing section (`tests/e2e/landing.spec.ts`, `core.spec.ts`, `walkthrough.spec.ts`, etc.) without weakening what they assert about auth.
3. Screenshots 390 and 1280 px of email step and code step into `docs/team/judging/2026-12-20-shots/signin-*.png` (< 400 KB each).
4. `npm run check` and the full e2e suite pass. If i18n changes the eval fingerprint, run `node scripts/letter-evals --record-mock`.

## Files you may edit

New `src/app/sign-in/**`, `src/components/account.tsx` and `src/components/split-field.tsx` (presentation only), new `src/components/sign-in/**`, `src/components/landing.tsx` (only as above), `src/app/page.tsx`/`core-entry.tsx` (only if needed for routing), CSS in `src/app/`, `src/i18n/*.json`, `docs/specs/001-*.md`, `docs/specs/011-*.md`, `tests/e2e/*`, `tests/unit/*`, `tests/evals/letter/results/*` via the mock script, screenshots above.

## Delivery

Commit on your branch with conventional messages. Then `git rebase main`, rerun checks, and deliver with the "Delivery" block from AGENTS.md including `npm run check` and e2e output.
