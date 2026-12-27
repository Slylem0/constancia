# Key flows: Constancia

Three people, three flows. Vocabulary and components: `DESIGN.md`. Prototypes:
`design/prototypes/verifier.html` and `design/prototypes/certificate.html`.

All copy below is the `en` default. Every screen ships with a full `es-CO` translation
(see `DESIGN.md` § Languages); reserved words follow the glossary there.

**Pilot context.** Colombia. The first real user is a caregiver (*cuidadora de personas*) with
several clients: families who pay her to look after a relative. She is paid in cash, Nequi or
Daviplata. Amounts in COP for the Colombian pilot and USD for English examples. Constancia is **proof of her income only**; it never records
anything about the care itself or the person cared for.

Assumptions the PRD or the architect must confirm (marked **[A]** below):
- A1. The worker signs in with her phone number and an SMS code, or an email code (Cognito,
  passwordless).
- A2. A client confirms from a link. The first time, they verify their phone or email with a
  code; no password, no profile.
- A3. The verifier has no account. They only see what the worker chose to share.
- A4. A confirmed payment is immutable; a correction is a new version that needs both
  confirmations again.

---

## Flow 1: The worker (Emily Carter, caregiver)

Goal: record a payment in under 15 seconds, see her history, share her document.
Context: mid-range Android, limited data, often on a bus (TransMilenio or SITP) or between
clients' homes.

### 1.1 Welcome (first use)
- **Content:** symbol; "Your payments, with a witness. Build proof of your work month by month
  and share it when someone asks for payslips."; primary button "Get started"; link "I already
  have an account".
- **Language switch** visible ("Español" / "English"). For the pilot, the first screen can be
  opened with `?lang=es-CO` from the invite.
- **States:** offline → the offline strip and a disabled button with the reason.

### 1.2 Sign in **[A1]**
- **Screen A:** "Your mobile number" (field with an editable +57 prefix) → "Send code".
- **Screen B:** "Enter the code we sent by SMS" (6 digits, OS autofill) → continues on its own
  when complete.
- **States:** wrong code ("That code isn't right. Check the SMS or ask for a new one."); resend
  available after 30 s with a countdown; no signal.
- **First time:** "What's your name?" (the name people will see on her document) and the line
  "You type this name yourself; we don't ask for your ID."

### 1.3 My payments (home)
- **Content:** short greeting ("Hi, Emily"); this month's summary: "October: 12 payments,
  USD 1,900 confirmed" + "1 waiting for confirmation"; payment cards grouped by month; fixed
  primary button "Record payment"; links to "My document" and "My clients".
- **States:**
  - Empty, no clients → "Invite the people who pay you…" + button "Invite a client".
  - Empty, with clients → empty dashed sheet + "Record your first payment".
  - Loading → sheet-shaped skeletons.
  - Offline → strip; recorded payments stay as dashed drafts.
  - Something disputed → notice at the top: "Margaret disagrees with 1 payment. Review it."

### 1.4 Invite a client
- **Content:** "What's their name?" (Margaret); "How should we let them know?" (buttons:
  WhatsApp, SMS, copy link). Editable preview of the message they'll get, in the language she
  picks for that client:
  "Hi, it's Emily. I keep a record of my payments in Constancia so I have proof of my work.
  Could you confirm the payments you make me? It's one tap and you don't need to install
  anything: ‹link›".
- **Why it works:** framed as a reference, not a contract (cold-start risk in the PRD). It asks
  nothing about the person she cares for.
- **States:** invite sent ("We sent the invite. We'll let you know when they accept."); pending
  invite in "My clients" with "Send again".

### 1.5 Record a payment (the 15-second screen)
- **Content (one screen):**
  1. **Amount:** numeric keypad open on entry, currency fixed, live thousands separators, large
     figure.
  2. **Who paid:** buttons with her clients' names (preselected if there is only one).
  3. **When:** "Today" chip selected; "Yesterday"; "Another date".
  4. **How:** Cash / Nequi / Daviplata / Bank transfer (optional, collapsed).
  5. Primary button "Record payment".
- **After:** the card appears at the top of the list as **declared** ("Waiting for Margaret to
  confirm") and the client is notified. Toast: "Payment recorded. We let Margaret know."
- **States:** no amount → inline error; amount far from usual (more than 3× her average) →
  gentle check "USD 4,500? You usually record about USD 450." [Yes, that's right]
  [Fix it]; offline → saved as a draft and sent when back online.

### 1.6 Payment detail
- **Content:** the sheet, large, with all its data; timeline: "Recorded by you, Oct 14, 6:40 pm"
  → "Confirmed by Margaret Collins, Oct 15, 9:12 am"; if there are versions, the version list with the
  old one struck through.
- **Actions by state:**
  - Declared → "Remind her" (resends the link) and "Delete" (only before confirmation).
  - Confirmed → "Ask for a correction" (opens a new version that needs both confirmations
    **[A4]**). There is no "Edit".
  - Disputed → shows the client's reason and "Accept her amount (USD 400)" or "Keep mine".
    If she keeps hers, the payment stays **disputed**, visibly, and doesn't count as confirmed.

### 1.7 My document (certificate) → prototype `certificate.html`
- **Content:** buttons "Share" (primary) and "Download PDF"; the document (see `DESIGN.md`
  § Certificate); note: "Whoever receives this document sees the summary and the months. They
  don't see your clients' names or individual payments."
- **Options before sharing (bottom sheet):** period (last 3, 6 or 12 months, or custom);
  document language (Español / English, default: her current language); show or hide the
  income range; show each client's neighborhood (yes/no). Button "Create document".
- **Share:** opens the OS share sheet with the short link and the PDF (WhatsApp first).
- **States:**
  - Under 1 month of confirmed payments → the document can still be created, with a warning:
    "You have few confirmed payments so far. Whoever receives it will see that."
  - Issued documents → list "Documents you shared" with version, date and "Withdraw" (the link
    stops verifying and shows "Emily withdrew this document").
  - Generating the PDF → button loading, "Preparing PDF…".

---

## Flow 2: The client as witness (Margaret Collins)

Goal: confirm or dispute a payment with one tap, without creating a complicated account.
Context: gets a WhatsApp or SMS from Emily; doesn't know the app; doesn't want obligations.
Often an older family member paying for a parent's care.

### 2.1 Invite link (first time)
- **Content:** "Emily Carter asked you to confirm the payments you make to her." Three lines:
  - "You only confirm amounts and dates that you paid."
  - "It isn't a contract and it isn't sent to any authority."
  - "Emily decides who sees her record. Your name doesn't appear on what she shares."
- Primary button "Accept"; link "I don't know this person" (closes the link and tells Emily,
  without details).
- **Prove it's you [A2]:** "So your confirmation counts, we check your number" → SMS (or email)
  code. Once per device.
- **States:** expired or used link ("This link was already used or has expired. Ask Emily for
  a new one."); offline.

### 2.2 Confirm a payment (the one-tap screen)
- **Arrives as:** a WhatsApp or SMS link: "Emily recorded a payment of USD 450 on
  October 14. Can you confirm it? ‹link›".
- **Content:** a sheet with the amount in large type, the date and the method. Question: "Did
  you pay this to Emily?"
  - Primary button **"Yes, I paid this"**.
  - Secondary button **"That's not right"**.
- **On confirm:** the carbon copy slides out behind the sheet; headline "Payment confirmed.
  Thank you." and "Emily now sees it as confirmed." If more are pending: "Emily has 2 more
  payments waiting" → list with "Yes" on each.
- **"That's not right":** options "The amount is different" (amount field), "The date is
  different" (date picker), "I didn't pay this". Optional comment. Button "Send to Emily".
  Result: the payment becomes **disputed**, with each party's version.
- **States:** already confirmed ("You already confirmed this payment on Oct 15."); deleted by
  Emily ("Emily removed this payment; you don't need to do anything."); send error → retry
  without losing the choice.

### 2.3 (Optional) My confirmations
- What they have confirmed, grouped by person. A record for the client too. Not needed for the
  MVP.

---

## Flow 3: The verifier (landlord or lender) → prototype `verifier.html`

Goal: understand in 5 seconds what is verified and what isn't. **This is the screen in the
video.**
Context: someone hands them a printed page or a PDF, or a link on WhatsApp. They have no account
and won't create one. They read the page in their own language.

### 3.1 Entry
- Scan the QR on the certificate with the phone camera, open the short link
  `‹domain›/v/7K4Q2M9X`, or type the code on the home page ("Check a document: enter the
  8-character code").

### 3.2 Verification page
Fixed order:
1. **Seal** (state band, see states below). The only thing to read in 5 seconds.
2. On mismatch: **"What doesn't match"** (payment, value on the document struck through, value
   in the record, what to do) and the line "Below is what Emily's record says today, not the
   document you received."
3. **Person:** name, work, city + "She typed her own name; we did not check her ID."
4. **Headline figure:** "84 of 90 payments confirmed by both parties", with the sheet bar
   (confirmed solid with copy; declared dashed) and its legend.
5. **Facts:** period with payments, number of clients who confirmed, confirmed monthly income
   range and median (confirmed payments only).
6. **Payments per month:** one column per month, confirmed at the bottom, declared on top, with
   a text equivalent.
7. **What this page checks, and what it doesn't** (2 ✓, 2 ⊖). Mandatory.
8. **Who confirmed:** "Client A/B/C", since when, neighborhood (if she allowed it), number of
   payments, and how their account was verified ("Phone number verified").
9. **Document fingerprint:** code, version, issue date, short fingerprint, "It should match the
   one printed at the bottom of the certificate."

### 3.3 Seal states
| State | When | What they see |
|---|---|---|
| **Matches** (green) | the document fingerprint matches the record and ≥ 50 % of payments are confirmed | "This document matches the record" |
| **Matches, mostly declared** (amber) | matches, but < 50 % confirmed | "It matches, but she declared most of it herself" + "Only 9 of 38 payments were confirmed by the person who paid." |
| **Doesn't match** (red) | the shared document's content differs from the record (e.g. the PDF was edited) | "This document doesn't match the record" + the detail + "Don't rely on it as proof." |
| **Newer version exists** (neutral) | matches its version, but a newer one exists | "This is version 2. There is a version 3 from January 2, 2027." [See current version] |
| **Withdrawn** (neutral) | the owner withdrew it | "Emily withdrew this document." No data. |
| **Not found** | unknown code | "We couldn't find this document. Check the code." + field to retype it |
| **Loading** | — | gray seal with skeleton; headline in under 1 s on 3G (light page) |
| **Offline** | — | "You're offline. Checking a document needs an internet connection." |

The 50 % amber threshold is a design proposal; the PM confirms it in the PRD.

### 3.4 Video moment (proposal for the script)
1. The landlord scans the QR on the printed certificate → green seal (3 s on screen).
2. Slow scroll over "84 of 90" and "What this page checks, and what it doesn't".
3. Cut: someone edits the PDF and changes USD 450 to USD 650 → scan → red seal with
   "What doesn't match".
   Following the round 3 critique, we tamper with **the shared document**, not the database.
4. Shot of the client tapping "Yes, I paid this" and the carbon copy sliding out behind the
   sheet.
5. Optional, 2 s: tap "Español" on the verifier page to show the same seal in es-CO (bilingual
   by design, real pilot in Colombia).
