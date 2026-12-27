---
id: 014
title: One payment on two screens
status: draft
author: backend-engineer and frontend-engineer
date: 2026-12-25
---

# One payment on two screens

## Problem and user
Judges cannot distinguish the simulated refusal in 012 from a database guarantee.
Let a visitor hold the other copy on their own phone and try the old amount.

## Scope and demo
Open /live on a reachable computer, create as Emily and scan as Margaret
(or type the code on /live or use another tab). Record a preset cash payment,
correct it on the phone, try the previous amount and confirm the new one.
One fictional payment only. The database keeps COP. Both phones display the host currency (025). No identities, ledger, certificates, free text,
money movement or integrity chain (004). Keep /demo independent.

## Acceptance criteria
- **AC-1** Given a fresh room, when a second browser redeems its fragment or typed code, then only the first redemption receives the witness role and the worker sees the join.
- **AC-2** Given two roles, when Emily records a preset, then Margaret sees it within about two seconds on a healthy connection and can confirm it once.
- **AC-3** Given a correction to the other preset, when Emily tries v1, then Postgres returns PT409 payment_changed, the UI explains it and v2 alone can count once.
- **AC-4** Given invalid credentials, wrong roles or unexpected amounts, when accessed anonymously, then writes fail and direct table access is denied.
- **AC-5** Given ten active rooms or a paused backend, when creation fails, then offer /demo. Given a room aged 30 minutes, when accessed then deny it and purge on heartbeat.
- **AC-6** Given a hidden or completed screen, when a polling interval passes, then issue no reads until visible and active again.

- **AC-7** Given a receipt, when connectivity drops, then retain the paper, announce reconnection, back off and automatically refresh. Only 401/403 ends access. Distinguish full rooms, expired invitations and network trouble.
- **AC-8** Given an active tab, when reloaded, then restore its role from sessionStorage and read the latest state. Clear credentials on completion or denied access.
- **AC-9** Given no join for three minutes or no successful change for five minutes after joining, when capacity is checked, then release the slot and deny late access. Reads never renew the deadline or lock the row.
- **AC-10** Given a correction, when both copies refresh, then strike the old amount on both. Show a failed stamp only on the actual refusal and stamp both on agreement. Show timed responses in order on wide screens.
- **AC-11** Given one visitor, when playing both sides, then use two role secrets and real requests side by side. On completion explain the result and offer replay, role reversal and the full tour.

## Approved anonymous RPC

On December 25, 2026 the product owner approved a third anonymous RPC, public.live_room, for this practice
room. Merging and publishing need a separate approval. tests/db/security.test.ts permits exactly
heartbeat, live_room and verify_certificate, so a fourth still fails. The new function
has an empty search_path, fixed operations, bounded preset amounts, hashed bearer
credentials and no account or ledger references. The private table has RLS and no
client grants. Anonymous callers can still consume capacity. Require security review
before release.

A security review on December 25, 2026 found no path to the ledger, accounts or certificates. It led to a
byte-counted 256-byte body limit in the proxy and to deleting finished and idle rows on creation. One
visitor can still fill all ten rooms, which only closes /live. Direct traffic can also exhaust the shared
API limit, as it already can through the other two anonymous RPCs. Kill switch:
`revoke execute on function public.live_room(text,text,integer) from anon`.
Check the proxy limit and per-visitor throttling on a preview before release.

## Design, privacy and failure
Reuse the certificate QR encoder, receipt stamps and language switch. Both languages
support keyboard use at 360px with reduced motion. Show connection failures with
a way back to the local tour. Back off from one to sixteen seconds and reconcile interrupted writes by reading before another decision. Never share the screen code
outside the pair. Exchange a single-use random 12 hex digit invitation for a
random UUID role secret. Store only SHA-256 hashes of UTF-8 strings. Clear
the fragment on entry. Pass the display currency in the fragment or a suffix on the typed code and remove it before calling the RPC (025). Use POST bodies and tab-scoped sessionStorage for role secrets, the pending invitation
and the observed refusal time. Never use localStorage for these. Storage denial
leaves memory-only play. Clear on completion or refusal of access. Check the server
deadline even on a deciding screen. Background tabs can defer cleanup until resumed.
Use database timestamps for changes and the PT409 error detail for refusal time.
A failed transaction cannot persist its own error. Only the requesting tab has that
entry. Replay starts a fresh invitation. Switching swaps the creator's role or
the order of the two papers in solo play.
A same-origin Next endpoint lets a phone reach a loopback backend via the computer.
Use trusted networks locally and HTTPS for any public trial.

The current-version check is embedded in account-bound SECURITY DEFINER functions.
Replacing both would touch trusted ledger paths. Implement the same rule separately
under a room row lock and test current, stale and repeated responses alongside
tests/db/core.test.ts (003). Show this distinction on screen. No ledger grants change.
Limit successful actions structurally to join, record, correct and confirm once each.
Serialize admission. Failed requests and reads still cost traffic. Code theft,
slot exhaustion and floods remain possible without platform rate limits.

## Cost (ADR-001 and ADR-002)
Only the waiting copy polls. At 1.5 seconds for the first 15 seconds of each
wait, ten rooms use at most 10 × 40 = 400 scheduled reads/min of 500, leaving
100 for writes, transitions, retries and other traffic. After 15 seconds use
3 seconds, after one minute use 6 seconds. Pause hidden tabs. Visibility changes,
bursts and duplicated tabs can exceed this estimate. An idle slot ends after
three minutes unpaired or five paired. Thirty minutes is the absolute limit.
At 100 isolated three-minute sessions/month budget 13,000 calls (120 reads
and ten other calls per pair) against 1M hosting requests plus assets, 13.4
of 100 BCU-hours including five idle minutes each and about 0.04 of 5 vCPU-hours
at an assumed 10 ms CPU per proxy call. USD 0. Continuous traffic can exhaust Basic.
