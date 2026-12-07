# Pilot plan: Constancia (Colombia, 14 Dec 2026 – 10 Jan 2027)

- Owner: Pablo (runs every session). Prepared by: `user-researcher`. Date: 2026-12-07.
- Sources: `docs/product/prd.md` §5 (metrics M1–M8), §8 (video), §10 (risks);
  `docs/team/roadmap.md`; specs 001–006.
- Participants (pseudonyms only, here and everywhere in the repo):
  - **P1**: worker, caregiver with several client households.
  - **W1, W2**: two client households, acting as witnesses.
  - **V1**: a landlord or lender (someone who actually decides rentals or loans).
- Field materials: `consent.es.md`, `interview-guide.es.md`, `usability-test.es.md`.
  English versions are the repo reference.

## 1. Principles

1. **Consent before anything is recorded**, per person, in person, read aloud. Nobody is
   contacted for the pilot by an agent; only Pablo.
2. **Pablo asks W1, W2 and V1 himself**, with P1's agreement. P1 must not have to ask the families
   who pay her for a favour (persona fear: "upsetting the families who pay her").
3. **Real history stays real.** Only real payments go into P1's real account. Disagreement and
   correction scenes use demo accounts, clearly marked.
4. **No identifiable data in the repo.** Pseudonyms only. No names, phone numbers, emails,
   neighbourhoods or exact amounts. Signed consents, audio and video live outside the repo.
5. **Report what happens, including a "no".** If V1 would not accept the certificate (M6), that
   is the finding we publish.

## 2. Week-by-week plan

The app's own roadmap drives what can be tested when: core (accounts, payments, confirmations) is
due in week 1; certificate and verifier page in week 2; feature freeze on **3 Jan**. Feedback that
should change the product must reach the team **by 31 Dec**.

| Week | Dates | Pablo does | App must have (from roadmap) | Output |
|---|---|---|---|---|
| 0 | 8–13 Dec | Fill `[FILL]` fields in the consent and print. Ask P1, then W1, W2, V1 (in that order). Consent sessions. **Baseline interviews** with P1, W1, W2 (Guides A and W; no app needed). Check each has working email on their phone (A6, W-6). Confirm P1's shift calendar Dec–Jan with both households (holidays, travel). | Nothing | 3–4 consents (V1 can sign in week 3); findings round 0 (baseline); go/no-go per participant |
| 1 | 14–20 Dec | As soon as the core is deployed: **Session P-1** (sign-up, invite W1 and W2, first payment). **Session W-1** with each witness at their first confirmation. From then on P1 records every real payment the same day. Log every payment (§4.1). Session P-2 at the 2nd payment (M4). | Spec 001, 002, 003 deployed, es-CO complete | Findings round 1 (by 21 Dec); first M1/M2 data |
| 2 | 21–27 Dec | Keep logging. One short check-in with P1 (5 min, no test): any payment she didn't record, and why. Prepare demo accounts for P-T9 and W-T3. Confirm V1 date. | Spec 005, 006 deployed (roadmap week 2) | Mid-pilot M1/M2 count shared with the team (26–27 Dec) |
| 3 | 28 Dec – 3 Jan | **Session P-3** (issue, share, print, revoke). **Session V-1** (interview + verifier test + M6) on **29–30 Dec** at the latest, so the result can still change the product before the 3 Jan freeze. P-T9/W-T3 on demo accounts if not done yet. | Certificate printable in Spanish; verifier page in es-CO | Findings round 2 (by 31 Dec) with M5, M6 |
| 4 | 4–10 Jan | Closing interviews (P1, W1, W2). Final count M1–M4, M8. Video recording **only** of what each person opted in to; show each person their clip before it's used. Final findings by **10 Jan**. | Frozen | Findings round 3 (final); evidence pack for video and article (§5) |

Contingencies:
- **Fewer than 8 real payments likely by 27 Dec** (holidays, a household travels): do not
  backfill invented payments. P1 may record real past payments from December with their real
  date; count and report them separately ("recorded after the fact") from payments recorded the
  same day.
- **A witness withdraws:** past confirmations stay (spec 001 AC-10); report M2 on the remaining
  witness and say so.
- **No V1 available by 30 Dec:** run V-1 as late as 6 Jan for M5/M6 evidence only (no product
  change possible) and say in the article that the landlord saw it after freeze.
- **App not deployed on 14 Dec:** keep to baseline interviews; the pilot start moves; tell the
  orchestrator the same day, since it eats into M1.

## 3. Metrics and how each is measured

| Id | Metric | Target | How Pablo measures it | Source of truth | Notes / gaps |
|---|---|---|---|---|---|
| M1 | Real payments recorded | ≥ 8 | Count rows in the payment log (§4.1), cross-checked with the database | Database count, requested from the team as a read-only query | Report same-day and after-the-fact separately |
| M2 | Confirmed by the witness within 48 h | ≥ 80 % | For each payment: witness confirmation time − `declarado_en` ≤ 48 h | Database timestamps (both are server time per specs 002 AC-11 and 003 AC-2) | Team must provide a read-only query; Pablo does not need database access |
| M3 | Witness time to confirm (from opening the link) | Median ≤ 30 s | Observed sessions: stopwatch (W-T2). Unobserved: UI events | UI events | **Gap:** no spec defines a "confirmation link opened" event. Until it exists, M3 = stopwatch only, with n stated. Raised to the team |
| M4 | Worker records a payment alone | Yes, from the 2nd payment | Task P-T4, assist level 0–1; plus closing interview C1–C2 | Observation | If level ≥ 2, repeat at the 3rd payment and report both |
| M5 | Landlord understands the certificate | 3 of 3 correct in ≤ 60 s | Task V-T2, stopwatch, verbatim answers | Observation (audio if authorised) | n = 1: report as "V1 answered x of 3 in y s", never as a percentage |
| M6 | Landlord would accept it as supporting evidence | Yes/no + reason, verbatim | The M6 question in Guide V, word for word | Notes + audio if authorised | Hypothetical by nature (no real application). Say so in the article |
| M7 | Corrections that keep earlier confirmations | 0 | Not measured in the field | Integrity tests, spec 004 | Pablo only notes if anyone sees a confirmed payment "lose" or "keep" confirmations unexpectedly |
| M8 | Participants complete their flow in Spanish with no untranslated string | 100 % | Every session: note any English or raw key on screen (screen + exact text) | Observation + CI i18n test (spec 001 AC-14) | Includes the code email (001 AC-16) and the printable certificate (005 AC-14) |

## 4. Log templates

Copy these into `docs/product/research/pilot/log.md` (new file, pseudonyms only) when the pilot
starts. **No amounts, names or phone numbers.** Use the app's internal payment id or a running
number.

### 4.1 Payment log (one row per real payment)

| # | Witness | Day paid | Recorded same day? | Recorded by P1 alone? (assist level) | Declared at (date time) | Confirmed at (date time) | Hours to confirm | M3 seconds (if observed) | Status today | Notes (no amounts) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 (example) | W1 | 2026-12-16 | yes | 2 (first time) | 2026-12-16 19:05 | 2026-12-16 21:40 | 2.6 | 24 | confirmed | |
| … | | | | | | | | | | |

### 4.2 Session log (one row per session)

| Date | Participant | Session (A, W, V, P-1, P-2, P-3, W-1, V-1, closing) | In person / video call | Minutes | Consent checked | Audio? | Screen recorded? | Tasks done (success / assisted / fail) | Untranslated strings seen (M8) | Findings file |
|---|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | | |

### 4.3 Consent register (no names)

| Participant | Date signed | Notes | Audio | Screen | Counts published | Face | Voice | Hands/screen only | Written quotes | Amounts visible | Named as (yes/no only) | Withdrawn (date) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P1 | | | | | | | | | | | | |
| W1 | | | | | | | | | | | | |
| W2 | | | | | | | | | | | | |
| V1 | | | | | | | | | | | | |

## 5. Evidence for the video and the article

Nothing below is used unless the consent register (§4.3) allows it for that person. Pablo decides
on every use of a real person's image, voice or data, and shows each person their clip before
publication.

| Evidence | For | Needed consent | How to capture | Fallback if not consented |
|---|---|---|---|---|
| Final M1, M2 (and M3 with n) | Video 2:45–3:00, article | "Counts published" (all) | Database query + log | None needed beyond counts consent |
| V1's M6 answer, verbatim (Spanish + English translation) | Video 2:45–3:00, article | V1: written quotes; voice/face if used on camera | Audio of V-1 session, transcribed the same day | Quote as text on screen, unnamed |
| V1 scanning the QR and the code matching the paper | Video 1:50–2:20 | V1: hands/screen or face | Phone screen recording + a second camera on hands | Re-enact with an actor and label it "re-enactment" |
| P1 recording a real payment | Video 0:20–0:50 | P1: hands/screen; "amounts visible" if amounts show | Screen recording during a real payment | Blur amounts or use demo data and label it |
| W1/W2 confirming on their phone | Video 0:20–0:50 | W: hands/screen | Screen recording at W-T2 | Demo accounts, labelled |
| Disagreement and correction | Video 0:50–1:25 | Demo accounts only | Demo phones | Same (never real history) |
| P1 quote on the problem (e.g., from A3) | Video 0:00–0:20, article opening | P1: written quote; voice/face if on camera | Baseline interview audio | Text on screen, unnamed |
| Baseline facts (how P1 proved income before; what V1 asked for in the past) | Article | Written quotes | Findings round 0 | Paraphrase without quoting |
| What didn't work, and what we changed because of it | Article ("what we learned") | None beyond notes consent (no identifiable detail) | Findings files, mapped to specs | — |

Honesty rules for the article and video (from PRD §10): if any scene uses demo data or actors, it
says so on screen; M6 is reported whatever the answer; n is stated next to every figure ("1
landlord", "2 households").

## 6. Open items for Pablo before the first session

1. Fill the `[FILL]` fields in the consent (contact, where recordings are stored).
2. Decide what "withdrawal" means inside the app (PRD §10 open question on deletion vs.
   append-only). The consent must say it before anyone signs.
3. Decide the display names P1 will give W1 and W2 in the app: they appear on certificates a
   landlord sees, and on screen if filmed.
4. Ask the team for: a read-only query for M1/M2; a "confirmation link opened" event for M3;
   demo accounts for P-T9 and W-T3.
