---
id: 019
title: No signal
status: approved
author: Codex
date: 2026-12-26
---

# No signal

## Problem
A worker loses signal at payment time. Retrying a lost reply can double the ledger.

## User and context
A worker has opened Constancia online on a personal phone and has active payers.

## Scope
New payments only. No background service, offline ledger or new AWS spend.

## Acceptance criteria
- **AC-1** — Given an online or queued payment, when the same author retries its UUID concurrently or later, return one original ID and charge once. Reject changed fields. Other authors have independent keys. Preserve legacy calls, grants, RLS and chaining. When the browser refuses local storage, record directly while online and reuse the UUID after a lost reply, also when storage fails or recovers between attempts.
- **AC-2** — Given no signal, when submitted, show a separate waiting draft. No ledger row, total, certificate or export includes local data. Distinguish unknown delivery from unsent.
- **AC-3** — Given an offline restart, show only the last active account's IndexedDB drafts and payer labels/IDs. Store no session, history or response. A different account cannot view or send them. A network that reports itself online but never answers opens the same drafts, a refusal does not, and the app keeps checking for a connection.
- **AC-4** — Given drafts, warn before sign-out or deletion and offer send, discard or stay. Lock local access on session loss, retain drafts for the same account and erase payer names. Deletion purges everything on that phone, and on any phone whose session is still refused as deleted. Elsewhere a deleted account looks like an expired session, so drafts left for 30 days without that account signing in are erased at the next online session check. An answer that arrives after sign-out never brings back the previous person's screen. Sign-out works without signal, also when the app was opened without it: this phone locks at once, and any session the browser still holds ends on reconnecting, one tab at a time where the browser supports Web Locks and before the app starts another session. If the server does not answer in 7 seconds, say so and allow another try. While it is pending, no drafts open. If the phone cannot erase the names, say so.
- **AC-5** — Given two tabs, when open online or on manual send, serialize oldest first with the chosen dates. Keep rejected drafts with reasons and edit/discard for inactive links, date, quota, amount, reference and session failures after reauthentication. A request without a reply for 10 seconds counts as unknown and releases the drafts. A session check without a reply leaves the draft unsent.
- **AC-6** — Given an installed app, when opened offline, serve a complete anonymous shell and static assets only. Isolate builds and /check. Failed installs preserve the old build. Manifest includes maskable icons.
- **AC-7** — Given no connection, explain that confirmations, corrections and issuance need a connection. Support keyboard, status announcements, reduced motion and both locales at 360 px.

## Design and technical notes
Use the existing form and tokens, a /book worker scope and a private author/key mapping wrapping the existing RPC. Web Locks serialize dispatch. Every IndexedDB change reads and writes in one transaction, so browsers without Web Locks cannot lose a draft.

## Demo
Install, open online, turn on airplane mode, reopen, enter yesterday's payment and reconnect. Watch one waiting item become one ledger entry.
