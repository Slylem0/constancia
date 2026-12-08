---
id: 010
titulo: Pilot instrumentation (metrics query, confirmation-opened event, demo accounts)
estado: borrador   # draft. borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Pilot instrumentation (metrics query, confirmation-opened event, demo accounts)

> New in rev. 4 (2026-12-07). Requested by the user researcher in
> `docs/product/research/pilot/pilot-plan.md` §3 and §6 item 4. Serves PRD §5 metrics M1, M2 and
> M3, and the pilot principle "real history stays real".

## Problem
The pilot is our impact evidence (PRD §5, §8 scene 2:45). Three gaps block it:
1. **M1/M2** need database counts and timestamps, and Pablo must not need database access.
2. **M3** (witness time to confirm, median ≤ 30 s) has no event for "the witness opened the
   payment". Without it, M3 is stopwatch-only on observed sessions.
3. The disagreement and correction tasks (P-T9, W-T3) and the video scene 0:50–1:25 must never
   touch a real person's history. A fake "doesn't match" on a real payment would put a false
   dispute in her record forever (append-only, spec 004).

## User and moment of use
- **Pablo**, during and after the pilot, asks the team for M1/M2 and gets a table with no names
  or amounts.
- **The team**, preparing sessions P-T9/W-T3 and the demo for judges, uses demo accounts.
- **Witnesses W1, W2**, without noticing: opening a payment records one event, only if they
  agreed to research measurement.

## Scope
- Includes:
  - one read-only metrics query for M1/M2, callable only by an operator role;
  - one event, `confirmacion_abierta` (confirmation opened), for M3, with no personal data;
  - a research-measurement flag per account, set by the team from the signed paper consent;
  - demo accounts that can never link with real accounts and whose certificates say "Demo data".
- Excludes:
  - any analytics SDK, third-party tracking, cookies for tracking, IP or device fingerprinting;
  - events on the public verifier page `/v` (nothing about the landlord is tracked; M5/M6 are
    observed in person);
  - a dashboard (the query output goes into `pilot-plan.md` §4.1 by hand);
  - any other events. Adding one needs a spec change.

## Acceptance criteria

### Metrics query (M1, M2)
- **AC-1:** Given the operator role, when it runs `metricas_piloto(worker_ids uuid[])`, then it
  returns one row per payment of those workers' real links with: internal payment id, a link
  label (`L1`, `L2`… stable per link, not the display name), payment date, `declarado_en` of
  version 1, whether it was recorded the same day as the payment date in the worker's time zone,
  the first server time the payment became `confirmado` (null if never), the hours between the
  two, number of versions, and current status. It returns **no** names, display names, emails,
  amounts, currencies or methods.
- **AC-2:** Given the same call, when it also returns a summary row, then it holds M1 (payments
  recorded, split same-day / after the fact) and M2 (share of payments that became `confirmado`
  within 48 h of version 1's `declarado_en`, with numerator and denominator). Payments less than
  48 h old are excluded from M2's denominator and counted separately as "too recent".
- **AC-3:** Given any `authenticated` or `anon` caller, when it calls `metricas_piloto` through the
  Data API or SQL, then it gets a permission error (test). Demo accounts' payments are never
  included, even if a demo id is passed.
- **AC-4:** Given a payment that was corrected (spec 003 AC-5) and then confirmed, when the query
  runs, then its "first confirmed" time is when the corrected version reached `confirmado`, so a
  correction lengthens the M2 time (honest, not hidden).

### Confirmation-opened event (M3)
- **AC-5:** Given a witness whose account has `medicion_investigacion = true`, when the payment
  view of spec 003 AC-1 renders for her (after sign-in, if any), then one event is stored with
  only: event type `confirmacion_abierta`, the version id shown and server time. The account is
  implied by the version's link (she is its only witness); no IP, user agent, name, amount or
  token is stored.
- **AC-6:** Given an account with `medicion_investigacion = false` (the default for every new
  account), when the same view renders, then no event is stored (test).
- **AC-7:** Given events and confirmations, when M3 is computed (operator query
  `m3_piloto(worker_ids uuid[])`, same access rule as AC-3), then for each witness confirmation it
  returns seconds = confirmation server time − the latest `confirmacion_abierta` event for that
  version before it, and the median with n. Confirmations without a preceding event are counted
  as "no event" and excluded from the median.
- **AC-8:** Given the event write, when it fails or is slow, then the payment view still renders
  and the witness can confirm; the event is fire-and-forget (test with the write mocked to fail).
- **AC-9:** Given an account that deletes itself (spec 009) or the end of the pilot data review
  (28 Feb 2027, `docs/legal/privacy.md` retention), when either happens, then that account's
  events are deleted (account deletion) or all events are deleted (end of review). Only the team
  can set `medicion_investigacion`; no user-facing UI changes it, and turning it off stops new
  events immediately.

### Demo accounts
- **AC-10:** Given an account created by the team's seed script, when it is created, then it has
  `demo = true`; no user-facing path can set or unset it.
- **AC-11:** Given an invitation from a demo account opened by a non-demo account, or the reverse,
  when it tries to accept, then it is rejected with "Demo accounts can't be linked with real
  accounts" (es-CO: "Las cuentas de demostración no se pueden vincular con cuentas reales") and
  no link is created (tests both ways).
- **AC-12:** Given a certificate issued by a demo account, when it is issued, then its frozen
  content includes `demo: "true"` (part of the digest), and the verifier page (spec 006) and the
  printable version show a banner "Demo data: not a real person's payments" (es-CO: "Datos de
  demostración: no son pagos de una persona real") above everything else. Letters (spec 008) from
  a demo certificate carry the same line in the provenance block.
- **AC-13:** Given the team's seed script, when it runs, then it creates or resets a fixed set of
  demo accounts (at least a worker and two witnesses) on team-controlled email addresses, with
  synthetic payments, one disagreement and one correction, and touches no non-demo row (test
  comparing non-demo row counts before and after).

## Design and technical notes
- Consent: `medicion_investigacion` mirrors consent (b) "research measurements" of the pilot's
  three separate consents (PRD §5). The general authorization of spec 001 AC-3 does not cover it.
  The team sets the flag only for participants whose signed consent includes (b), and unsets it
  the day a participant withdraws it.
- The event measures from when the payment is on screen, not from the WhatsApp tap: if the
  witness must sign in first, sign-in time is outside M3. The pilot plan reports M3 with this
  definition and n.
- Note on naming: the pilot plan asked for a "confirmation link opened" event; that is this event.
  No "certificate link opened" event is specified: no metric needs it, and tracking the landlord's
  anonymous page would add personal data with no use.
- Both operator queries are `security definer` functions granted only to an operator role that
  the Data API does not expose; the team runs them and pastes the output into the pilot log.
  The architect decides the mechanics.
- Judges at the public URL use the same demo accounts (specs 003 and 005 "How it is
  demonstrated").

## How it is demonstrated
Not shown as a feature. The video's closing figures (2:45–3:00) come from AC-2 and AC-7, with n
stated. The disagreement scene (0:50–1:25) is recorded on demo accounts, and the certificate on
screen shows the "Demo data" banner if it is a demo certificate.
