---
id: 005
titulo: Shareable certificate with selective disclosure and expiry
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Shareable certificate with selective disclosure and expiry

> Rev. 3 (2026-12-07): link format `/v#t=<token>` and token of ≥ 240 bits (ADR-002 §5); the
> database recomputes aggregates and digest; COP examples; bilingual printable version; English.

## Problem
The history only opens doors if the worker can show it to a third party **without exposing
everything**. What the third party receives must also be frozen and carry a code (digest) that
lets them check later that nobody changed it: the external anchor Codex asks for.

## User and moment of use
Marisol, in front of the landlord or the day before, picks "last 3 months, Mrs. Patricia and Mr.
Luis, valid 30 days", and shares a QR or a link on WhatsApp, or prints the certificate.

## Scope
- Includes:
  - choosing the period, witnesses and validity;
  - issuing a frozen certificate with its digest;
  - link with token (`/v#t=<token>`) and QR;
  - printable version, in English or Spanish (es-CO);
  - list of issued certificates;
  - revocation.
- Excludes:
  - individual payments on the certificate;
  - averages, scores or projections;
  - legal digital signature or Ed25519 signing (D3 of ADR-002, outside the MVP);
  - automatic sending to the verifier;
  - showing an issued certificate's link again (if lost, she issues a new one).

## Acceptance criteria

- **AC-1:** Given a worker with payments, when she chooses a period (start ≤ end, at most 12
  months), at least one witness and a validity of 7, 30 or 90 days, and taps "Issue", then a
  certificate is created with:
  - for each month of the period, the number of `confirmado` payments and the confirmed total per
    currency (e.g. "Dec 2026: 7 payments, COP 770,000");
  - the number of distinct witnesses with at least one confirmed payment;
  - the number of `declarado` (unconfirmed) and `en desacuerdo` payments in the period;
  - per witness: the display name and their account's sign-up date;
  - the issue date and expiry date (server time);
  - the SHA-256 digest of the canonical serialization (JCS, RFC 8785, spec 004) of all the above.
- **AC-2:** Given an issued certificate, when any payment in the period is later confirmed,
  corrected or declared, then the issued certificate **does not change**: its content and digest
  stay the same.
- **AC-3:** Given the computation in AC-1, when a payment is `declarado` or `en desacuerdo`, then
  it does not add to the confirmed totals and only appears in the separate counters.
- **AC-4:** Given payments in two currencies (e.g. COP and USD), when the certificate is issued,
  then totals are shown per currency and never added together.
- **AC-5:** Given an issued certificate, when its link is generated, then it has the form
  `https://<domain>/v#t=<token>`, with the token **in the fragment** (after `#`), unpredictable
  (≥ 240 bits of entropy), and it is also shown as a QR with the same URL. The token is shown only
  once, on the issue screen, and the database stores only its hash.
- **AC-6:** Given a certificate, when the worker opens the printable version (from the issue
  screen), then the document shows the full digest and a short code (the first 16 hex characters
  in 4 groups, e.g. `3F9A-1C07-B2E4-9D10`) next to the URL and the QR.
- **AC-7:** Given an active certificate, when the worker taps "Revoke", then it is revoked with
  the date (server time), and the public view only shows "Revoked on …" (spec 006).
- **AC-8:** Given a worker, when she opens "My certificates", then she sees each one with its
  period, witnesses, status (active, expired or revoked) and short code.
- **AC-9:** Given a certificate, when its content is serialized, then it contains no emails,
  internal account ids, individual payments, or translated UI text. The same certificate has the
  same digest whatever language it is displayed in.
- **AC-10:** Given an account that is not the owning worker, when it tries to issue or revoke that
  worker's certificate, then it is rejected.
- **AC-11:** Given a period with no confirmed payments, when the worker tries to issue, then she
  sees "There are no payments confirmed by both parties in this period" and nothing is issued.
- **AC-12:** Given content sent by the client with aggregates different from those the database
  computes (e.g. an inflated total) or with a digest that doesn't match its bytes, when issuing is
  requested, then the database rejects it and no certificate is created.
- **AC-13:** Given a worker who already issued 5 certificates today, when she tries to issue a
  sixth, then it is rejected with "You've reached today's certificate limit".
- **AC-14:** Given a certificate, when the worker opens the printable version, then she can choose
  English or Spanish (es-CO); labels and the "What this means / what it doesn't" box are
  translated, while figures, short code and digest are identical in both.

## Design and technical notes
- The certificate is an immutable row (spec 004, AC-1 and AC-2) with the frozen content and its
  digest. Canonical serialization and vectors follow spec 004.
- ADR-002: issuing without SSR via `preparar_constancia` and `emitir_constancia` (RPC); the
  database recomputes aggregates and digest (AC-12). Details in `docs/architecture.md` §3.5.
- Expiry is evaluated **on read**, with server time. No scheduled job is needed.
- Accepted product consequence: since the token is shown only at issue time, if Marisol loses the
  link she issues a new certificate (and can revoke the old one). Issuing is cheap and fast.
- The issued certificate is the only input of the AI reference letter (spec 008, to be written):
  the letter never sees individual payments or notes.
- The "What this means / what it doesn't" text is fixed in spec 006 and is the same in the
  printable version.

## How it is demonstrated
Video scene 1:25–1:50. At the public URL there is a demo certificate (marked "demo data") that
judges can open from the README.
