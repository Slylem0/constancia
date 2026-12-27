---
id: 015
title: Offline certificate check
status: draft
author: Codex, extended by the proof-real task
date: 2026-12-25
---

# Offline certificate check

## Problem and user
A recipient at a viewing may lose connectivity or find the Basic backend paused.
A digest alone cannot identify the issuer when both file and digest come from the sender.

## Scope
The experiment on /check stays as it is. AC-12 onwards adds the adversarial review
and a real export for certificates the signed-in worker already issued. PRD §7,
specs 004–006 and ADR-002 D3 reserve signing until the core flows are green.
Keep that gate, and review before the January 3 freeze.

Real export is **off by default**. It needs two separate acts by the owner: a
reviewed public key in the source and the matching secret on the server. Neither
exists in this repository. The existing link, withdrawal and deletion flows do
not change. See proposed ADR-006 and `docs/security/signed-certificate.md`.

Out of scope: a production key, revocation lists on the device, and signing demo accounts.

## Acceptance criteria
- **AC-1** Given a frozen certificate and UTC expiry, when the server signs, then the browser checks canonical content, expiry, version and key ID with a pinned Ed25519 key and rejects edits or unknown keys.
- **AC-2** Given the experiment, when loading or downloading its signed sample, then only fixed fictional data can match the temporary sample key and no signing service accepts input.
- **AC-3** Given a file, when selected, then check locally, reject malformed or oversized input and explain missing browser support.
- **AC-4** Given a match, when showing it, then distinguish sample and issuer, check expiry by device time, explain unknown revocation and offer the original online check.
- **AC-5** Given the signed sample, when amount, date or count changes in place, then verification fails and names each changed field against the original.
- **AC-6** Given a first visit with storage available, when ready and disconnected, then /check reloads and checks files using only cached static page assets and fictional data.
- **AC-7** Given a 360px viewport and reduced motion, when switching language and using the keyboard, then both languages work without horizontal scrolling.
- **AC-8** Given a frozen certificate, when issuing a binary summary, then bind version, key ID, full SHA-256 digest, period, issue day, count, exact currency totals and expiry under Ed25519. Reject unknown keys, malformed data and edits. The v1 header is 59 bytes including a signed 32-bit issue day at offset 55. Append the full worker name (AC-24). Allow at most 511 bytes (682 unpadded base64url characters). Print at least 0.4 mm per module including margins, starting at 35 mm wide.
- **AC-9** Given a camera fragment after a connected visit, when offline, then show the result first, with signed figures, comparison code and limits only after verification. Never include the online token.
- **AC-10** Given a bare visit, when editing the paper by keyboard or touch, then update its QR and announced seal immediately, display signed originals beside edits and restore the seal on undo. Keep both visible at 390 px and side by side at 1280 px.
- **AC-11** Given a visitor signing the displayed summary with a disposable browser key, when checked, then prove it matches that key and reject it against the pinned key, including on a second scan.

### Hardening
- **AC-12** Given a malformed, oversized, non-canonical or re-encoded file or fragment, or impossible dates, amounts, counts or currencies, when checked, then the result is invalid and no figure is shown.
- **AC-13** Given a key or signature used outside its role (sample as issuer, issuer as sample, another key ID, one format replayed as the other, another key type), when checked or signed, then it is refused.
- **AC-14** Given time that cannot be trusted, when checked, then only a complete UTC expiry is accepted, a device clock more than a day before the signed issue day in either format gives its own warning in place of a match, expiry applies at the exact instant, and a pinned key vouches for nothing expiring after its pinned end.
- **AC-15** Given a certificate the checker would reject (expired, over 64 KiB, unsupported currencies), when signing, then the server refuses.
- **AC-16** Given a saved offline copy, when the host fails or a new build is saved, then updates run serially, the last good checker opens until all replacement assets are saved, scripts of the replaced build are removed, and no fragment, query or other page is ever stored.
- **AC-17** Given a genuine signed file or QR, when it matches, then the file check shows what was signed, including the name, and the QR result shows the signed name and says it must be compared with the paper and an ID. When both signatures verify, compare the full recomputed content digest and exact expiry. Explicitly report agreement or replace both success seals with a mismatch warning. Keep clock and expiry warnings visible during comparison. If either signature cannot be verified, explain that comparison was impossible and suppress success seals. A new fragment clears any file result.

### Real certificates
- **AC-18** Given a signed-in worker, when exporting, then the server signs only the frozen snapshot it reads under that worker's own permissions, after checking it is active, its history is intact and its recomputed digest matches. Figures, dates and digests from the client are rejected, and a body over 1 KiB is dropped mid-stream, counted in bytes. Another person's certificate and a missing one give the same answer. Revoked, expired and withdrawn certificates are refused.
- **AC-19** Given no key, an unreadable key, a key of another type or a key whose public half is not pinned, when opening the app or calling the route, then the export is absent and the route refuses. It never falls back to the sample key. Neither the key nor any error about it is logged or returned. API responses carry Cache-Control: no-store.
- **AC-20** Given one account, when it exports more than 10 times in a Bogota day, then the server refuses. Nothing new is callable without an account. The unit is spent when the database hands over the snapshot. **Accepted:** if the server then answers 503 (the digest does not match, or the pin ends before the certificate expires) or 422, that unit is not returned. Refusals by the database itself (404, 409, 429) spend nothing.
- **AC-21** Given an active certificate, when exporting, then the worker first reads that a paper copy cannot be recalled and agrees explicitly. Only then does the paper with its QR appear, to print or save. It works in both languages, by keyboard and at 360 px, and turning the device neither loses the paper nor spends another export. Keep each certificate independently. Sign-out or a new login, even for the same account, clears papers and discards pending answers. Recheck on focus, visibility return, print and save. Token refresh and loss of connectivity preserve existing papers.
- **AC-22** Given any genuine non-sample result, when offline or online, then the checker says it cannot know about revocation and links to the online check.
- **AC-23** Given the owner, when creating, rotating or replacing a compromised key, then `docs/security/signed-certificate.md` gives steps a person can follow.
- **AC-24** Given any certificate, when its QR is signed, then the signature covers the complete worker name, never shortened, and the scan shows it. Another name, a broken length, invalid UTF-8, bidirectional controls, line breaks or a name with nothing visible is rejected; that worker is told to share the link instead. A longer name prints a larger code instead of a denser one. Before consent, the worker reads that the QR holds the name and totals and that a scanning phone may keep them. Pablo approved this on December 26, 2026.

## Design, privacy and abuse
Not returning the unit on a late 503 is deliberate. A refund needs a second database
function that lowers a limit, which is one more thing to abuse, and both causes repeat
on every retry, so a refund would allow unlimited attempts. The worker loses at most
that day's 10 exports, which could not have succeeded. The link still works.

Use Web Crypto, Node crypto and existing canonicalization. No runtime package, paid
service or recurring backend call. Limit files to 64 KiB, consume canonical JSON only,
never upload, persist or log file contents or include a bearer link. Copies can survive
revocation and deletion indefinitely. Require explicit consent before real export.
The server stores nothing about an export except the daily count, and logs only a
constant reason and status.
No identity, source, collusion or later status inference. A compromised app or issuer
can mislead recipients. Storage eviction requires another connected visit.

## Demo
Open /check, save the sample, disconnect, reload and change one figure.
The paper shows exactly what changed. This makes independent checking tangible,
keeps the interaction short, and preserves a useful fallback during outages.

The QR holds a public, copyable summary. Fragments stay out of HTTP requests but
can remain in camera and browser history. Never cache fragments or treat a paper
code match as a check of individual rows. Keep full files as a second
option. Show the experiment first without a fragment. Print only the fictional
paper and its current scannable code. Do not send visitor keys. Real data is signed
only through AC-18 to AC-21.
