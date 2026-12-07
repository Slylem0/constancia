# Usability test: Constancia pilot

> English reference version. Pablo reads the scenarios aloud from `usability-test.es.md`.
> Pseudonyms: P1 (worker), W1/W2 (witnesses), V1 (landlord or lender). Each session ≤ 20 min.
> Spec references are to `docs/specs/` (status: draft at time of writing; re-check AC numbers
> when specs are approved).

## How to run it

- **Their own phone, their own network.** The point is the real conditions: low-end Android,
  WhatsApp's in-app browser, their email app. Only use your phone where a task says "demo
  accounts".
- **Language:** the app must open in Spanish (es-CO). Any English or untranslated text on screen
  is a defect: write down the screen and the exact text (metric M8).
- **Read the scenario, then be quiet.** Don't name buttons or screens. The scenarios describe a
  goal, not the steps. Don't say "tap Confirm"; say "Mrs. X just paid you; leave it recorded".
- **Think aloud is optional.** Many people find it unnatural. Instead, watch, and ask afterwards:
  "What were you looking for there?".
- **Time with a stopwatch** from the moment you finish reading the scenario (or from the moment
  the link opens, for M3).
- **Assist levels.** If they're stuck for 30 s or ask for help, assist in this order and note the
  level reached:
  - **0** no help;
  - **1** "What would you try?";
  - **2** "Look at the top/bottom of the screen" (area, not button);
  - **3** you tell them what to tap or do it for them.
  Level 0 or 1 = success without assistance. Level 2 = success with assistance. Level 3 = fail.
- **Never put fake payments into the real history.** Tasks that need a disagreement or a
  correction use **demo accounts** (marked as demo) on a separate test phone, or are observed only
  if a real disagreement happens. A fake payment confirmed on a real account would end up on a
  real certificate.
- **Stop if they get upset or tired.** The test is the app, not the person. Say it out loud at the
  start: "If something is hard, the problem is the app, not you."

## Severity scale (use the same one in findings)

| Level | Meaning |
|---|---|
| **S1 Blocker** | The person cannot complete the task without level-3 help, or gives up |
| **S2 Major** | Completes only with level-2 help, or makes an error with consequences (wrong amount saved, confirms the wrong payment, shares the wrong thing) |
| **S3 Minor** | Completes alone but hesitates > 15 s, backtracks, or says they're confused |
| **S4 Cosmetic** | Notices or comments, no effect on completing |

---

## P1, worker

### Session P-1 (week 1, ~20 min): first use. Assistance allowed; M4 starts from the 2nd payment.

| Id | Scenario (read aloud) | Spec ACs | Success criterion | Observe |
|---|---|---|---|---|
| P-T1 | "Open this link and sign up with your email." (Send the app URL by WhatsApp.) | 001 AC-1, AC-3, AC-15, AC-16 | Account created; code entered within 10 min; authorization accepted; app in Spanish. ≤ 5 min, assist ≤ 1 | Switching between WhatsApp, browser and email app; does she find the code email; does she read the authorization or skip it; does the session survive leaving the WhatsApp browser |
| P-T2 | "Invite [W1's first name] so she can confirm what she pays you, and send it to her on WhatsApp." | 001 AC-4, AC-11 | Invitation with a recognisable display name sent by WhatsApp to the right contact; she can see it as pending. ≤ 3 min, assist ≤ 1 | What display name she types (full name, nickname, "Señora del martes"); hesitation at the share step; does she understand the link expires in 7 days |
| P-T3 | "[W1] paid you today. Leave it recorded and ask her to confirm." (Real payment only; skip if none today.) | 002 AC-1, AC-5, AC-8, AC-14 | Payment saved with correct amount, date and method; confirmation link shared with W1. ≤ 2 min | Amount entry (dots, zeros, "$"); date picker; method labels; does she understand "Declared" vs "Confirmed" |

### Session P-2 (week 1–2, at the 2nd real payment, ~10 min, can be by video call)

| Id | Scenario | Spec ACs | Success criterion | Observe |
|---|---|---|---|---|
| P-T4 | "You just got paid. Do what you'd normally do now." (Don't mention the app.) | 002 AC-1, AC-8 · **M4** | Records the payment and shares the link **with no assistance (level 0–1)** in ≤ 60 s from opening the app | Does she open the app at all without prompting; does she remember how to sign in; time |
| P-T5 | "Tell me which of your payments are already confirmed and which aren't." | 002 AC-10 | Correctly says the status of each payment. ≤ 60 s | Does she understand the three statuses in Spanish |

### Session P-3 (week 3, after spec 005 is deployed, ~15 min)

| Id | Scenario | Spec ACs | Success criterion | Observe |
|---|---|---|---|---|
| P-T6 | "Imagine you're going to see an apartment tomorrow. Prepare something to show the landlord with your payments since December, with both households, valid for a month." | 005 AC-1, AC-5, AC-14 | Certificate issued with the right period, both witnesses and 30-day validity. ≤ 3 min, assist ≤ 1 | Period selection; does she understand validity; does she understand the link is shown only once; what she thinks the landlord will see |
| P-T7 | "Send it to [V1 / to me] on WhatsApp, and also get a version you could print." | 005 AC-5, AC-6 | QR or link shared; printable version opened in Spanish | Does she find the QR; does she notice the short code |
| P-T8 | "You sent it to the wrong person. Make sure they can't open it anymore." | 005 AC-7, AC-8 | Certificate revoked; she can say it's revoked in "My certificates" | Open the old link together afterwards; it must say "revoked". Does she understand what happened (should show "revoked") |

### Demo accounts only (any session, ~5 min)

| Id | Scenario | Spec ACs | Success criterion | Observe |
|---|---|---|---|---|
| P-T9 | (On the test phone, demo worker account, where the demo witness proposed a different amount.) "One of the households says the amount was different. Look at what happened and sort it out." | 003 AC-7, AC-10 | Finds the proposed version, understands it's different from hers, and confirms it (or says why not). Can say which amount counts | Does she understand version 1 is still visible but no longer counts; words she uses for it |

## W1 / W2, witnesses

### Session W-1 (week 1, at their first real confirmation, ~15 min, in person or video call)

| Id | Scenario | Spec ACs | Success criterion | Observe |
|---|---|---|---|---|
| W-T1 | "P1 sent you a message on WhatsApp. Do what it asks." (The invitation from P-T2.) | 001 AC-5, AC-8, AC-3, AC-16 | Signs in with the email code in the same tab, accepts the authorization and the link. ≤ 4 min, assist ≤ 1 | Code email in Spanish; does the session survive the WhatsApp browser; reaction to the text "This is not a contract"; reaction to their display name; any worry about leaving a trace (write it verbatim) |
| W-T2 | "P1 sent you another link about today's payment. Do what it asks." | 003 AC-1, AC-2 · **M3** | Confirms the right payment. Stopwatch from link opening to confirmation; target median ≤ 30 s | Do they check the amount and date before confirming; do they understand what they confirmed |
| W-T3 | (Demo accounts on the test phone.) "Look at this payment. The amount is not what you paid: you paid less. Sort it out." | 003 AC-5, AC-6 | Uses "Doesn't match" and enters the right amount; can say that the payment is now waiting for the worker. ≤ 60 s | Do they look for "Doesn't match" or try to edit the number directly; do they confuse it with "I don't recognise this payment" |
| W-T4 (if time) | "Find the payments you have confirmed for P1." | 003 AC-10, 001 AC-9 | Finds them | Do they see only their own payments (they should never see other households) |

M3 in the real flow (unobserved confirmations): see `pilot-plan.md`, metric M3.

## V1, landlord or lender

### Session V-1 (week 3, ~20 min total with the interview; certificate issued by P1 in P-T6)

Before the session: P1 issues a certificate (with her consent to show it to V1) and you print it.
Run `interview-guide.es.md` Guide V first, then these tasks, then the M6 question.

| Id | Scenario | Spec ACs | Success criterion | Observe |
|---|---|---|---|---|
| V-T1 | Hand over the printed certificate. "A person who wants to rent from you brought you this. Have a look, however you'd normally do it." | 006 AC-1, AC-2, AC-9, AC-12 | Opens the link or scans the QR with their phone; page opens in Spanish; no horizontal scroll | How they open it (camera, QR app, typing); where they look first; do they read the "what this means / what it doesn't" box |
| V-T2 | Start the stopwatch when the page loads. Ask, one after the other: (1) "How many months does it cover?" (2) "How many payments were confirmed by both sides?" (3) "Is there anything this does *not* guarantee?" | 006 AC-1, AC-2 · **M5** | 3 of 3 correct in ≤ 60 s total. Q3 counts as correct if they mention any of: identity not verified, origin of money not verified, two people could agree to lie | Write every answer verbatim; note the second at which each was answered |
| V-T3 | "How would you know this paper hasn't been altered?" (If they don't find it, after 60 s, assist level 2: "the code on the paper".) | 006 AC-3, AC-4 | Compares the short code on paper with the screen and sees "Matches the paper" | Do they understand the code; trust words they use |
| V-T4 (if time) | Open a revoked or expired demo certificate. "And what about this one?" | 006 AC-5, AC-6 | Says it's no longer valid and why | Do they trust it less or more overall after seeing this |

Then ask M6 exactly as written in the interview guide.

## Checklist per session

- [ ] Consent signed; boxes checked (audio / screen).
- [ ] Phone charged; app URL tested that day; demo accounts ready (if needed).
- [ ] Stopwatch and this sheet printed.
- [ ] After: log row filled (`pilot-plan.md` §4.2); untranslated strings noted (M8).
