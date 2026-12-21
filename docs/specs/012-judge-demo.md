---
id: 012
title: Try both sides of a payment
status: approved
author: product-manager
date: 2026-12-20
---

# Try both sides of a payment

Revision 2026-12-21 — AC-7 deferred. Preserve actual account dates and computed flags.

## Problem

In the December 20 live walkthrough, a signed-out judge could inspect five payments over
two months for “Demo Worker”. Both clients had new accounts. Seeing how two people agree
on a payment or how a letter gets its figures required signing up. The [mock review](../team/judging/2026-12-20.md)
also found little public evidence of the authenticated workflow.

## User and context

A judge arriving from the submission wants to try Marisol's side, respond as Doña Luz,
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
  then Marisol's worker home opens without login. Every tour screen identifies the
  role, fictional data and local simulation and offers Exit. Given a signed-in user,
  when they open /, then their normal home remains unchanged.
- **AC-2** — Given Marisol's fixed COP 100,000 payment to record with Doña Luz,
  when the judge records it and requests confirmation, then it is pending with only
  Marisol's confirmation. When they switch to Doña Luz, review the same date, method
  and amount, confirm twice and return to Marisol, then exactly one payment changes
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
  months, then Marisol has 20 confirmed COP payments distributed 3/4/3/3/4/3,
  ten each with Alba and Doña Luz. Each final amount is COP 100,000, for COP 2,000,000
  total. The signed-out verifier shows matching monthly counts and sums, two clients,
  zero pending and zero unresolved disputes. Verifier and print carry the 010 AC-12
  banner and digest-bound demo marker. The paper code matches under 006.
- **AC-6** — Given one of those 20 payments, when the judge opens its tour history,
  then they see Marisol's COP 110,000 entry, Doña Luz's “Doesn't match” correction
  to COP 100,000 and Marisol's confirmation of v2 in order. Assert the same sequence
  in the seeded ledger. Only v2 counts once (003 AC-5–7). This is a resolved amount
  disagreement, distinct from the unrecognized-payment action in 003 AC-8.
- **AC-7** (deferred 2026-12-21: would need synthetic account dates) — Given synthetic account creation dates 30 days (Alba) and 29 days
  (Doña Luz) before each first confirmation on the link, when issued and verified,
  then only Doña Luz has the new-account flag (005 AC-16). Compute it normally from
  demo-only dates. Never override the flag or alter real account timestamps.
- **AC-8** — Given the active demo snapshot, when a judge opens “View sample letter”
  from either end of the exercise, then they see the same stored landlord draft for
  that locale, labelled pre-generated, with 008 AC-11 disclosures, matching digest,
  short code and demo provenance. For validated Nova Lite output explain “AI wrote
  the words, code inserted every number.” Compare every figure with the frozen
  snapshot using 008 formatting. No private letter lookup or regenerate control.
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
