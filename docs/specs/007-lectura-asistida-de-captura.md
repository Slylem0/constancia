---
id: 007
titulo: AI-assisted reading of a payment screenshot (after the core)
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# AI-assisted reading of a payment screenshot (after the core)

> **D4 (ADR-002) resolved by Pablo: both AI uses are built.** The AI reference letter (spec 008,
> to be written) is core MVP; this spec comes **after the core**. It is built only once specs
> 001–006 and 008 are done and green. If it is cut, the product keeps its promise.

## Problem
When a payment arrives by Nequi, Daviplata or bank transfer, the worker already has a screenshot.
Typing the amount and date by hand on a low-end phone is slow and error-prone. AI can propose the
fields, but it is **never the source of truth**: the worker reviews and submits, and the witness
confirms.

## User and moment of use
Marisol receives a Nequi transfer of $110,000 for a shift, taps "Use screenshot", picks the image
and sees the form pre-filled for review.

## Scope
- Includes:
  - uploading an image in the payment form;
  - the proposed amount, currency, date and method;
  - editable fields;
  - a daily quota;
  - manual mode on failure;
  - an evaluation set.
- Excludes:
  - storing the image;
  - checking that the screenshot is authentic;
  - reading paper receipts or photos of banknotes.

## Acceptance criteria

- **AC-1:** Given a worker on the payment form, when she uploads a JPG or PNG image of ≤ 5 MB,
  then within ≤ 10 s she sees the proposed amount, currency, date and method, editable, marked
  "Suggested: please review" (es-CO: "Sugerido: revísalo").
- **AC-2:** Given an AI proposal, when the worker does not tap "Record payment", then no payment
  or version is created. A test checks that there is no path where the model's response writes to
  the database.
- **AC-3:** Given a processed image, when the request ends, then the image is not stored in any
  persistent storage (neither the database nor S3).
- **AC-4:** Given a worker who already did 10 readings today (quota stored in Postgres), when she
  requests an eleventh, then she sees "You've reached today's limit; fill in the form by hand",
  and the model is not called.
- **AC-5:** Given the model fails, takes more than 10 s, or returns something that doesn't match
  the schema, when that happens, then the form stays empty and usable, with the notice "We
  couldn't read the screenshot".
- **AC-6:** Given a payment recorded from a proposal, when the version is created, then it stores
  `origen = sugerido_ia` (or `manual` if there was no reading). The field is not shown to the
  verifier.
- **AC-7:** Given the evaluation set of ≥ 10 synthetic Nequi, Daviplata and Bancolombia
  screenshots, with no real data, in `tests/evals/capturas/` with expected values, when the
  evaluation runs, then the amount is right in ≥ 8 of 10 and the date in ≥ 8 of 10. COP amounts
  with a dot as thousands separator (`$ 110.000`) are read as 110,000 pesos.
- **AC-8:** Given the model call, when it is made, then it uses the single model pinned in the
  Bedrock integration (ADR-002), with an output token cap, and the prompt lives in its own
  versioned file (PDD).
- **AC-9:** Given the UI is in English or Spanish (es-CO), when a screenshot in Spanish is read,
  then the proposal and all messages appear in the UI language; the stored values do not depend
  on the language.

## Design and technical notes
- ADR-002: Bedrock as a first-party integration of the new Amplify, called from an SSR route
  handler, with the pinned model (Amazon Nova Lite), the `AI_ENABLED` switch, quotas in Postgres
  and an AWS Budget with alerts at USD 1 and USD 5. Cost stated in the article.
- It shares the controls of the reference letter (spec 008); the global daily AI cap covers both.
- **Open:** confirm Nova Lite's per-image cost before approving this spec (`docs/architecture.md`
  §6.1 marks it unconfirmed).

## How it is demonstrated
If built, a 5-second shot inside scene 0:20–0:50: the Nequi screenshot becomes the pre-filled form
and Marisol fixes a field before submitting. Message for judges: "AI proposes, two people
confirm."
