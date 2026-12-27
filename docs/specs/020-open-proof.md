---
id: 020
title: Independent certificate checks
status: draft
author: Codex
date: 2026-12-26
---

# Independent certificate checks

## Problem
A recipient should be able to check a copy even if Constancia disappears.

## User and context
A landlord checks a paper offline. A developer can repeat the check in another language.

## Scope
Document both v1 forms and provide a portable checker and examples. No production key
exists yet, so only samples verify. No signing, hosting changes or live status lookup.

## Acceptance criteria
- **AC-1** Given the format alone, when implementing v1, then both signed messages,
  limits, trust and rejection rules can be reconstructed and checked against examples.
- **AC-2** Given one file or QR address, when running the standalone Node 22+ script,
  then it reads locally, reports a plain verdict and returns the documented exit code.
- **AC-3** Given fictional vectors, when checking each at the same instant with the
  same pins, then both implementations agree with expected outcomes including spec 015
  AC-12–17 and 24 where applicable to verification.
- **AC-4** Given /check, when following the format link, then a static English and
  Spanish guide explains integrity, sample status, revocation, identity and payment limits.

## Design and technical notes
Keep spec 015 and ADR-006 unchanged. Static downloads cost no additional service.
Independent decoding makes portability testable and a one-edit demo makes integrity visible.

## Demo
Download the checker and its sample from /format, disconnect, check, change a name and repeat.
