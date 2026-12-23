---
id: 006
title: Public verifier view
status: approved   # draft | approved | implemented | rejected
author: product-manager
date: 2026-12-23
---

# Public verifier view

> Rev. 9 (2026-12-23) explains the limits beside a successful match (AC-19).

> Rev. 8 (2026-12-22, [spec 013](013-payment-reference.md), effective once 013 is approved): a "Payment references" section appears only when the verified content carries `references`; every other certificate renders as before, and AC-2 is unchanged.

> Rev. 7 (2026-12-22) distinguishes connection failures from pauses and adds recovery actions.

> Rev. 6 (2026-12-22) adds confirmed totals by currency in AC-18.

> Rev. 5 (2026-12-20): Added AC-16 and AC-17. Clarified AC-7 for invalid links.

> Rev. 3 (2026-12-07): static page at `/v` with the token in the fragment (`/v#t=<token>`),
> served by the CDN; anonymous reads through a single function (ADR-002 §1 and §5, D1);
> bilingual page; English.
>
> Rev. 4 (2026-12-07, legal review `docs/legal/risks.md` R2, R3, R7): AC-2 changed (one sentence
> added to "What it doesn't mean", both languages). New: AC-13 (withdrawn), AC-14 (new witness
> account flag and former witness), AC-15 (vocabulary test). Nothing is built yet.

## Problem
The landlord decides in a minute, without installing anything or creating an account. He must
understand what the certificate backs and, above all, **what it doesn't**, and be able to check
that the paper he was given matches what the system says.

## User and moment of use
Mr. Ramirez scans the QR with his phone camera while Marisol waits at the apartment door.

## Scope
- Includes:
  - static public page `/v` that reads the token from the `#t=` fragment;
  - the certificate aggregates;
  - the fixed "What this means / what it doesn't" box;
  - digest check in the browser;
  - comparison with the printed code;
  - expired, revoked, withdrawn and not-found states;
  - a degraded mode if the backend doesn't answer;
  - English and Spanish (es-CO).
- Excludes:
  - accounts for verifiers;
  - contacting the witness from the app;
  - raw data download;
  - rich link preview on WhatsApp (accepted consequence of using `#`).

## Acceptance criteria

- **AC-1:** Given a valid token of an active certificate, when a visitor without a session opens
  `/v#t=<token>`, then they see:
  - the worker's name;
  - the period;
  - the monthly aggregates, with amounts formatted for the page language (`$ 770.000` in es-CO,
    `COP 770,000` in English);
  - the number of distinct witnesses, with each display name and account sign-up date;
  - the counters of unconfirmed and disputed payments;
  - issue and expiry dates.
- **AC-2 (changed in rev. 4: second sentence of "What it doesn't mean" added):** Given the view in
  AC-1, when rendered, then it includes this text verbatim in the page language:
  - English. **What this means:** "Every payment counted here was recorded by {worker} and
    confirmed, with the same amount and date, by her witness's account." **What it doesn't
    mean:** "We do not verify legal identities or the origin of the money, and we cannot stop two
    people from agreeing to declare a fake payment. It is not an employment certificate, an
    income certification or an official document. Use it as supporting evidence."
  - Spanish (es-CO). **Qué significa:** "Cada pago contado aquí lo registró {trabajadora} y lo
    confirmó, con el mismo importe y la misma fecha, la cuenta de su testigo." **Qué no
    significa:** "No verificamos identidades legales ni el origen del dinero, y no podemos impedir
    que dos personas se pongan de acuerdo para declarar un pago falso. No es una certificación
    laboral, ni una certificación de ingresos, ni un documento oficial. Úsela como evidencia
    complementaria."
- **AC-3:** Given the view in AC-1, when the browser recomputes the SHA-256 of the received
  content, then it shows "The content matches code {short code}" if it equals the stored digest,
  and "The content does NOT match" in red if not. There is a test with altered content in the
  response.
- **AC-4:** Given the view in AC-1, when the visitor types the short code from the paper (with or
  without dashes, case-insensitive), then they see "Matches the paper" if it equals the digest
  prefix, and "Does not match the paper", in the mismatch color, if not. A half-typed code gets no
  verdict: the mismatch shows once 16 characters are in or the visitor leaves the field.
- **AC-5:** Given an expired certificate (server time after expiry), when the URL is opened, then
  only "This certificate expired on {date}" is shown, with no data.
- **AC-6:** Given a revoked certificate, when the URL is opened, then only "This certificate was
  revoked by its holder on {date}" is shown, with no data.
- **AC-7:** Given a non-existent or malformed token or malformed fragment, when
  opened, then the same generic "Certificate not found" page is shown, without revealing whether
  it ever existed.
- **AC-8:** Given a visitor without a session, when they query the payments, versions,
  confirmations, accounts or certificates tables directly through the Data API, then they get
  0 rows or a permission error. The only anonymous read possible is the `ver_constancia(token)`
  function.
- **AC-9:** Given a 360 px wide viewport, when the view loads, then there is no horizontal scroll
  and the AC-2 box is visible without expanding anything (e2e test).
- **AC-10:** The static page shows "Checking…" while waiting. An explicit pause or HTTP
  5xx shows "The service is paused; please try again in a few minutes". A failed fetch,
  offline connection or 8 s timeout without a response shows a distinct connection message.
  Both states offer Retry to repeat the request without reloading the page.
  The wordmark always links to `/`. Every non-active result (including malformed or missing
  certificates, expired, revoked, withdrawn, mismatch, paused and network failure) includes
  a short next step and a home link. These actions add no certificate data or reasons to
  the public status allowed by AC-5, AC-6, AC-7 and AC-13.
- **AC-11:** Given `/v#t=<token>` is opened, when the browser requests the page, then the page's
  HTTP request does not contain the token (it is in the fragment), and the page is static HTML
  that does not depend on SSR compute (e2e test inspecting requests).
- **AC-12:** Given a visitor whose browser language is Spanish, when the page loads, then it is
  shown in Spanish (es-CO); otherwise in English. A visible switch changes the language without
  reloading data, and the digest check result is the same in both.
- **AC-13 (new, rev. 4) Withdrawn:** Given a withdrawn certificate (spec 005 AC-15), when the URL is
  opened, then only "This certificate is no longer available since {date}." (es-CO: "Esta
  constancia ya no está disponible desde el {fecha}.") is shown, with no data, no name and no
  reason, as in AC-5 and AC-6. The words "revoked" / "revocada" do not appear on this screen.
- **AC-14 (new, rev. 4) Witness labels:** Given an active certificate whose content flags a witness
  as `cuenta_nueva` (spec 005 AC-16) or lists a former witness (spec 005 AC-17), when the view in
  AC-1 renders, then the flag text or the "Former witness (account closed on {date})" line appears
  next to that witness, in the page language, visible without expanding anything at 360 px.
- **AC-15 (new, rev. 4) Vocabulary:** Given the verifier page catalogues (EN and es-CO), when the
  vocabulary test runs, then none of the "Never say" terms of `docs/legal/risks.md` §2 appear
  (e.g. "verified income", "ingresos verificados", "official", "documento oficial", "employer",
  "empleador", "salary", "salario", "tamper-proof"), except inside the AC-2 "What it doesn't mean"
  sentence. The §2 terms live in one versioned file that spec 008 AC-7's forbidden-terms list
  includes.

- **AC-16:** Bare `/v` shows “Scan the QR code or open the full link from the sender.”
  and a link home in the selected language. Invalid fragments still use AC-7.
- **AC-17:** On mobile, the worker, period, monthly totals and disputed payment exclusion
  precede the optional “Compare a printed copy” section. Integrity and limitations remain
  visible without expansion. Keyboard users can reach the input and compare a code.
- **AC-18:** Given an active certificate, when the browser completes the AC-3 SHA-256 check,
  then only a match shows totals above the monthly table, including wherever that table prints.
  Sum confirmed payment counts and minor units solely from the verified monthly rows, with
  one localized line per currency and the declared-only and disputed exclusion counts alongside.
  If verification fails, show no overall totals.

- **AC-19:** In both languages, immediately after the successful code match and before totals
  and the table, a secondary line with AA contrast says the code matches this record and neither
  identity nor source of funds is checked. Keep the full limits section.

## Design and technical notes
- No login. The page is static (CDN) and calls, as `anon`, a single function,
  `ver_constancia(token)`, which returns the frozen content, the digest, the dates and whether
  the chain of the included links is intact (ADR-002, D1; `docs/architecture.md` §5.2).
- The digest check runs in the browser with Web Crypto, over the same canonical serialization as
  spec 004.
- Being static, it stays up if SSR compute pauses, and fails gracefully if the backend pauses
  (AC-10).
- The landlord in the pilot is Colombian, so the QR link opens in Spanish on a Spanish phone;
  judges get English by default.

## How it is demonstrated
Video scene 1:50–2:20: the landlord scans, reads the aggregates and the box, and the code on the
paper matches. At the public URL, judges open the demo certificate from a `/v#t=…` link in the
README.
