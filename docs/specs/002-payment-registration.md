---
id: 002
title: Payment recorded as an immutable version
status: approved   # draft | approved | implemented | rejected
author: product-manager
date: 2026-12-07
---

# Payment recorded as an immutable version

> Rev. 3 (2026-12-07): Colombia as reference country (COP default, local payment methods); time
> zone stored in the profile (ADR-002); per-currency amount caps; locale-aware formatting.
>
> Rev. 4 (2026-12-07, legal review `docs/legal/risks.md` R5 and §3): **the free-text note is
> removed from the MVP.** The facts of a payment are only who paid, how much, when and how
> (DESIGN.md, "Out of scope, by design"). A note could hold health data of the person cared for or
> third-party names, which nobody authorized, and would sit inside the hash where it could never
> be deleted. Removing it is simpler and stronger than the salted-commitment design in risks.md
> §3.3, and the product works without it. AC-1 changed, AC-6 removed, AC-15 new. Nothing is built
> yet.
>
> Rev. 5 (2026-12-22, [spec 013](013-payment-reference.md), effective once 013 is approved): `wallet` and `transfer` payments may carry the last 4 characters of their reference, a structured field (not free text, so AC-15 holds).

## Problem
The worker has no record of what she is paid. For a payment to be confirmed, it must first exist
as a concrete fact (amount, date, witness) that does not change silently later. If it changes, it
must be a new version (Codex's critique: "bind two confirmations to an immutable version of
amount and date").

## User and moment of use
Marisol, Tuesday at 19:00, just paid at the end of her shift at Mrs. Patricia's: she opens the
app, records "$110,000, today, cash, Mrs. Patricia" and shares the confirmation link on WhatsApp.
It must take under 30 seconds, one-handed.

## Scope
- Includes:
  - payment form;
  - creating the payment with its version 1;
  - confirmation link to share;
  - the worker's payment history with status;
  - the worker's time zone in her profile.
- Excludes:
  - AI screenshot reading (spec 007);
  - automatic recurring payments;
  - attaching files or photos;
  - integration with Nequi, Daviplata or banks;
  - any care-related data (patient, hours, tasks);
  - free-text notes of any kind (rev. 4).

## Acceptance criteria

- **AC-1 (changed in rev. 4: "optional note" removed):** Given a worker with an active link, when
  she records a payment with a valid witness, amount, currency, date and method, then a payment and
  its version 1 are created.
  The worker is the version's author, and that authorship counts as her confirmation. The payment
  status is `declarado` (shown as "Declared" in English and "Declarado" in es-CO).
- **AC-2:** Given the form, when the amount is ≤ 0, not numeric, or above its currency's cap
  (20,000,000 for COP, CLP and ARS; 100,000 for PEN, MXN and USD, in whole currency units), then
  it is rejected with a field message and nothing is created. For COP the amount is entered and
  shown in whole pesos, with no cents; a value with decimals is rejected. Amounts are stored as
  integers in the ISO 4217 minor unit.
- **AC-3:** Given a worker whose profile time zone is `America/Bogota`, when she records a payment
  dated after "today" computed from server time in that zone, then it is rejected. A payment
  dated today in Bogota is accepted even if it is already the next day in UTC.
- **AC-4:** Given the form, when the currency is not in the allowed list (COP, PEN, MXN, CLP, ARS,
  USD), then it is rejected. The default currency is COP.
- **AC-5:** Given the form, when the method is not one of `efectivo`, `billetera`, `transferencia`
  or `otro`, then it is rejected. The UI labels them "Cash", "Nequi or Daviplata", "Bank transfer
  (Bancolombia or other)" and "Other" (es-CO: "Efectivo", "Nequi o Daviplata", "Transferencia
  (Bancolombia u otro banco)", "Otro").
- **AC-6:** Removed in rev. 4 (free-text notes are out of the MVP; see AC-15).
- **AC-7:** Given an inactive or foreign link, when the worker tries to record a payment with that
  witness, then it is rejected and nothing is created.
- **AC-8:** Given a created payment, when the worker taps "Ask for confirmation", then she gets a
  URL that leads to that payment and can only be used by the link's witness (spec 003). The URL
  contains neither the amount nor the date.
- **AC-9:** Given an existing payment with the same witness, date and amount, when the worker
  records an identical one, then she sees "You already recorded an identical payment. Is this
  another one?" and can continue. It is not blocked.
- **AC-10:** Given a worker with payments, when she opens "My payments", then she sees each
  payment with the witness, the amount and date of the current version, and its status
  (`declarado`, `confirmado`, `en desacuerdo`), sorted by date descending.
- **AC-11:** Given a recorded payment, when it is saved, then the `declarado_en` timestamp is set
  by the server, not the client.
- **AC-12:** Given a new account, when it creates its profile, then its time zone is saved in the
  profile, defaulting to `America/Bogota`, and only valid IANA identifiers are accepted. The worker
  can change it from her profile.
- **AC-13:** Given a worker who already created 60 payment versions today, when she tries to
  record another payment, then it is rejected with "You've reached today's recording limit".
- **AC-14:** Given an amount of 110000 COP and a date of 2026-12-16, when shown in Spanish (es-CO),
  then they read "$ 110.000" and "mar 16 dic 2026"; when shown in English, "COP 110,000" and
  "Tue, Dec 16, 2026". The stored values are identical in both languages.
- **AC-15 (new, rev. 4):** Given the payment form and the `registrar_pago` function, when a
  payment is recorded, then the form has no free-text field, the function has no note parameter,
  and a request that includes a field outside the function's signature (e.g. `nota`) is rejected
  and creates nothing. The
  `version_pago` table has no note column (schema test).

## Design and technical notes
- Conceptual model: `pago` (stable identity) → `version_pago` (amount, currency, date, method,
  author, version number, hash; never modified; no note since rev. 4) → `confirmacion` (spec 003). Immutability
  and the hash are in spec 004.
- Payment status is derived from the current version and its confirmations; it is never stored
  as an editable field.
- ADR-002: the write goes through the `registrar_pago` function (`security definer` RPC), which
  validates the link, the date against the profile time zone (`perfil.zona_horaria`) and the daily
  quota, and inserts version 1 plus the author's confirmation.
- For the architect: `docs/architecture.md` (§3 schema, `registrar_pago` signature, the JCS
  example) still has `nota`; it must be dropped there too (rev. 4).
- `metodo = billetera` covers Nequi and Daviplata; we don't store which one, to keep the model
  small. If the pilot shows it matters, we decide later.

## How it is demonstrated
Video scene 0:20–0:50. At the public URL, a demo account records a payment and sees "Declared:
waiting for your witness's confirmation".
