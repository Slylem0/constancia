---
id: 011
title: Public landing with a sample certificate
status: approved   # draft | approved | implemented | rejected
author: orchestrator (from the 2026-12-09 mock judging)
date: 2026-12-20
---

# Public landing with a sample certificate

> Rev. 2 (2026-12-20): Added AC-7 for the sample illustrations.

## Problem
Today `/` is only a sign-in form ("Email address / Send code / Continue with Google"). A judge,
landlord or visitor who does not create an account sees nothing of the product: not what it
does, not a certificate, not the verifier. The 2026-12-09 mock judging names this as one of the
three biggest point losses (communication and impact), and it is also a live-app risk: if the
backend is paused or sign-in fails, the public URL shows an error and no product.

## User and context
- A **judge** opening the public URL for 2 minutes during Gates 1–3.
- A **landlord or lender** who received a certificate link and wants to know what Constancia is.
- A **worker** (Marisol) arriving from a shared link, who needs to know it is for her before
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
- **AC-2** — Given the button, when it is tapped, then it opens the demo certificate URL configured
  at build time (`NEXT_PUBLIC_DEMO_CERTIFICATE_URL`); if the variable is empty, the button is not
  shown (no broken link). The demo certificate shows the spec 010 "Demo data" banner first.
- **AC-3** — Given the backend is paused or unreachable, when `/` loads, then the landing still
  renders completely (it is static and makes no backend call before the visitor acts); only
  sign-in reports the backend problem.
- **AC-4** — Given a signed-in user, when `/` loads, then they see their home screen as today
  (no regression in specs 001–010 e2e tests).
- **AC-5** — Given mobile (360 px) and desktop, when the landing renders, then it follows
  `DESIGN.md`, has no horizontal scroll, meets WCAG AA contrast, and its Lighthouse accessibility
  score is ≥ 95.
- **AC-6** — Given the landing, when it is read, then it makes no claim beyond what is built
  (vocabulary rules of `docs/legal/risks.md` §2: never "verified income").

- **AC-7** — The hero and all three “How it works” illustrations show October’s single
  confirmed payment of COP 100,000 in the selected locale. The hero certificate shows
  16 illustrative hexadecimal characters in four hyphen-separated groups.

## Design and technical notes
- `src/app/page.tsx` becomes a static landing for signed-out visitors; the signed-in check
  happens client-side after render so AC-3 holds. Reuse the verifier's visual language.
- The demo certificate comes from the spec 010 seed (`scripts/seed-demo.mjs`), run once against
  production by the orchestrator after Pablo's ok (it creates three `+constancia-demo` accounts and
  synthetic payments; it touches no real row).
- Cost: none (static page, CDN).

## Demo
Video opening shot: the landing, then "See a sample certificate" → the verifier. README "Try it"
links the same demo certificate.
