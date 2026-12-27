---
id: 017
title: The app around the month
status: draft
author: ux-designer
date: 2026-12-25
---

# The app around the month

English screen amounts follow [025](025-sample-currency.md). Spanish examples and the public database certificate retain COP.

Draft. The prototype on branch `app-next` exists so that this can be decided by trying it.

## Problem

We ran the signed-in app against an in-memory backend with 18 payments, six clients and three months,
and looked at every screen at 390 and 1280 px in English and Spanish. What makes it feel unfinished:

1. **The home screen is a pile.** On a phone, 18 payments are 18 identical cards, about 2,000 px. There
   is no month and no total. A payment waiting for Emily (Karen changed an amount) looks exactly
   like one waiting for Karen: both say "Declared".
2. **The payer has no product.** Margaret has three payments waiting and seven confirmed. Her home says
   that payments reach her "through a link" and offers "Invite a client". The query only asks for
   payments where the user is the worker, although the database already lets both parties read them.
3. **One tap per payment, forever.** A month of daily work needs a link, a load and a tap for each payment.
4. **Dead ends.** After accepting an invitation there is one link home, to an empty page. "Disputed"
   comes with no next step. An invitation that expired five days ago still says "Pending". A client who
   left leaves payments that say "Declared" forever, with no reason.
5. **It blinks.** Opening or answering a payment replaces the phone screen with "Loading…", and every
   refresh disables every button.
6. **The frame shows its seams.** The fourth tab is cut off at 390 px, "Sign out" closes every screen,
   and the desktop home is a filter table with a form's worth of empty space beside it.

## User and context

- **Emily Carter, the worker.** One hand, a cheap phone, between two houses. In three seconds she wants to
  know what is confirmed, who owes her an answer, and what waits for her.
- **Margaret Collins, who pays.** She opens Constancia once or twice a month. She wants to see what she paid,
  recognise it, and be done, without agreeing to something she did not read.
- Some people are both: Karen Hughes cleans for one house and pays someone else.

## Scope

- In scope — the month page for both parties, reviewing a month, first steps, clients with their
  invitation states, unhappy paths, loading and offline behavior, the phone and desktop frame, small
  additions to the record form, and slots for the one-sentence entry and the signed certificate.
- Out of scope — everything in PRD §7: care data, hours, free-text notes or reasons, moving money,
  scores and averages, notifications, real time. Also: certificate and letter screens, `/demo`, `/v`,
  the landing, any migration, and storing payments on the device for offline use.

## Acceptance criteria

### The month

- **AC-1** — Given payments in several months, when a party opens the app, then they see one month (the
  current one) with its name as a heading, and one tab per month that has payments, newest first.
- **AC-2** — Given a month with confirmed and declared payments, when it is shown, then the confirmed
  total and the declared total are two separate figures on two separate pieces of paper, each with its
  payment count. No figure adds them. Different currencies are never added together.
- **AC-3** — Given a disputed payment, when the month is shown, then it is in neither total and the page
  says how many payments are in disagreement.
- **AC-4** — Given a payment, when it is listed, then its section says whose turn it is: *waits for you*
  (the other party wrote the current version, or it is disputed and the worker can correct it),
  *waits for someone else*, *can't be confirmed any more* (declared on a closed connection), or *confirmed*.
- **AC-5** — Given something waits for the user in a month that isn't open, when the tabs are shown,
  then that tab carries a mark with a text equivalent.
- **AC-6** — Given the calendar of the open month, when the user activates a day with payments, then
  focus moves to the first payment of that day. When a worker with an active client activates an empty
  day that isn't in the future, then the record form opens with that date. Future days aren't controls.

### Who pays

- **AC-7** — Given a user who is only a payer, when they open the app, then they see the payments of the
  people they pay, by month, and never the invitation to record payments as the main action. Their
  sections are named for paying (AC-29).
- **AC-8** — Given a user who is both, when they open the app, then a two-option switch separates
  "I get paid" from "I pay". Totals of the two sides are never shown together.
- **AC-9** — Given declared payments that wait for the payer, when they tap "Review", then they see all
  of them at once, each with amount, date, method and who recorded it, and **nothing is ticked**.
- **AC-10** — Given the review, when the payer ticks some and confirms, then the app sends one
  `respond_to_version` per ticked payment with the version id and hash **shown on that row**, one after
  another. Payments left unticked aren't sent. The button says how many and how much per currency.
- **AC-11** — Given a payment changed after the review was opened, when it is sent, then the server
  rejects it, the row shows the old and the new values, comes back unticked, and the rest continue. The
  new version is only sent if the payer ticks it.
- **AC-12** — Given a row in the review, when the payer corrects it or says they don't recognise it,
  then only that payment is affected and the row says what happens next.
- **AC-13** — Given the connection drops while sending, when it fails, then sending stops, every row says
  whether it was confirmed, got no answer or was not sent, and unanswered and unsent rows stay ticked so that one tap retries them.
- **AC-14** — Given a payer who answered one payment from a link, when others wait, then the app says how
  many and links to them.

### First five minutes

- **AC-15** — Given a worker without a confirmed payment, when they open the app on any size, then four
  steps (invite, they accept, record, they confirm) show which are done and offer only the next one.
- **AC-16** — Given a payer who just accepted an invitation, when it succeeds, then the page says what
  happens next and leads to their view, whose empty state explains itself.
- **AC-17** — Given a first confirmed payment and no certificate, when the worker opens the app, then the
  place reserved for the certificate offers to issue one.

### Unhappy paths

- **AC-18** — Given a disputed payment, when either party opens it, then the page says what it means and
  what they can do.
- **AC-19** — Given a declared payment recorded three or more days ago, when the worker sees it, then the
  group says for how many days there has been no answer, offers to ask again, and says that until then
  it doesn't count as confirmed.
- **AC-20** — Given an invitation, when the worker opens "My clients", then it says until when the link
  works; after that it says it expired and offers a new one with the name filled in.
- **AC-21** — Given a client who left, when the worker sees the month or the client, then declared
  payments are under "can't be confirmed any more", confirmed payments stay confirmed, and the way
  forward is to invite again.
- **AC-22** — Given no connection, when the user is on any screen, then a fixed strip says so without
  moving the page, and what was loaded stays readable.
- **AC-23** — Given a payment whose save got no answer, when the worker saves the same payment again,
  then the app first checks the list and, if it was saved, opens it instead of recording it twice.

### Speed and frame

- **AC-24** — Given a payment in the list, when it is tapped, then it opens at once from what is loaded
  and refreshes behind. A response always uses the version on screen; if that is old, the server refuses.
- **AC-25** — Given a refresh, when it runs, then navigation stays usable and an older answer never
  replaces a newer one. Loading a page shows sheets with the shape of the month, not a line of text.
- **AC-26** — Given 360 px, when the app is shown, then all of the user's sections fit in a bar at the bottom
  edge, and nothing scrolls sideways. "Sign out" is in Profile.
- **AC-27** — Given 1024 px or more, when the month is shown, then the month and its calendar sit side by
  side; from 1200 px, opening a payment puts it in the calendar's place without moving the list.
- **AC-28** — Given a keyboard or a screen reader, when any of these screens is used, then every action is
  reachable, focus follows what opened (in the side pane it stays on the line, so the list can be read
  down) and returns to that line on closing, and axe finds no violation. Reduced motion removes the one
  animation (the copy sliding out on confirmation).

### Names and length (round 2)

- **AC-29** — Given a user who is only a payer, when navigation is shown on any size, then it has three
  sections, "What you paid", "Who you pay" and "Profile", and neither it nor those pages mention clients
  or certificates. A user who is paid, new, or both keeps all four. Until the connections have loaded,
  only Payments and Profile are offered, so nobody sees a section that later disappears.
- **AC-30** — Given a phone and a month with five or more confirmed payments, when it is shown, then the
  first three are listed, followed by one button that says how many there are in all. Payments that wait
  for the user or someone else, or that can't be confirmed any more, are never folded. Opening the list moves focus
  to the first line that appeared, and coming back from a payment that was folded finds its line.
- **AC-31** — Given a phone, when the month is shown, then a "Calendar" button sits beside or just below
  the month's name, and both totals still fit on the first screen at 360 × 800. The calendar opens under the
  totals. Choosing a day whose payment is folded opens the list and goes to that payment.

## Design and technical notes

**The object.** The month is a page of the receipt book. Months are index tabs along its top edge. The
confirmed total is a sheet with its carbon copy behind; the declared one is a loose dashed stub. Earlier
months are stitched on the left, like bound pages. That is only a look: a bound month can still be
corrected, and the interface never calls it "closed" or "final". There is no page-turn animation.

**Why it isn't a dashboard.** No chart, trend, average or comparison between months. The only figures are
sums of payments printed on the same page.

**Who you pay.** This section could not simply go: it is where a payer leaves a connection (spec 001
AC-13). It keeps that and drops the invitation. Someone who only pays can still start getting paid from
the question under their month; once they invite somebody, all four sections appear.

**What folds.** Only confirmed payments, because nobody has to do anything about them. The confirmed
total above always counts all of them. The certificate offer follows the folded list. With four
confirmed payments nothing folds, since a button would take the place of a single line.

**No batch RPC.** The review calls the existing `respond_to_version` once per payment. One call per
version keeps "each confirmation names the exact version seen" true in the database, not only in the
screen, and a refused payment doesn't undo the others. Repeating the same answer to the same version is
harmless on the server, so a retry is safe. A month has about 4 to 25 payments; one by one that takes a
few seconds, with progress on each row. A batch RPC becomes worth it with hundreds of payments. It would
then take `[{version_id, seen_hash}]`, return one result per item, and never accept a month or a range.

**Reading.** Payer payments come from the same table, filtered by `link.witness_id`; RLS already allows
it. The query lives in `src/components/app/payer-payments.ts` because this brief could not edit
`src/lib/api`. On approval it moves into `Api` next to `payments()`.

**Invitation expiry** isn't in the link row. The server sets it to creation plus seven days, so the
screen derives it. If that period changes in SQL, `invitationDays` must change with it.

**Slots.** `src/components/app/slots.tsx` holds `EntrySlot` (receives the clients and a function that
fills the record form; it can never save) and `CertificateSlot`. Specs for those features replace the
bodies.

**Privacy.** The payer sees only payments on their own connections, which RLS already enforces and which
their links already showed them. A person who is both never sees the two sides mixed. Nothing is stored
on the device: a reload without connection shows no payments. WhatsApp links carry neither amount, date
nor name (spec 002 AC-8).

**Abuse.** Reviewing faster also makes it easier to confirm without reading. So nothing starts ticked,
the review shows each amount and date, and the button repeats the count and the sum. "Tick all" exists
because a month of equal payments is the normal case, and it only ticks rows that are on screen. The
existing limits (60 versions per user per day, 5 invitations per day) apply to corrections and invitations.

**Cost.** Zero. One more read when a payer opens the app; no new service, dependency, or migration.

**Pilot measurement.** Spec 010 records when a payer opens a single payment. The review does not record
that event, because a list isn't one opened payment. If the pilot is still measuring, decide first.

**Failures.** Refused version: AC-11. Connection lost: AC-13, AC-22, AC-23. Connection closed while
reviewing: the row says that it can't be confirmed any more. Refresh fails after a successful answer: the
app shows no old state as if it were current; it offers to load again.

### Existing tests that change on purpose

Listed with reasons in "Test changes" at the end of this file.

## Demo

Two phones. Emily's shows December: USD 210 confirmed, USD 520 without confirmation, three
payments waiting for Margaret. Emily corrects one while Margaret is reviewing. Margaret ticks all three
and confirms: two go green, and the third stops and shows what changed.

Try it: `node tests/e2e/app-next/try.mjs`, then open `http://localhost:3978` and choose a person.

## Test changes

No assertion about versions, confirmation or privacy was removed or loosened.

| Test | Change | Reason |
|---|---|---|
| `components.test.ts`, "a payer who only confirms…" | Renders `MonthPage` instead of the removed `PaymentList` | AC-7, AC-16. The rule is the same: a payer is never told to find a client first |
| `core.spec.ts`, 001 AC-10 to AC-13 | Reads the state by its word on both sizes; the pending link in the fixture is created today | AC-20. The state is followed by a sentence instead of "Active · date", and a link from 2024 is now shown as expired |
| `core.spec.ts`, 001 AC-14 | Looks for the amount in the payment's line | AC-2. The same amount is also in the month's total |
| `core.spec.ts`, 001 AC-22 and "a Google attempt stays in its tab" | On a phone, opens Profile before signing out | AC-26 |
| `core.spec.ts`, 001 AC-29 cookie mode | The payer's heading is "What you paid" | AC-7 |
| `core.spec.ts`, 002 AC-8 | The link name is matched exactly | AC-19. On a desktop the list beside the detail has its own "Ask for confirmation, (name)" |
| `desktop-ux.spec.ts`, sidebar and list | Month, totals and sections instead of the table and its filters | AC-1 to AC-4 |
| `desktop-ux.spec.ts`, keyboard | Waits for the month's list instead of the table; the filters are gone from its name | AC-4 |
| `desktop-ux.spec.ts`, new user | Four steps instead of three; no lines instead of no table | AC-15 |
| `walkthrough.spec.ts`, steps 4 and 7 | After accepting, "Go to my page" leads to "What you paid"; the confirmed payment is checked by its amount in the confirmed total | AC-7, AC-16, AC-2. The total's heading is always on the page, so looking only for the heading would prove nothing |
| `month.spec.ts`, AC-4, AC-6 and AC-26/27 (written in round 1) | On a phone, opens the confirmed list before counting it and the calendar before using it; the calendar's position is measured only on a wide screen | AC-30, AC-31. The counts and what each day does are the same |

One label also changes: a payment someone disputed offers "Correct amount or date" to
the person who recorded it, instead of "Ask for a correction".
