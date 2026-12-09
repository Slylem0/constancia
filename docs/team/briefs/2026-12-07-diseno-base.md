# Brief: diseno-base — UX/UI designer (Claude)

## Goal

Lay the design foundations for **Constancia**. Define its identity, principles, visual
system (`DESIGN.md`), and key flows so the team can build consistent screens.

## Read first

- `AGENTS.md` and `docs/hackathon/requirements.md`
- The idea in section "1. Constancia" of `docs/product/ideation/r1-pm.md`
- The critique in "### 1. Constancia" of `docs/product/ideation/r3-codex.md`. Promise "payments
  confirmed by both parties" and keep versions immutable. Avoid claiming "verified income."
- Originality and differentiators in `docs/product/ideation/r2-originalidad-a.md` (Constancia
  section) and `r2-originalidad-c.md` (Unforged).
- The PM is writing the PRD in parallel (`docs/product/prd.md`). Read it when available.

## Three users and their key screens

1. **Worker.** Marisol, 41, lives in Lima, uses a midrange Android phone with limited data, and
   has limited digital experience. She logs a payment in seconds, sees her history, and shares
   her certificate.
2. **Employer as witness.** Gets a link and confirms or disputes the payment with one tap,
   without a complicated sign-up.
3. **Verifier (landlord).** Scans a QR code and understands within five seconds what is
   verified and what is not. This is the central screen in the video.

## Design principles

- Trust and dignity. Design a document the worker owns and is proud of. Avoid stigmatizing
  design and impersonal bank styling.
- Visual honesty. Distinguish "confirmed by both parties" from "reported by one party."
  Avoid anything resembling an official government or bank seal.
- Design for mobile first, with fast performance on 3G and AA accessibility. Use large text and
  plain Spanish, with i18n ready for Portuguese and English.
- Give the product a memorable identity. Avoid generic SaaS or fintech styling.

## Tools you can use

Skills `impeccable`, `frontend-design`, and `logo-identity`. Use static HTML prototypes in
`design/` if they help you decide.

## Files you may edit

Only `DESIGN.md`, `design/**`, and `docs/product/flujos.md`.

## Delivery

1. `DESIGN.md` with the brand concept (keep "Constancia" unless you can justify a better
   option), voice and tone, tokens (color, type, spacing, radii, shadows), base components
   (button, field, payment card and its states, verification seal, certificate), and states
   (empty, loading, error, offline).
2. SVG wordmark or symbol in `design/brand/`.
3. `docs/product/flujos.md` describing the three flows, each screen, its content, and states.
4. A static HTML prototype of the **verifier page** (green and "altered/unconfirmed") and
   **certificate** in `design/prototipos/`.
5. The "Delivery" block from AGENTS.md. Commit your work on your branch.
