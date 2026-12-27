---
id: 016
title: Say a payment
status: draft
author: frontend-engineer
date: 2026-12-25
---

# Say a payment

## Problem and user
Emily uses voice notes on a small Android phone. Switching between four controls interrupts her recall of a payment. A sentence with visible evidence lets her check the reading in one pass.

## Scope
Local prototype only. English and Colombian Spanish, USD including cents and whole COP within spec 002 limits, one payment, optional browser speech. No new account flow, persistence, payment reference, free-text notes or changes to the live form.

## Acceptance criteria
- **AC-1** Given an English or Spanish sentence, when read, then propose a supported amount, existing payer ID, date and method with each original matching phrase. Nequi and Daviplata both mean wallet.
- **AC-2** Given missing, conflicting or invalid data, when read, then leave those fields empty, including two amounts and duplicate payer names.
- **AC-3** Given a Bogotá clock, when reading relative or named dates, then use the most recent weekday through today, assume the current year for month and day, and reject impossible or future dates.
- **AC-4** Given a guest at /say, when reading by keyboard at 360px with reduced motion, then focus a large sentence with underlined editable phrases and attached meanings. Offer inline questions for gaps. Show a draft receipt only when all four values are valid. Discard all words on leaving review or restarting.
- **AC-5** Given browser speech support, when the user taps after a visible disclosure, then use the selected language and allow cancellation or typing after failure. Show speech before typing with an adjacent privacy line, a listening indicator and interim words when available. Hide the control without support.
- **AC-6** Given 150 development sentences including the former reserve and 30 probes, when scoring them separately from 40 fresh prelabelled sentences, then report exact matches, wrong proposals and correct abstentions per field. Target zero wrong amounts.
- **AC-7** Given a debt, promise, offer, loan, outgoing or denied payment, when read, then explain the issue and propose no fields. For any other input require affirmative evidence of receipt before proposing money. A standalone price is insufficient.
- **AC-8** Given receipt evidence, when reading compound numbers through 20 million, then handle descending scales in either language, distinguish work durations from money, and abstain on competing amounts. Resolve antier, anoche and hace dos días in Bogotá. Accept a unique short payer name.
- **AC-9** Given a guest, when choosing one of four examples, then open the complete, missing, conflicting or debt review directly.

## Design, privacy and failure
Follow specs 007 and 008 by constraining suggestions and treating text as untrusted. Bound input to 300 characters, render evidence as plain text, hold the sentence only in volatile review state and clear it on restart or departure. Never pass the sentence to the save flow. Never log, persist or send text or audio through the app. Browser speech may send audio to its provider. Keyboard entry works offline after load. No AWS calls, model, new dependency or incremental service cost. A finite grammar favors gaps over guessing and cannot establish who actually paid.

## Integration after approval
Mount SentenceInput and Review with active links as ID/name pairs. After the worker accepts the review, pass only the four edited values into the usual payment flow. Clear the local draft on exit. Use amountMinor for the selected currency and revalidate the date against profile time zone and link authorization through the ordinary manual save path. Keep evidence out of the payload.

## Demo
Open /say, switch to Spanish and choose one of the four examples. Edit an underlined amount or answer an inline question. The two-amount example asks for clarification. The debt example explains why no values were filled.

## Round two measurements

The development set has the original 120 labels, including the retired reserve, followed by the 30 probes. Each row now contains sentence, whole COP, December day, method and payer. Empty cells mean abstain. The clock is 2026-12-25 in Bogotá. All four fields matched on all 30 probes. Keeping original labels makes the cost of requiring evidence visible. Many earlier examples specified an amount without saying the speaker received it. Exact counts include correct abstentions. Wrong counts exclude omissions.

| Development field | Exact / 150 | Wrong | Correctly empty | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Amount | 111 | 0 | 71 | 39 |
| Date | 150 | 0 | 87 | 0 |
| Method | 150 | 0 | 109 | 0 |
| Payer | 150 | 0 | 85 | 0 |

The new reserve contains 20 sentences per language. Its first and only run was part of npm run check. Original fixture SHA-256 was `5db3f25c3bbf94d9736824b94abc17ec94192cc0a41f6ab4530c9d0b5eb23c37`.

| Reserved field | First run exact / 40 | Wrong | Correctly empty | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Amount | 39 | 0 | 19 | 1 |
| Date | 40 | 0 | 26 | 0 |
| Method | 37 | 0 | 24 | 3 |
| Payer | 37 | 3 | 21 | 0 |

Rows 16, 36 and 38 were missing one delimiter each. The scorer read the payer code as a method and compared the payer with an undefined label. This compromises the method and payer scores above. The published table keeps the raw results. The fixture now includes those three delimiters and the scorer validates each row. No rerun or parser changes after opening the reserve. The synthetic data cannot estimate real-world recognition accuracy. Use new independent examples for future blind evaluation.

### Orchestrator review after round two
33 further unseen sentences exposed four misreadings, now fixed test first: a bare "cien" became 100 pesos, gifts, repayments and errand money counted as pay, "me canceló" was not understood, and a day worked was proposed as the day paid. Amounts below 1,000 pesos are left for the worker to fill in. Amount results above are unchanged, with 0 wrong. Two date labels are now deliberate omissions ("por el aseo del martes" and "The quote for Friday"). The labels were not edited and the reserve is no longer blind.

## Round one measurements (historical)
In the first evaluation, each pipe-separated row paired one es-CO sentence with one English sentence and shared labels for pesos, December day, method and payer (a and l are the original payer IDs). The fixture clock is December 25, 2026 in Bogotá and December 26 in UTC. Empty labels mean abstain. Exact matches include correct abstentions. A wrong proposal is a nonempty value that differs from the label.

| Field | Development exact / 80 | Wrong | Correctly empty | Reserved exact / 40 on first run | Wrong | Correctly empty |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Amount | 73 | 0 | 38 | 38 | 0 | 20 |
| Date | 80 | 0 | 50 | 40 | 0 | 20 |
| Method | 80 | 0 | 58 | 40 | 0 | 30 |
| Payer | 80 | 0 | 50 | 40 | 0 | 24 |

The first run on reserved data used the stricter vocabulary filter (68/80 development amounts). Subsequent fixes for the browser test with incidental text and the calendar unit tests brought the reserved amount result to 40/40, still with 20 correct abstentions. This second run is a regression check. Use fresh independent examples for a new blind estimate. These synthetic pairs do not measure speech recognition or real-world accuracy.

The local grammar trades coverage for visible gaps. It supports selected word scales and slang, literal payer names ignoring case and accents, and named months. It cannot resolve all negations, roles in multi-person sentences or uncommon number constructions. The review is essential. Before integration, test on real devices with consenting speakers using fictional payments.

## Revision 2026-12-27 — Payment entry

- AC-10. Workers with active links see “Say it or type a sentence” beside screenshot entry. Manual entry remains available.
- AC-11. Review shows the original evidence and matches only the worker’s active links. A shared name prompts a choice. Dates follow the profile time zone.
- AC-12. Accepting a review fills payer, amount, date and method without submitting. The usual save validates and sends or queues the payment under spec 019.
- AC-13. Save, cancel, sign-out and account changes discard the sentence. Keep it out of requests, queued payments, persistent storage, URLs and logs.
- AC-14. Show the dictation disclosure before listening. Typing works without recognition. For currencies other than COP and USD explain the limitation and leave the amount for manual entry.
- AC-15. Guests retain the existing /say practice flow.
