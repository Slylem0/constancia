---
id: 018
title: Ask for a payment history
status: draft
author: Codex
date: 2026-12-26
---

# Ask for a payment history

## Problem and scope

A landlord knows the time span they need. A worker needs to see the actual sheet before deciding whether to hand it over. Make the question portable without creating a relationship, inbox, identity claim or delivery receipt. Leave the ledger, verification, deletion and withdrawal rules of specs 004–006 and ADRs 001–003 intact.

## Acceptance criteria

- **AC-1** Given /ask, when the visitor edits From and To (default six complete calendar months, shortcuts 3/6/12) and picks 1, 3 or 7 days, then the written question and separate Bogotá deadline update beside the sentence. The local link and QR reproduce that note exactly.
- **AC-2** Given a fragment, when malformed, oversized, obsolete, more than five minutes ahead, expired or outside the calendar rules below, then reject it including at consent. Given a valid link, when opened across a month boundary, then both dates stay fixed.
- **AC-3** Given a valid question, when opened then warn about sender identity, allow in-place email code sign-in and allow decline without recording or sending a decision.
- **AC-4** Given fictional mode, when narrowing either edge or removing a payer, then include only payments inside both inclusive dates and show the new total once. When opening the read-only result, then lead with the shared sheet, mark it fictional and offer another request.
- **AC-5** Given an authenticated worker, when dates or people change then discard the old preview immediately. Only allow a subset of the requested interval and deliberate consent on the latest prepared sheet. Issue its exact dates for seven days with references off and return a link for manual delivery.
- **AC-6** Given no confirmations, when preparation returns empty then offer available history separately and allow decline without widening the selection.

- **AC-7** Given a guest with unavailable sign-in, when the question arrives then the local trial is the primary action and remains accessible without an error banner.
- **AC-8** Given a preview, when tapping an edge month or using labelled date and payer controls, then trim along a tear line in under 400 ms after data arrives, instantly with reduced motion. Only the worker sees which people and months were omitted. Keep middle months contiguous.
- **AC-9** Given any handoff, when viewing a short link then the target and copied address are complete. Both languages support keyboard use and 360 px without horizontal scrolling.

## Design, privacy and failures

Use /share#v2.YYYYMMDD.YYYYMMDD.days.unixSeconds (exact ASCII, 34 characters including #, ten timestamp digits). Reject v1. Use real Gregorian dates from year 0001, start ≤ end ≤ today in America/Bogota. As in private.certificate_snapshot_base (20261209040000), end must precede the first of the start month plus twelve months. Use UTC for calendar arithmetic. The separate answer deadline is creation time plus whole 24-hour days, displayed to the minute in Bogotá. Browser time controls expiry. Anyone can recreate or forward a question. It grants no authority. Browser history and messaging apps can retain links. No request row, tracking ID, analytics event, redirect, anonymous RPC or new dependency. Ordinary page access logs can show the path. Only the worker sends a separate /v link. Its dates can reveal a shorter period.

Reuse SignIn with email codes on the same page. Redirect methods would need a strict validated /share destination in src/lib/sign-in-destination.ts and revalidation on return. For missing profiles send users home to finish setup. On failure allow retry. A lost issuance response may still consume quota so advise checking existing certificates. Use prepare_certificate on each selection and issue_certificate with its exact snapshot. Database ownership, canonical comparison and five-per-day limit still apply. Static pages, local QR and sample cost no extra services on Basic. Authenticated reads consume existing capacity.

## Demo

Open /ask, choose June 1 through November 30, 2026, open it, try Emily's fictional ledger through November 2026, drop one person and open the result. A separate read-only #sample2.YYYYMMDD.YYYYMMDD.people fragment reconstructs only public fixtures. This shows control of disclosure on one sheet, including on narrow phones, without an account or a simulated trust seal.
