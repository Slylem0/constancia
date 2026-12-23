---
id: 003
title: Confirmation, rejection and correction by the witness
status: approved   # draft | approved | implemented | rejected
author: product-manager
date: 2026-12-07
---

# Confirmation, rejection and correction by the witness

> Rev. 3 (2026-12-07): translated to English; caregiver persona; bilingual UI.
>
> Rev. 4 (2026-12-07, legal review `docs/legal/risks.md` R5 and §3): free text removed, as in spec
> 002. AC-1 changed (no note), AC-8 changed (no optional reason), AC-13 new. "I don't recognise
> this payment" is itself the reason; a correction carries its reason in the new values. Nothing
> is built yet.
>
> Rev. 5 (2026-12-22, [spec 013](013-payment-reference.md), effective once 013 is approved): AC-1 also shows the reference ending, AC-5's correction may change or remove it, and AC-10 lists it among the changed fields.

## Problem
What sets Constancia apart is that **two people acknowledge the same payment**. The witness must
be able to confirm, say it doesn't match (and propose the right value), or say they don't
recognise it. A correction **must not inherit** earlier confirmations (Codex's critique).

## User and moment of use
Mrs. Patricia gets Marisol's link on WhatsApp after Tuesday's shift, opens it on her phone and,
in under 30 seconds, taps "Confirm" or "Doesn't match".

## Scope
- Includes:
  - the payment view for the witness;
  - confirm;
  - "Doesn't match" with a corrected version;
  - "I don't recognise this payment";
  - the worker confirming a version proposed by the witness;
  - version history visible to both parties.
- Excludes:
  - automatic notifications;
  - real time (refresh on reload or polling every ≤ 10 s);
  - chat between the parties.

## Acceptance criteria

- **AC-1 (changed in rev. 4: "note" removed):** Given witness W of payment P, signed in, when they
  open P's link, then they see the amount, currency, date, method, version number and who created
  it, in their chosen language.
- **AC-2:** Given W on the current version of P, when they tap "Confirm", then a confirmation is
  saved with W's account, the version's id and hash, and server time, and P becomes `confirmado`.
- **AC-3:** Given an account that is not P's witness (including P's worker), when it tries to
  confirm as witness, then it is rejected and no confirmation is created.
- **AC-4:** Given W, who already confirmed the current version, when they confirm again, then no
  second confirmation is created (idempotent).
- **AC-5:** Given W on the current version v1 of P, when they tap "Doesn't match" and enter
  another amount or date, then version v2 is created, authored by W, counting as W's
  confirmation. v1 becomes `reemplazada` and P returns to `declarado`, pending the worker.
- **AC-6:** After AC-5, when P's status is computed, then v1's confirmations **do not count** for
  v2: P is not `confirmado` until the worker confirms v2.
- **AC-7:** Given P's worker with v2 proposed by W, when she taps "Confirm", then P becomes
  `confirmado` with version v2.
- **AC-8 (changed in rev. 4: optional free-text reason removed):** Given W on P, when they tap
  "I don't recognise this payment", then P becomes `en desacuerdo`. A payment in that state never counts on any
  certificate.
- **AC-9:** Given a confirmation request referring to a version that is no longer current, when it
  reaches the server, then it is rejected with "The payment changed; review the current version"
  and no confirmation is created.
- **AC-10:** Given a payment with several versions, when the worker or the witness opens its
  history, then they see all versions in order, with author, server time, which fields changed and
  each version's confirmations.
- **AC-11:** Given a `confirmado` payment, when either party records a correction, then a new
  version is created and the payment returns to `declarado`. The earlier version keeps its
  confirmations as history but is no longer current.
- **AC-12:** Given an inactive link (spec 001, AC-10), when the witness tries to confirm or
  correct a payment on that link, then it is rejected.
- **AC-13 (new, rev. 4):** Given the witness screens and the `responder_version` and
  `corregir_pago` functions, when a witness confirms, rejects or corrects, then no free-text field
  is shown or accepted: a request with a field outside the function's signature (e.g. `motivo`)
  is rejected and nothing is created. The `confirmacion` table has no reason column (schema test).

## Design and technical notes
- Status rule (derived, never stored as an editable field):
  - `confirmado` if the current version has confirmations from the worker **and** the witness;
  - `en desacuerdo` if the witness marked "I don't recognise" and there is no later version;
  - `declarado` otherwise.
- Every confirmation stores the version's hash (spec 004). If it doesn't match the current
  version, AC-9 applies.
- ADR-002: confirmations and corrections go through the `responder_version` and `corregir_pago`
  functions (RPC), which check the caller, the current version and `hash_visto`.
- Witness screen: two large buttons ("Confirm" and "Doesn't match") and a secondary link ("I don't
  recognise this payment"). Details by the designer.

## How it is demonstrated
Video scene 0:50–1:25: the disagreement on two phones and v1 visible as replaced. At the public
URL, with two demo accounts, judges can repeat it.
