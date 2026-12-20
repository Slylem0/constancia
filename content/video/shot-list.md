# Constancia demo video: shot list

Companion to `script.md`. This file lists every screen recording, still and diagram to produce,
with the route, account, viewport and the actions in order. Nothing in it has been recorded yet.

## Capture settings (all recordings)

| Setting | Value |
|---|---|
| Browser | Chromium, clean profile, no extensions, no bookmarks bar, zoom 100% |
| Desktop viewport | 1280×720, device scale factor 2 (capture at 2560×1440, downscale in the edit) |
| Phone viewport | 390×844, device scale factor 3, mobile user agent, touch emulation on |
| Frame rate | 30 fps. Pointer visible on desktop. On phone clips, show a tap marker |
| App language | English (default locale). Never switch language on camera |
| Base URL | `https://constancia.amplify.app` (production) |
| Audio | None. Voiceover is recorded separately |
| Pacing | Move slowly. Pause 1 s on every result. Cut the loading time in the edit, never the result |

Phone clips go inside a plain rounded frame in the edit. The frame is only a border around the
real recording, never a mockup of the app.

## Accounts and data (only these)

| Name in the app | Role in the video | Used in |
|---|---|---|
| `Demo Worker` | The person paid. Uses the link "Demo household Alba" and "Demo household Luz" | R02, R04, R05, R06, R07, R09 |
| `Demo Witness Alba` | The person who paid, shown as "Demo household Alba" | R03 |
| `Demo Witness Luz` | Second witness; appears only in the certificate | R06, R08 |

The three accounts are the ones created by `scripts/seed-demo.mjs` with the `+constancia-demo` team
inboxes (`docs/ops/demo.md`). The inbox addresses are not in the repository; the recorder needs
access to them for the 6-digit email code. **Crop or blur the email address in every sign-in shot.**

The judge demo certificate is the URL in `docs/ops/demo.md` (token after `#t=`). Use it only in
R10. All other certificate shots use the certificate issued in R06.

## Pre-flight (do before the first take)

1. Open the live app and the judge demo certificate. Confirm: banner "Demo data: not a real
   person's payments", period Oct 10, 2026 to Dec 9, 2026, three monthly rows (COP 100,000 /
   215,000 / 205,000), two witnesses, Disputed 1. If any value differs (the seed was re-run, or the
   certificate expired on March 9, 2027), update `script.md` S06 and S11 first.
2. Sign each demo account in once, in its own browser profile (A: Demo Worker, B: Demo Witness
   Alba), so the sessions exist. For R03 sign out of profile B again, because that clip starts
   signed out.
3. Check the daily limits for `Demo Worker`: 3 model letter calls a day (spec 008 AC-16), 5
   certificates a day (spec 005). Keep R08 to two takes at most.
4. Do a full dry run on local (`npm run dev`, then `node scripts/seed-demo.mjs local
   http://localhost:3000 <3 addresses>`) so the first production take is not the first rehearsal.
5. Close notifications, hide the OS clock and any tab titles that show private names.

## Screen recordings

Order of recording: R02 → R03 → R04 → R05 → R06 → R08 → R07 → R09 → R10 → R01. Each clip needs the
data of the one before it (payment, confirmation, certificate). R08 comes right after R06 and
before R07 so the model calls are not spent on anything else. The landing (R01) needs no setup and
goes last. Edit order follows the script.

### R01 · Landing · scene S03 · 0:20–0:28

- Route: `/`. Account: none (signed out). Viewport: 1280×720.
- Actions:
  1. Load the page. Hold 2 s on the hero: "Your payments, confirmed by the people who paid you."
     with the example receipt on the right.
  2. Scroll slowly to "How it works" until the three steps and their states ("Declared",
     "Confirmed by both parties", "Matches the record") are visible. Hold 2 s.
- Capture length: 12 s.
- Do not click "See a sample certificate" here; R10 covers the certificate.

### R02 · Record a payment · scene S04 · 0:28–0:39

- Route: `/`. Account: `Demo Worker`, already signed in. Viewport: 1280×720.
- Actions:
  1. Tab "My payments". Click "Record payment".
  2. Witness: "Demo household Alba". Amount: `100000`. Currency: COP. Payment date: today.
     Payment method: "Cash".
  3. Click "Save payment". Hold on "Payment recorded." and the state "Declared".
  4. Click "Ask for confirmation". Hold 1 s on the share link and "Share on WhatsApp". Do not
     tap WhatsApp.
  5. Copy the link (it ends with `/confirm#p=<payment id>`) and keep it for R03.
- Capture length: 25 s.
- Result stays in the production demo data (see open question 3 in `script.md`).

### R03 · The person who paid confirms · scene S05 (first part) · 0:39–0:49

- Route: `/confirm#p=<payment id>` from R02. Account: `Demo Witness Alba`. Viewport: 390×844.
- Start signed out.
- Actions:
  1. Load the link. Hold on "Sign in with your email to open the payment."
  2. Enter the email (blurred in the edit), tap "Send code", enter the 6-digit code from the
     demo inbox, submit. Speed this part up in the edit.
  3. The screen "Review payment" opens: "Version 1", "Recorded by Worker", the amount, the date.
     Hold 2 s with both "Confirm payment" and "Doesn't match" in view.
  4. Tap "Confirm payment". Hold on "Payment confirmed." and "Confirmed by both parties".
- Capture length: 40 s. Do not tap "Doesn't match" in this take.
- Fallback if the code arrives late: record sign-in and review as two clips and join them.

### R04 · The worker sees it confirmed · scene S05 (second part) · 0:49–0:53

- Route: `/`. Account: `Demo Worker`. Viewport: 1280×720.
- Actions: tab "My payments", reload once, the new payment reads "Confirmed by both parties".
  Hold 2 s.
- Capture length: 8 s.

### R05 · Version history · scene S06 · 0:53–1:03

- Route: `/`. Account: `Demo Worker`. Viewport: 1280×720.
- Actions:
  1. Tab "My payments". Open the payment with "Demo household Alba" dated Nov 14, 2026 (the
     seeded payment that was corrected, now COP 110,000).
  2. Scroll to "Version history". Hold 3 s with Version 1 "Replaced" and Version 2
     "Confirmed by both parties" visible.
- Capture length: 15 s.
- Creates no new data. If the payment is not found, search by amount: the corrected payment is the
  only one for Alba with COP 110,000.

### R05D · S06D · 1:03–1:18 (2026-12-20)

On Alba’s phone, open a separate COP 80,000 payment, tap “I don't recognise this payment”
and “Report this payment”. Hold on Disputed. At 1:11 cut to the public monthly totals
and the exclusion notice. S07–S09 move forward 15 seconds. S10 runs 2:05–2:25,
with G4 hosting for nine seconds, Bedrock for four and G5 for seven.

### R06 · Issue a certificate · scene S07 · 1:18–1:32

- Route: `/`. Account: `Demo Worker`. Viewport: 1280×720.
- Actions:
  1. Tab "My certificates". Click "Issue a certificate".
  2. From: Oct 10, 2026. To: today. Tick "Demo household Alba" and "Demo household Luz".
     "Valid for": 30 days.
  3. Click "Preview certificate". Hold 2 s on "Review before issuing".
  4. Click "Issue certificate". Hold 3 s on "Certificate issued", the QR code and the line that
     the link is shown only once.
  5. Copy the link (`/v#t=<token>`) into a note for R07. It is shown only once.
  6. Click "Print or save as PDF", and keep the printed page (PDF) open at 100% for the "Code on
     the paper" step in R07. Do not publish the PDF.
- Capture length: 40 s.
- If you lose the link, issue another certificate (limit 5 a day) and repeat.

### R07 · Verify with no account · scene S08 · 1:32–1:50

- Route: `/v#t=<token from R06>`. Account: none. Open in a private window. Viewport: 390×844.
- Actions:
  1. Load the link. Hold on "Demo data: not a real person's payments" and "The content matches
     code ####-####-####-####".
  2. Scroll slowly through "Period", "Payments per month", "Witnesses (2)" (leave the "New account"
     lines in view), "What this means", "What it doesn't mean". Hold 3 s on the last box.
  3. Scroll back to the top. Click the "Code on the paper" field and type the code from the
     printed page. "Matches the paper" appears. Hold 2 s.
  4. Optional take: type one wrong character. "Does not match the paper" appears. Use only if the
     edit has room; it is not in the script.
- Capture length: 50 s.
- Also capture the same route at 1280×720 (R07b, 20 s) as a spare for the desktop layout.

### R08 · Reference letter · scene S09 · 1:50–2:05

- Route: `/`. Account: `Demo Worker`. Viewport: 1280×720.
- Requires the certificate from R06. This is the only clip that calls the model; rehearse it only
  on local, where AI is off and the standard text appears.
- Actions:
  1. Tab "My certificates". On the certificate from R06, click "Write a letter".
  2. Letter language: "English". Purpose: "Rent". Click "Write a letter".
  3. The draft appears under "Draft: review before sharing". Pause 2 s, then scroll slowly past
     the paragraphs, "Facts from my certificate" and the last line.
  4. Click "I've read it and it's right". The buttons "Copy letter", "Share" and "Print" become
     active. Hold 2 s. Do not click them.
- Capture length: 45 s.
- Accept the take only if the last line reads "Text written with AI (Amazon Nova Lite); every
  figure inserted from certificate …". If the screen shows "Standard text" or one of the
  messages "AI is unavailable", "AI took too long" or "Today's AI limit is reached", discard the
  take and try again if quota remains (3 model calls a day for the worker).
- Read the letter text before accepting the take: it must contain none of the words in
  `src/lib/verifier/forbidden-terms.json`. If it does, report it to Pablo and do not use the take.

### R09 · Worker's "My payments" overview (spare) · any scene

- Route: `/`. Account: `Demo Worker`. Viewport: 1280×720.
- Actions: tab "My payments", slow scroll through the list, hold 2 s per row. Tab "My witnesses",
  hold 3 s.
- Capture length: 20 s. Spare cutaway to cover narration over-runs in S05 to S07.

### R10 · Judge demo certificate · scene S11 · 2:25–2:33

- Route: `/v#t=<judge demo token from docs/ops/demo.md>`. Account: none (private window).
  Viewport: 1280×720.
- Actions: load the page, hold 3 s on the "Demo data" banner and the match line, then 5 s of
  slow scroll down to "Payments per month".
- Capture length: 12 s.

## Stills and diagrams (no app capture)

All at 1920×1080. Use the tokens and fonts of `DESIGN.md` (`design/prototypes/tokens.css`,
Zilla Slab headlines, Atkinson Hyperlegible Next text). No gradients, no stock photos, no logos of
other companies except the Amazon Bedrock name in text.

| ID | Used in | Content | Source of the text |
|---|---|---|---|
| G1 | S01 | Headline "Six years of work. No pay slips." Sub-line "Bogotá · three households · paid in cash and by Nequi". Bottom-left: "Illustrative example, not a real user." | `docs/product/prd.md` §2 persona, as an illustration only |
| G2 | S02 | "Landlord asks for: pay slips · bank statements · a co-debtor", then "She has none of them." struck through in the mismatch color | README Problem, desk research |
| G3 | S02 | "54.5%" large. Under it: "of employed people in Colombia work informally" and "DANE, GEIH, Jul–Sep 2026. National figure." | README Problem |
| G4 | S10 | Architecture diagram in two layers. Layer 1: Browser → Next.js on Amplify Gen 3 Basic → Data API (narrow grants) → Managed Postgres, with the labels "Row-level security", "Writes only through database functions", "Hash-chained payment versions"; a separate box "Static /v page on the CDN". Layer 2 adds: Next.js server route → Amazon Bedrock · Nova Lite (pinned to one model ARN), with "Scoped invocation policy", "Daily quota", "Budget alerts: USD 1 and USD 5", "Standard text if anything fails". | README "How it uses AWS Amplify Gen 3"; ADR-002 |
| G5 | S10 | Eval card, two rows. "Prompt v2, live: 2 of 96 letters passed on the first try. AI kept off." "Prompt v3, live: 96 of 96 passed on the first try. 0 unsafe letters accepted." Footer: "Amazon Nova Lite · live eval, Dec 9, 2026" and "Estimated cost: under USD 1 a month (estimate, not a measured bill)." | `tests/evals/letter/results/live-2026-12-09.prompt.v2…json`, `…v3…json`; README Operating cost |
| G6 | S11 | End card: wordmark "constancia" (`design/brand/constancia-logo.svg`), "constancia.amplify.app" in large type, "Sample certificate · demo data · no account needed". | README Try it |

Diagram notes for G4: draw it as an animated build (boxes appear on the VO phrase that names
them). Keep every label at least 36 px at 1920×1080 so it reads on a phone. Do not draw Lambda,
EventBridge or DynamoDB: they are not part of the build (README).

## Edit notes

- Subtitles: burn the full VO in at the bottom, white on a dark bar, 44 px or larger. Captions from
  `script.md` go top-left, 56 px or larger, never on top of subtitles.
- Corner caption "Demo accounts · demo data" on R02 to R09, fixed bottom-left, 32 px.
- Cuts: hard cuts between scenes, 0.4 s cross-dissolve only into the end card.
- Sound: voiceover only, in this draft. Leave 0.5 s of silence at each scene change.
- Export: H.264 MP4, 1920×1080, 30 fps. Check the final length is 2:40 and under 3:00 before
  upload. Do not upload without Pablo's approval.

## Deliverables checklist for the recording session

- [ ] R01 to R10 captured, each in its own file named `R0x-<slug>.mp4` (kept outside the repository:
      binaries do not go in git).
- [ ] The token of the certificate issued in R06 is **not** committed or pasted into any document.
- [ ] G1 to G6 exported as PNG (G4 also as an animated build).
- [ ] Every sign-in shot has the email address blurred.
- [ ] No real person, name or data appears in any frame.
