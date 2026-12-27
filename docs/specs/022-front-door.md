---
id: 022
title: Help, status and changes
status: approved
author: frontend
date: 2026-12-26
---

# Help, status and changes

## Problem
A missing code or a stalled payment can look like a service outage.

## User and context
Workers, payers and certificate readers need answers on small phones before signing in.

## Scope
Public information only. No support intake, monitoring service or release promises.

## Acceptance criteria
- **AC-1** — Given no scripts, when searching Help, then words filter eight addressable answers covering email, silence, correction, signal, shared phones, deletion, revocation and proof limits. Empty results offer a reset.
- **AC-2** — Given an empty contact address, when reading Help, then no contact block appears.
- **AC-3** — Given repeated visits, when checking status, then server checks are shared for five minutes, timestamped and independent. Invalid or missing responses show uncertainty. Explain the eleven December failures.
- **AC-4** — Given Changes, when reading dated entries, then readers see the December 2026 start and published improvements and fixes traceable to main.
- **AC-5** — Given public footer, app menu or sitemap, when navigating, then all three pages are linked. Both languages pass axe and fit 360px with keyboard access.

## Design and technical notes
Use receipt sheets, native links and server rendering. Anonymous heartbeat and public scheduled runs only.

## Demo
Search for a wrong amount, open the answer directly, then check status and read the latest change.
