# Constancia demo video: production script

- Runtime: **2:40** (limit 3:00). Format: 16:9, 1920×1080 export, 30 fps. Language: English.
- Voiceover: **348 words** (limit 380).
- Status: script for review by Pablo. Nothing has been recorded or published.
- Companion file: `shot-list.md` (what to capture, in which order, with which account).
- Sources: `README.md`, `docs/ops/demo.md`, `docs/product/prd.md` §8, `docs/legal/risks.md` §2,
  `src/i18n/en.json` (exact button and heading text), `tests/evals/letter/results/`.

## How to read this script

Every scene has a timecode, the exact screen, the voiceover (VO) and the on-screen caption (CAP).
The video must work with the sound off. Each scene's caption carries the point of the scene by
itself, and the full VO is also burned in as subtitles at the bottom of the frame. Captions are the
large text at the top or left of the frame. They are separate from the subtitles.

Screen names in this script are the exact labels in the English UI (`src/i18n/en.json`). The app
language stays English for the whole video.

## Rules that apply to every scene

1. **Only demo data is on screen.** Accounts: `Demo Worker`, `Demo Witness Alba`,
   `Demo Witness Luz`. Certificate: the judge demo certificate from `docs/ops/demo.md`, plus one
   certificate issued during the recording by `Demo Worker`. The signed-in app has no demo banner,
   so every signed-in clip carries a fixed caption in the corner: **"Demo accounts · demo data"**.
2. **No real people, no testimonials, no user numbers.** The caregiver in scenes S01 and S02 is an
   illustrative example drawn as a typographic card, with the caption "Illustrative example, not a
   real user". The persona is not shown as a photo, actor or voice.
3. **Words we never use** (`docs/legal/risks.md` §2): verified income, proof of income, income
   certificate, official, employer, salary, wage, certified, guaranteed, immutable, tamper-proof,
   patient. We also make no promise that a landlord or lender accepts the certificate. The product
   term is "payments confirmed by both parties".
4. **The sign-in screen is shown, the inbox is not.** Crop or blur the demo email address in every
   sign-in shot.
5. **Do not touch the database or the Amplify console on camera.** The console shows account ids.
6. Music: none in this draft. If Pablo wants music, it must be licensed (see open questions).

## Timeline

| Scene | Timecode | Length | What the viewer learns |
|---|---|---|---|
| S01 | 0:00–0:11 | 11 s | A caregiver with six years of work has no pay slips |
| S02 | 0:11–0:20 | 9 s | A landlord asks for documents she cannot give; the national informality figure |
| S03 | 0:20–0:28 | 8 s | Constancia is a payment record that two people agree on |
| S04 | 0:28–0:39 | 11 s | The worker records a payment; it is "declared" |
| S05 | 0:39–0:53 | 14 s | The person who paid confirms from their own account |
| S06 | 0:53–1:03 | 10 s | A wrong amount becomes a new version; the old one stays visible |
| S06D | 1:03–1:18 | 15 s | A dispute excludes the payment from totals |
| S07 | 1:18–1:32 | 14 s | The worker issues an expiring certificate |
| S08 | 1:32–1:50 | 18 s | Anyone verifies it at `/v` with no account |
| S09 | 1:50–2:05 | 15 s | The AI reference letter: the model writes words, code inserts every number |
| S10 | 2:05–2:25 | 20 s | How it is built on Amplify Gen 3 |
| S11 | 2:25–2:40 | 15 s | Honest limit, public URL |

---

## S01 · 0:00–0:11 · The person

- **Screen:** Still G1 (full frame, paper-colored background from `DESIGN.md`, slab serif headline).
  Headline text: "Six years of work. No pay slips." Under it, one line: "Bogotá · three households ·
  paid in cash and by Nequi". No app yet. Slow 3% push-in over 11 s.
- **VO:** A caregiver in Bogotá has looked after people in three households for six years. She is
  paid in cash and by Nequi, with no pay slips.
- **CAP:** "Six years of work. No pay slips." Small, bottom-left: "Illustrative example, not a real user."

## S02 · 0:11–0:20 · The moment of loss

- **Screen:** Still G2 replaces G1 with a hard cut. Text, one line each, appearing on the VO beats:
  "Landlord asks for: pay slips · bank statements · a co-debtor" then, struck through in muted red
  (`DESIGN.md` mismatch color): "She has none of them." At 0:16, cut to still G3, the figure
  "54.5%" in large type.
- **VO:** Now a landlord asks for pay slips, bank statements or a co-debtor. In Colombia, 54.5
  percent of employed people work informally.
- **CAP (G2):** "A landlord asks for pay slips, bank statements or a co-debtor."
  **CAP (G3):** "54.5% of employed people in Colombia work informally." Source line, small but
  readable: "DANE, GEIH, Jul–Sep 2026. National figure."

## S03 · 0:20–0:28 · The idea

- **Screen:** Live app, signed out, route `/` (landing), viewport 1280×720. Start on the hero
  ("Your payments, confirmed by the people who paid you."). At 0:24, smooth scroll to "How it works"
  so the three steps and their states ("Declared", "Confirmed by both parties", "Matches the record")
  are on screen.
- **VO:** Constancia is a payment record that two people agree on: the person who was paid and the
  person who paid.
- **CAP:** "Constancia: payments confirmed by both parties." Bottom-right, fixed from this scene
  on: the wordmark "constancia".

## S04 · 0:28–0:39 · Record a payment

- **Screen:** Live app, route `/`, signed in as **Demo Worker**, viewport 1280×720, tab "My
  payments". Click "Record payment". Fill: Witness "Demo household Alba"; Amount `100000`;
  Currency COP; Payment date today; Payment method "Cash". Click "Save payment". The message
  "Payment recorded." appears and the payment shows the state "Declared". Click "Ask for
  confirmation" so the share link and the "Share on WhatsApp" button are visible for one second.
- **VO:** She records one hundred thousand pesos, in cash, and picks who paid. Until that person
  answers, the payment shows as declared.
- **CAP:** "She records a payment." Then, when the state appears: "Declared: not yet confirmed."
  Corner caption: "Demo accounts · demo data".

## S05 · 0:39–0:53 · The person who paid confirms

- **Screen:** Two clips.
  1. 0:39–0:49, viewport 390×844 (phone), route `/confirm#p=<payment id>` opened from the link
     in S04, signed out first. The screen reads "Sign in with your email to open the payment."
     Show the email and "6-digit code" fields (address blurred), then the signed-in payment screen
     titled "Review payment": "Version 1", "Recorded by Worker", amount, date. Hold on the two
     buttons "Confirm payment" and "Doesn't match". Tap "Confirm payment"; "Payment confirmed."
     appears with the state "Confirmed by both parties". Account: **Demo Witness Alba**.
  2. 0:49–0:53, viewport 1280×720, `Demo Worker` tab "My payments": the same payment now reads
     "Confirmed by both parties".
- **VO:** The person who paid opens the link and signs in with their own email. They check the
  amount and date, and tap Confirm. Now it shows as confirmed by both parties.
- **CAP:** "The person who paid confirms, from their own account." Then: "Confirmed by both parties."
  Corner caption: "Demo accounts · demo data".

## S06 · 0:53–1:03 · A correction is a new version

- **Screen:** Live app, route `/`, signed in as **Demo Worker**, viewport 1280×720, tab "My
  payments". Open the demo payment from Demo Witness Alba dated Nov 14, 2026 (the seeded corrected
  payment, COP 110,000 in its current version). Scroll to "Version history": Version 1 is labelled
  "Replaced", Version 2 "Confirmed by both parties". Zoom on the two rows. No new data is created
  in this scene.
- **VO:** If the amount is wrong, a correction becomes a new version. The old one stays visible but
  stops counting, and both people confirm again.
- **CAP:** "A correction is a new version. Both people confirm it again." Corner caption: "Demo
  accounts · demo data".

## S06D · 1:03–1:18 · Dispute (2026-12-20 edit)

- **Screen:** Alba reports a separate COP 80,000 payment. Cut to the resulting certificate breakdown.
- **VO:** The person who paid can also disagree. Here they report a payment of eighty thousand pesos they don’t recognise. The certificate lists the dispute and leaves that amount out of the monthly totals.
- **CAP:** "A different payment: COP 80,000." Then "Disputed. Excluded from confirmed totals."

## S07 · 1:18–1:32 · Issue a certificate

- **Screen:** Live app, route `/`, signed in as **Demo Worker**, viewport 1280×720. Tab
  "My certificates", click "Issue a certificate". Set From `Oct 10, 2026`, To today; tick both
  witnesses ("Demo household Alba", "Demo household Luz"); "Valid for" 30 days. Click "Preview
  certificate" ("Review before issuing"), then "Issue certificate". The "Certificate issued"
  screen shows the QR code, the link, "Share on WhatsApp" and "Print or save as PDF", and the line
  "this link is shown only once". Copy the link.
- **VO:** When a landlord asks, she picks a period and which witnesses to include, and issues a
  certificate that expires in thirty days. It shows monthly totals, and she can revoke it.
- **CAP:** "She chooses what to share, and for how long." Then: "Monthly totals. Expires in 30 days.
  Revocable." Corner caption: "Demo accounts · demo data".

## S08 · 1:32–1:50 · Anyone can verify it

- **Screen:** Live app, route `/v#t=<token of the certificate issued in S07>`, signed out (private
  window), viewport 390×844. The page loads: "Demo data: not a real person's payments", then
  "The content matches code ####-####-####-####". Slow scroll: "Period", "Payments per month"
  (Confirmed totals), "Witnesses (2)", then "What this means" and "What it doesn't mean". Do not
  cut the line "New account: created less than 30 days before its first confirmation" from the
  scroll; it is part of the product's honesty and it appears because the demo witnesses are new.
  At 1:45, type the code printed on the paper copy into "Code on the paper"; "Matches the paper"
  appears.
- **VO:** The landlord opens the link or scans the QR code. No account, no app. The browser recomputes the
  certificate's fingerprint and checks it against the record. The page also states its limits: it
  does not verify identity or where the money came from.
- **CAP:** "No account. No app." Then: "The browser recomputes the fingerprint." Then, on the
  "What it doesn't mean" box: "Supporting evidence. It says what it cannot prove." Bottom-right,
  small: "constancia.amplify.app/v".

## S09 · 1:50–2:05 · The reference letter

- **Screen:** Live app, route `/`, signed in as **Demo Worker**, viewport 1280×720, tab "My
  certificates", on the certificate issued in S07. Click "Write a letter". Letter language
  "English"; purpose "Rent". Click "Write a letter". The draft appears under "Draft: review before
  sharing". Highlight, in order: the written paragraphs; the block "Facts from my certificate" with
  its figures; the last line "Text written with AI (Amazon Nova Lite); every figure inserted from
  certificate ####-####-####-####". Click "I've read it and it's right"; the buttons "Copy letter",
  "Share" and "Print" become active.
- **VO:** Landlords may also want a letter. The model writes the words; code inserts every number
  from the certificate. She reads and approves the draft before sharing it, and a standard text
  covers any failure.
- **CAP:** "The model writes the words. Code inserts every number." Then: "She approves it before
  sharing." Corner caption: "Demo accounts · demo data".

## S10 · 2:05–2:25 (2026-12-20 edit) · How it is built on Amplify Gen 3

### S10a · 2:05–2:14

- **Screen:** Diagram G4, layer 1 builds on screen from left to right, one box per VO phrase:
  `Browser` → `Next.js on Amplify Gen 3 Basic` → `Data API (narrow grants)` → `Managed Postgres`
  with three labels inside the Postgres box: "Row-level security", "Writes only through database
  functions", "Hash-chained payment versions". Separate box under the browser: "Static /v page on
  the CDN → one anonymous certificate function".
- **VO:** Amplify Gen 3 hosts Constancia. Postgres enforces row-level security. Writes go through database functions. The public verifier runs from the CDN.
- **CAP:** "Amplify Gen 3 Basic: hosting, managed Postgres, auth, Data API." Then: "Verifier: static
  page, no sign-in."

### S10b · 2:14–2:25

- **Screen:** Diagram G4, layer 2 adds on the right: `Next.js server route` → `Amazon Bedrock · Nova
  Lite (pinned to one model ARN)`, with the labels "Scoped invocation policy", "Daily quota",
  "Budget alerts: USD 1 and USD 5", "Standard text if anything fails". At 2:18, cut to G5 with two rows from
  `tests/evals/letter/results/`:
  - "Prompt v2, live: 2 of 96 letters passed on the first try. AI kept off."
  - "Prompt v3, live: 96 of 96 passed on the first try. 0 unsafe letters accepted."
- **VO:** Bedrock uses one model. Only two of ninety-six letters passed initially. After a prompt and validator fix, all passed. No unsafe letters got through.
- **CAP (diagram):** "Bedrock: one pinned model, budget alerts at USD 1 and USD 5." **CAP (G5):**
  "Live eval: 2/96 → 96/96, 0 unsafe accepted." Small line: "Estimated cost: under USD 1 a month
  (estimate, not a measured bill)."

## S11 · 2:25–2:40 · Limit and URL

- **Screen:** 2:25–2:33, the live judge demo certificate (route `/v#t=<judge demo token from
  docs/ops/demo.md>`, viewport 1280×720, top of page with the "Demo data" banner), slowly
  pushing in. At 2:33, cross-dissolve to end card G6: the wordmark "constancia", the URL
  "constancia.amplify.app" in large type, and under it "Sample certificate · demo data · no
  account needed". Hold for 5 s.
- **VO:** We have not tested whether landlords accept it. That needs a real pilot. Try the sample
  certificate at constancia.amplify.app.
- **CAP:** "Landlord acceptance: not tested yet." Then, on G6: "constancia.amplify.app".

---

## Voiceover, clean read (for the narrator)

Read at 130 to 150 words per minute. Leave a short pause at each scene break.

S01: A caregiver in Bogotá has looked after people in three households for six years. She is paid in cash and by Nequi, with no pay slips.

S02: Now a landlord asks for pay slips, bank statements or a co-debtor. In Colombia, 54.5 percent of employed people work informally.

S03: Constancia is a payment record that two people agree on: the person who was paid and the person who paid.

S04: She records one hundred thousand pesos, in cash, and picks who paid. Until that person answers, the payment shows as declared.

S05: The person who paid opens the link and signs in with their own email. They check the amount and date, and tap Confirm. Now it shows as confirmed by both parties.

S06: If the amount is wrong, a correction becomes a new version. The old one stays visible but stops counting, and both people confirm again.

S06D: The person who paid can also disagree. Here they report a payment of eighty thousand pesos they don’t recognise. The certificate lists the dispute and leaves that amount out of the monthly totals.

S07: When a landlord asks, she picks a period and which witnesses to include, and issues a certificate that expires in thirty days. It shows monthly totals, and she can revoke it.

S08: The landlord opens the link or scans the QR code. No account, no app. The browser recomputes the certificate's fingerprint and checks it against the record. The page also states its limits: it does not verify identity or where the money came from.

S09: Landlords may also want a letter. The model writes the words; code inserts every number from the certificate. She reads and approves the draft before sharing it, and a standard text covers any failure.

S10: Amplify Gen 3 hosts Constancia. Postgres enforces row-level security. Writes go through database functions. The public verifier runs from the CDN. Bedrock uses one model. Only two of ninety-six letters passed initially. After a prompt and validator fix, all passed. No unsafe letters got through.

S11: We have not tested whether landlords accept it. That needs a real pilot. Try the sample certificate at constancia.amplify.app.

## Voiceover word count

Total: **348 words** (limit 380), spoken over 160 s of video: about 130 words per minute across the whole video, with the busiest scene at about 2.5 words per second. Counted with whitespace splitting on the clean read above; figures such as "54.5" and "96" count as one word each.

| Scene | Words | Seconds on screen | Words per second |
|---|---:|---:|---:|
| S01 | 26 | 11 | 2.4 |
| S02 | 21 | 9 | 2.3 |
| S03 | 20 | 8 | 2.5 |
| S04 | 21 | 11 | 1.9 |
| S05 | 31 | 14 | 2.2 |
| S06 | 24 | 10 | 2.4 |
| S06D | 33 | 15 | 2.2 |
| S07 | 31 | 14 | 2.2 |
| S08 | 43 | 18 | 2.4 |
| S09 | 34 | 15 | 2.3 |
| S10 | 45 | 20 | 2.2 |
| S11 | 19 | 15 | 1.3 |
| **Total** | **348** | **160** | **2.2** |


## Claims check (each claim and where it comes from)

| Claim in the video | Source | Limit kept |
|---|---|---|
| 54.5% of employed people in Colombia were informal, Jul–Sep 2026 | README Problem (DANE, GEIH bulletin, p. 4) | Said as a national figure; the caption names the source; it is not presented as a count of denied renters |
| Landlords ask for pay slips, bank statements or a co-debtor | README Problem (desk research) | Worded as what a landlord "asks for" in the example, not as a statistic |
| Only the version both parties confirmed counts; a correction needs the other party again | README Solution; spec 003; S06 uses the seeded demo payment | Shown on demo data |
| Certificate: expiring, revocable, monthly totals, QR link; verifier needs no account and sees no single payment | README Solution; `en.json` `certificate.*`, `verifier.*` | "Monthly totals", not "income" |
| The browser recomputes the fingerprint | `src/lib/verifier/load.ts`, `integrity.ts` (SHA-256 compared with the stored digest) | Called "fingerprint", the product term in `DESIGN.md` |
| The page does not verify identity or the origin of the money | `verifier.limits` string | Quoted in meaning, not rephrased into a promise |
| The model writes words; code inserts every figure; the worker reviews; standard text on failure | README; spec 008; `letter.provenanceAI` | The letter is a draft the worker approves |
| Amplify Gen 3 Basic, managed Postgres, RLS, writes through RPCs, static `/v` | README "How it uses AWS Amplify Gen 3" | No Lambda or EventBridge claim |
| Bedrock Nova Lite pinned to one model, budget alerts at USD 1 and USD 5 | README; ADR-002 | The quota is an application limit, not a billing hard stop; the video does not call it one |
| Live eval 2/96 then 96/96, 0 unsafe accepted | `tests/evals/letter/results/live-2026-12-09.prompt.v2…json` (`first_try` 2) and `…v3…json` (`first_try` 96, `unsafe_accepted` 0) | The v2 run also had 1 unsafe letter accepted; the video says "2 of 96" and "we kept AI off" and does not hide the failure |
| Cost under USD 1 a month | README Operating cost (≈ USD 0.75 model spend at 300 letters, quota-capped) | Labelled "estimate, not a measured bill" |
| Landlord acceptance not tested | README, PRD | Said in S11 |

No claim of verified income, official status, acceptance by landlords or lenders, user counts,
pilot results or testimonials appears in this script. A search for the forbidden terms of
`src/lib/verifier/forbidden-terms.json` in the VO and captions finds only the words "accept" and
"accepted", used in "We have not tested whether landlords accept it", "Landlord acceptance: not
tested yet" and "no unsafe letter accepted".

## Antislop check (run on this script's own text)

- No "seamless", "game-changer", "revolutionary", "powerful", "robust", "leverage", "delve".
- No "not X but Y" constructions, no rhetorical questions, no staged reveals in the VO.
- No rule-of-three filler. Lists of three appear only where the source has three items (pay slips,
  bank statements, co-debtor).
- No run of staccato fragments. The shortest VO sentence is "No account, no app.", used once.
- Numbers come from the repo and are written as they appear in the result files.
- One term per concept: "certificate", "witness", "confirmed by both parties", "fingerprint".

## Open questions for Pablo

1. **Voice.** Your own voice, or a synthetic voice? The script is written for 130 to 150 words per
   minute. (Required decision before editing.)
2. **Music.** None in this draft. Licensed music needs your approval.
3. **Recording on production adds data.** S04 to S09 create one payment, one confirmation, one
   certificate and one letter on the production demo accounts. The judge demo certificate is a
   frozen snapshot and does not change. Payments cannot be deleted. Accept this, or record on a
   `preview` environment seeded with `scripts/seed-demo.mjs`? On preview, the URL bar shows a
   different domain.
4. **Demo inbox access.** Each signed-in clip needs a 6-digit email code from the three demo inboxes
   (`+constancia-demo`). Who has access to them on recording day?
5. **Letter quota.** Each worker gets 3 model calls a day (spec 008 AC-16). Two takes of S09 fit;
   a third leaves no spare. Rehearse the letter only on local, where AI is off.
6. **S01–S02 visuals.** Typographic cards only, with no person on screen. If you want a hand, a
   phone or a stock clip, it needs a license and your approval. No real person appears without
   written consent (`docs/legal/risks.md` R13).
7. **Demo dates.** The seeded payment dates (Oct 20, Nov 14, Dec 9, 2026) and the 90-day demo
   certificate (expires March 9, 2027) are derived from `private.seed_pilot_demo` and checked against the live certificate on Dec 10, 2026. If the seed is
   re-run or the certificate expires before recording, the S06 payment date and S11 screen change.
8. **"New account" flag in S08.** It shows because the demo witnesses are new accounts. The script
   keeps it on screen. Confirm you want it kept; removing it would be a cut, not a fix.
9. **Article and video URL.** The README still holds `<VIDEO_URL>`; this script does not change it.
