---
id: 021
title: Read aloud
status: implemented
author: Codex
date: 2026-12-26
---

# Read aloud

## Problem
People who read little need to check a payment before answering.

## User and context
Workers and payers on shared or offline phones need private instructions in English or Colombian Spanish.

## Scope
Signed-in payment decisions and certificate preparation. No recording, remote synthesis or storage.

## Acceptance criteria
- **AC-1** Given missing, remote or wrong-language voices, when the screen opens, show help alone until a matching local voice arrives.
- **AC-2** Given a month, detail, review, correction, phone queue or certificate preview, when asked, speak localized facts and actions including errors, distinguishing pending, disputed and confirmed payments.
- **AC-3** Given either language, when reading payments, say the parties, currency, amount and date in words using current screen data.
- **AC-4** Given a keyboard or touch at 360 px with reduced motion, when the user activates the single 48 px control, start or stop without live-region narration or autoplay.
- **AC-5** Given long speech, when a chunk finishes, continue sequentially. On errors, navigation, sign-out, hidden page, language or data changes stop and ignore late callbacks.

## Design and technical notes
Use the secondary button and local Web Speech voices only. No AWS cost or permission changes.

## Demo
Open a waiting payment, listen, change the correction amount and listen again before saving.
