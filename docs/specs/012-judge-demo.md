---
id: 012
title: Try both sides of a payment
status: approved
author: product-manager
date: 2026-12-20
---

# Try both sides of a payment

English screen amounts follow [025](025-sample-currency.md). Spanish examples and the public database certificate retain COP.

Revision 2026-12-21 — AC-7 deferred. Preserve actual account dates and computed flags.

Revision 2026-12-22 — AC-12 added (Pablo approved, pending-decisions 2026-12-21 item 1): a local
"Doesn't match" replay on the exercise payment. It follows 003 AC-5–7 as they are: Margaret's corrected
amount is version 2, counting as her confirmation, and only Emily's confirmation of version 2 makes it
count. AC-3 and AC-4 still hold.

Revision 2026-12-22 b — AC-13 to AC-16 added from the [December 22 mock review](../team/judging/2026-12-22.md)
(ranks 1, 3, 5 and 8). They change wording, emphasis and one derived panel; no new behaviour in the ledger,
no request and no storage. AC-8's ending is refined by AC-14.

Revision 2026-12-22 c — [spec 013](013-payment-reference.md), effective once 013 is approved: one static line on Margaret's review screen mentions payment references (013 AC-30); no fixture, reducer, seed or sample change.

Revision 2026-12-23 — AC-17 and AC-18 approved by the orchestrator 2026-12-23 from judging 2026-12-22b
(ranks 4 and 9). The optional local replay makes the version rule testable and keeps the landlord story
separate from December without adding backend work.

## Problem

In the December 20 live walkthrough, a signed-out judge could inspect five payments over
two months for “Emily Carter”. Both clients had new accounts. Seeing how two people agree
on a payment or how a letter gets its figures required signing up. The [mock review](../team/judging/2026-12-20.md)
also found little public evidence of the authenticated workflow.

## User and context

A judge arriving from the submission wants to try Emily's side, respond as Margaret,
then see what a landlord can check. This illustrates a use case. Only real participants
can supply pilot evidence about usefulness or acceptance.

## Scope

Recommend a guided simulation inside the signed-in app layout, a real public verifier
link for a richer synthetic history, and a saved landlord letter in each language.
No visitor credentials, live role impersonation, editable data, uploads, invitations,
outbound messages, certificate issuance by visitors or new tracking.

Extend 011 AC-1 with a primary demo action and retain AC-2's direct sample link and
secondary sign-in. Keep AC-7's October illustration separate from the six-month sample.
Tighten 010 AC-13's fixture and replace its shared-account walkthrough guidance with
role simulation. Keep 010 AC-10–12 and all real auth, ledger, verifier and letter
permissions unchanged. The public letter is a curated synthetic example only.

## Design and technical notes

### Effort and risk

Relative implementation effort includes tests and bilingual review. Bold rows are recommended.

| Decision and option | Effort | Risk and consequence |
|---|---|---|
| Entry A · Shared read-only session | Medium | High. Shared credentials or sessions expose a reusable identity. RLS must deny writes and letter generation. Confirmation still needs simulation. |
| Entry B · Private workspace per visitor, 24 h expiry | High | High. Real confirmations require two isolated identities per visit, cross-workspace RLS tests, abuse limits and reliable deletion under ADR-003. Expiry alone cannot cap signup bursts or model spend. |
| **Entry C · Guided static fixtures** | Medium | Low. Local role changes work during backend pauses. Screens can drift, so compare transitions with 003. This cannot demonstrate live authorization. |
| History A · Keep the current seed | Low | Medium. Preserves links but leaves both age warnings and little monthly context. |
| **History B · Version the six-month seed** | Medium | Medium. Requires controlled synthetic dates, a new snapshot and coordinated link checks. |
| Letter A · Standard template only | Low | Low. Safe fallback, but judges miss Nova Lite's contribution. |
| **Letter B · Publish reviewed, pre-generated examples** | Medium | Low. Requires provenance checks and replacement when the sample changes. |

ADR-001/002 put Basic at 100 BCU-hours and 5 vCPU-hours monthly with no firewall
rate limits. C uses static delivery and adds no backend work per tour. Only opening
the existing verifier needs a live lookup. Under the project's Law 1581 safeguards,
collect no visitor details or behavioral events. Keep team inboxes private. Avoid new
identities and retention obligations. Bedrock is separately metered. Reuse approved
outputs where available. If generation would add spend, use the template pending approval.

| Choice | Impact | Amplify execution | Communication | Originality |
|---|---|---|---|---|
| Entry C | Removes signup friction | Keeps Basic auth isolated | Labels each role and simulation | Lets one judge experience both perspectives |
| History B | Shows recurring payments | Exercises the real ledger and verifier | Makes age warnings comparable | Shows how disagreement is resolved |
| Letter B | Gives a landlord readable context | Reuses 008 validation and quotas | Traces figures to the sample | Separates model prose from deterministic facts |

## Acceptance criteria

- **AC-1** — Given a signed-out visitor at /, when they select “Try the demo” once,
  then Emily's worker home opens without login. Every tour screen identifies the
  role, fictional data and local simulation and offers Exit. Given a signed-in user,
  when they open /, then their normal home remains unchanged.
- **AC-2** — Given Emily's fixed USD 100 payment to record with Margaret,
  when the judge records it and requests confirmation, then it is pending with only
  Emily's confirmation. When they switch to Margaret, review the same date, method
  and amount, confirm twice and return to Emily, then exactly one payment changes
  to confirmed with two distinct roles. The worker alone cannot complete it.
- **AC-3** — Given two tabs, when one completes AC-2, then the other stays at its
  initial state. Reset, reload or exit and re-entry restore the initial state.
  The exercise is outside the issued period. Its result never changes the sample or letter.
- **AC-4** — Given blocked backend access and a network recorder, when a visitor
  completes the tour including the saved letter, then only static assets are requested.
  No auth session, persistent payment state, pilot events, quota use or visitor input
  is created. Given anonymous access after switching roles, when private ledger reads,
  confirmation writes or letter generation are attempted directly, then existing
  access checks still deny them. No demo credentials ship to the browser.
- **AC-5** — Given an isolated test seed, when issued for six consecutive complete
  months, then Emily has 20 confirmed COP payments distributed 3/4/3/3/4/3,
  ten each with Susan Mitchell and Margaret Collins. Each final amount is COP 100,000, for COP 2,000,000
  total. The signed-out verifier shows matching monthly counts and sums, two clients,
  zero pending and zero unresolved disputes. Verifier and print carry the 010 AC-12
  banner and digest-bound demo marker. The paper code matches under 006.
- **AC-6** — Given one of those 20 payments, when the judge opens its tour history,
  then they see Emily's USD 110 entry, Margaret's “Doesn't match” correction
  to USD 100 and Emily's confirmation of v2 in order. Assert the same sequence
  in the seeded ledger at COP 110,000 and COP 100,000. Only v2 counts once (003 AC-5–7). This is a resolved amount
  disagreement, distinct from the unrecognized-payment action in 003 AC-8.
- **AC-7** (deferred 2026-12-21: would need synthetic account dates) — Given synthetic account creation dates 30 days (Susan) and 29 days
  (Margaret) before each first confirmation on the link, when issued and verified,
  then only Margaret has the new-account flag (005 AC-16). Compute it normally from
  demo-only dates. Never override the flag or alter real account timestamps.
- **AC-8** — Given the active demo snapshot, when a judge opens “View sample letter”
  from either end of the exercise, then they see the same stored landlord draft for
  that locale, labelled pre-generated, with 008 AC-11 disclosures, matching digest,
  short code and demo provenance. For validated Nova Lite output explain “AI wrote
  the words, code inserted every number.” Compare every figure with the frozen
  snapshot using 008 formatting. No private letter lookup or regenerate control.
  With a live URL, prompt the visitor to check the six months a landlord would see. Show the
  sample link and the December exclusion above the letter. Otherwise offer reset or exit without
  a sample link.
- **AC-9** — Given sample preparation, when generating once per locale and digest,
  then use 008 validation, kill switch and quotas (3 per worker and 100 globally
  per day). Repeated builds reuse reviewed artifacts. If AI is unavailable or fails
  validation after the allowed retry, show the validated standard template labelled
  as such with no AI attribution. Given a missing or mismatched artifact, when opened,
  then use that template from the matching synthetic snapshot or show unavailable.
  Never substitute a real letter. Block publication as an AI demo until both AI
  examples pass review.
- **AC-10** — Given English default and es-CO at 360 px and desktop, when completing
  the journey, then all controls and notices use locale catalogues, no horizontal
  scrolling occurs, and 011 AC-5 accessibility and legal/risks.md §2 vocabulary
  checks pass. Preserve 006 AC-2 verbatim. Describe payments confirmed by both
  parties and explicitly identify the judge's actions as simulated.
- **AC-11** — Given the old fixture in a test environment, when upgrading and
  rerunning twice, then the same active 90-day sample URL is returned on reruns,
  no payments duplicate, earlier snapshots remain frozen and non-demo rows are
  identical. Reject non-demo identities before writes. Given an expired, withdrawn,
  revoked or unreachable sample, when opening the direct link, then retain 006
  failure behavior and never present the simulation as successful live verification.
- **AC-12** (new 2026-12-22) — Given the AC-2 exercise recorded and requested, when the judge on
  Margaret's phone chooses “Doesn't match” instead of Confirm, then the tour shows the fixed amount
  she actually paid (USD 90) and takes no typed input. When she sends it, then version 2 exists,
  authored by Margaret and counting as her confirmation; version 1 is marked replaced; the payment is
  declared and the phone states it does not count yet. When the judge switches to Emily, then her
  December list counts no confirmed payment, the payment says Margaret's amount does not match and
  that it counts only once she confirms version 2, and she is offered Confirm. When Emily confirms,
  then the payment is confirmed with version 2 only: December shows one confirmed payment of
  USD 90 and the history lists, in order, Emily recorded USD 100, Margaret chose
  “Doesn't match” and corrected it to USD 90, Emily confirmed version 2. Confirming again
  changes nothing. The guide leads through this path one step at a time and the AC-2 path (Confirm)
  stays available. The 20 sample payments, the letter and the live sample never change; Reset, reload
  or a second tab start from the initial state (AC-3); no request or storage is added (AC-4).
- **AC-13** (new 2026-12-22 b) — Every sentence on screen is true at the moment it is shown. Given a
  corrected payment whose current version is still declared, when its "What happened" history is shown on
  either phone, then the line beneath it reads “Neither version counts yet. {name} must confirm version 2.”
  naming the party who has not confirmed the current version. Only once both parties have confirmed the
  current version does it read “Only version 2 counts…”. The same rule applies to every notice, guide line
  and status on the dispute path: none states that a version counts before both parties confirmed it.
- **AC-14** (new 2026-12-22 b) — Given a live sample URL, when the tour reaches its last step, then the
  guide's one action is a filled “See a sample certificate” link that opens the live sample in a new tab,
  and no “Back to Constancia” action is shown; Exit stays in the bar as a secondary action. The letter
  screen keeps the December exclusion above the letter and does not repeat the same link beside the guide's.
  Given no sample URL, the last step keeps the offline text and the home action (reset or exit).
- **AC-15** (new 2026-12-22 b) — Given Margaret asked to confirm the exercise payment, when her review
  screen is shown, then the guide offers two labelled peer choices together, above the phone: “Confirm ·
  you paid USD 100” and “Try a correction · you paid USD 90”. The first confirms (AC-2); the second
  opens the “Doesn't match” screen (AC-12). The phone's own Confirm and “Doesn't match” buttons stay.
- **AC-16** (new 2026-12-22 b) — Given the dispute path (the exercise payment has a version 2), when the
  payment is shown on either phone, then a panel shows “December 2026 confirmed total” with the confirmed
  sum of that month computed from the tour state — USD 0 while version 2 is pending, USD 90 once
  Emily confirms it — and beneath it “June–November certificate unchanged: 20 payments, USD 2,000”,
  also computed from the tour state (the confirmed payments inside the sample period). No figure in this
  panel is written into the view.

- **AC-17** — The counted guide ends with “December is outside the sample. See what a landlord receives.”
  Use natural es-CO and keep the sample history guide distinct.
- **AC-18** — Once Emily confirms version 2, offer “Try confirming the old amount” as a secondary
  action beside the December total. Simulate the server rule locally, label the simulation, and focus
  a status explaining why version 1 (USD 100) is rejected. Only the agreed version counts.
  Keep December at USD 90 and link to the [server test](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/tests/db/core.test.ts#L232)
  in a new tab with noopener. Back and Reset clear the result. The tour can finish without the attempt.
  Check both locales by keyboard at 390 and 1280 px with AC-4 and AC-10 intact.

## Clarifications from the tour build (2026-12-21)

These clarify wording. They add no behavior. The tour is `/demo` (`src/app/demo/`, `src/components/demo/`,
`src/lib/demo/`).

- **Shared sample.** The tour follows the seed dates and counts. English uses the fictional USD scale from 025. The public database certificate keeps COP 2,000,000. The tour features worker Emily Carter, clients Susan Mitchell and
  Margaret Collins, June 1 to November 30, 2026, 20 confirmed USD 100 payments on the dates in
  `src/lib/demo/sample.ts`, clients alternating from Susan. Payment 2 (June 15, Margaret) was recorded at
  USD 110, corrected by Margaret to USD 100 (v2) and confirmed by Emily. The exercise is a separate
  USD 100 payment dated December 5, 2026, outside the period. It is never part of the sample or letter.
- **AC-2, "confirm twice".** Read as the idempotency rule of 003 AC-4. The tour shows one confirm button.
  The reducer tests dispatch the confirmation twice and assert one confirmation and one changed payment.
  Margaret sees the payment only after Emily has recorded it and asked her; before that her phone says
  there is nothing to review.
- **AC-3, storage.** The tour keeps its state in memory only. The one thing it reads or writes is the
  language the app already remembers (`constancia.locale`), written only when the visitor switches language
  here, so Exit returns to the landing in the same language. No cookie, session storage or database.
- **AC-4, requests.** The tour page is static. Its exit links are not prefetched. The optional live sample
  link opens in a new tab.
- **AC-6, history.** The tour opens June 15 and lists three entries in order: Emily recorded USD 110,
  Margaret chose "Doesn't match" and corrected it to USD 100, Emily confirmed version 2. A line says
  only version 2 counts, because both parties confirmed it (AC-13). The product's version history is also there.
- **AC-8 and AC-9, letter slot.** Until the seed has a digest and a reviewed AI letter exists, the tour
  shows the validated standard template from the sample figures, labelled "Standard text", with no AI
  attribution, no code and no digest. It says the letter belongs to the simulation. Its facts block omits
  issue and expiry dates and client account sign-up dates, which belong to the seeded certificate.
  `src/lib/demo/letter.ts` holds the slot: set `frozenSample` (digest and frozen content) and add reviewed
  letters per locale to `reviewedLetters`. A reviewed letter is used only when its locale and digest match
  and it passes the 008 validator. Otherwise the template from the same snapshot is shown.
- **Live sample certificate.** Since the production run of December 21, 2026 it holds the same six months
  as the tour, with COP 2,000,000 in the public certificate. The letter screen says so, and says the December exercise payment is not in it.

## Release and demo

**Pablo must explicitly authorize production re-seeding separately.** Neither draft
approval nor the December 9 seed authorization covers it. The [current runbook](../ops/demo.md)
reuses existing data. Test the upgrade locally first. Before switching public links,
check the new URL signed out, reconcile both letters and verify the landing, README
and runbook point to the same sample. Keep the existing link until checks pass.
On replacement or withdrawal retire associated public examples. No deployment here.

At the public landing, choose “Try the demo”, record, switch, confirm, then inspect
the corrected history and saved letter. Open “See a sample certificate” to check
the paper code live. In the under-three-minute video label the tour and use separate
signed-in demo accounts for footage claiming live two-party confirmation.
