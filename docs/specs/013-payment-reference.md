---
id: 013
title: Payment reference for digital payments
status: implemented   # draft | approved | implemented | rejected
author: product-manager
date: 2026-12-22
---

# Payment reference for digital payments

> Approved 2026-12-22 by the orchestrator under Pablo's decision ("option B, do it"). Pablo made the product decision on 2026-12-22
> ([brief](../team/briefs/2026-12-22-payment-reference-spec.md)). This spec settles the details
> inside that decision and reviews each choice as a security architect (see "Threat analysis").
> It amends specs 002, 003, 004, 005, 006, 007, 008, 009 and 012 through one-line revision
> entries that take effect when this spec is approved. Feature freeze is 2027-01-03, so every
> criterion carries a priority.

## Problem

A Constancia certificate shows that two accounts agreed on each payment. It cannot show that
money moved, and it cannot stop two people from agreeing on a payment that never happened. The
verifier says so (spec 006 AC-2), the PRD promises nothing more (its risk table: "Collusion: two
accounts confirm a fake payment · Not promised"), and the
[December 22 mock review](../team/judging/2026-12-22b.md) notes that the video admits collusion
at 02:17. Pablo's summary of the judges (brief, 2026-12-22): they doubt trust, because two people
can collude and the app does not show that money moved.

Digital payments do leave a trace: a movement in the worker's Nequi, Daviplata or bank app, with
its own reference. Constancia records none of it, so a landlord who wants to check has nothing to
look for. Screenshots are not the answer. We never store them (spec 007 AC-3, `docs/legal/risks.md`
R11), they show the payer's name, phone and account digits, and fake Nequi apps produce receipts
with a QR code and even a payment reference
([Noticias RCN, 2025](https://www.noticiasrcn.com/economia/aplicacion-falsa-de-nequi-donde-estafan-a-usuarios-878288)).
The landlord can rely on the movement inside the worker's own app or statement. To find it, he
needs its date, its amount and its reference.

## User and context

- **Emily Carter (worker)** receives USD 100 from Margaret Collins by bank transfer. She records the payment, opens
  the movement in her own Nequi app and types or pastes its reference. Constancia keeps only the
  last 4 characters, `4821`. It takes a few seconds more than today and stays optional.
- **Margaret Collins (client; "witness" in specs 001–009)** opens the confirmation link and sees the
  amount, date, method and "Reference ends in 4821". If her own receipt shows the reference she
  compares it, then confirms, or taps "Doesn’t match" and fixes it.
- **Daniel Morgan (landlord)** opens a certificate that Emily issued with "Include payment
  references". For each confirmed digital payment he sees its date, amount and reference ending.
  He asks Emily to show two or three of them in her app or statement.
- Cash payments work exactly as today. Nothing asks for a reference, and a certificate without
  references reads exactly as today.

## Scope

- In scope:
  - an optional reference ending on payment versions with method `wallet` or `transfer`:
    exactly 4 characters from `0-9` and `A-Z`, at least one of them a digit, stored on
    `public.payment_version`, checked by the database and by the RPCs;
  - a v2 canonical hash form for versions that have a reference, with the v1 bytes unchanged
    for versions that do not;
  - the reference in the payment form, on both parties' review screens, in the correction path
    ("Doesn’t match") and in the version history;
  - one opt-in switch per certificate that adds a list of date, amount, currency and reference
    ending for each confirmed payment that has one; its section on the verifier, the issue
    preview and the printable version;
  - the reference in "Download my data"; erasure treats it like the other version fields;
  - tests that prove screenshot reading and letters never handle references;
  - one static line in the `/demo` tour (Could).
- Out of scope:
  - receipt images, full references, phone numbers, account digits or names;
  - any check with a bank, wallet or Bre-B, and reading the QR on Nequi receipts;
  - AI extraction of the reference (decision D5);
  - references on `cash` or `other` payments;
  - reference counts on certificates that do not include the list (decision D6);
  - uniqueness rules across payments or users, and any lookup by reference (decision D9);
  - the reference in letters (spec 008) or in pilot metrics (spec 010);
  - changes to the live sample certificate, the demo seed (`scripts/seed-demo*.mjs`) or the
    `/demo` fixture; re-seeding; any production data write; backfilling old payments.

## Decisions

| # | Topic | Decision | Why |
|---|---|---|---|
| D1 | Length | Exactly the **last 4** characters. | The shortest ending that still singles out a movement once the date and amount match: two digit-only references that share a date and an amount end the same way about once in 10,000. People already know "the last 4 digits" from cards, and 4 characters are easy to read aloud and compare on a small screen. Five or six would only cut coincidental repeats in long lists, which D9 handles, at the cost of more data and more typos. |
| D2 | Characters | ASCII `0-9` and `A-Z`, **at least one digit**; spaces trimmed, letters upper-cased. Validate before upper-casing. | Covers numeric references and letter-prefixed ones (`M7K2`). The digit rule keeps words and first names (`LUIS`) out, in the spirit of spec 002 rev. 4 (no free text). Validating first stops `ß` from turning into `SS`. |
| D3 | Methods | Only `wallet` and `transfer`, enforced by a check constraint and by RPC validation. | Cash and "other" leave no movement to look up. |
| D4 | Hash | v2 canonical form only when the stored reference is not null; otherwise the v1 bytes, unchanged. | Every existing hash and confirmation stays valid (AC-12). The format follows from the stored row, so no caller can choose it or downgrade it (AC-14). |
| D5 | Screenshot reading (spec 007) | **Never proposes a reference.** | The eval receipts in `tests/evals/screenshots/` show `Celular: 000 000 0000` and `Cuenta: •••• 0000` and no reference: two 4-digit decoys exactly where a model asked for "the last 4" would look. A wrong pick would hash part of the client's phone or account number into a version that outlives the client's account deletion (spec 009 AC-14), which is the data R11 discards. Receipts can also be forged. Typing 4 characters takes seconds, and AC-10 of spec 007 keeps its four fields with no new prompt, eval set or quota before the freeze. Revisit after the pilot with an eval set that includes phone and account decoys. |
| D6 | Certificate | One opt-in switch per certificate, off by default. When on, the content gains a `references` list (date, amount, currency, ending) of confirmed payments that have a reference. No counts without the list. No `references` key when the switch is off or the list would be empty. | A count alone cannot be checked and reads stronger than it is. A line such as "0 of 7 with a reference" would make cash-paid certificates look weak, and cash is the main case (PRD). Selective disclosure stays the default (spec 005). Old certificates and opt-outs stay byte-identical, so the live sample needs nothing. |
| D7 | Verifier wording | "{worker} and the client who paid confirmed…" and "Constancia does not check references with any bank or wallet." | The brief's meaning is "provided by the worker and confirmed by the payer". The client may correct a reference (spec 003 AC-5), so "provided by the worker" would not always be true (spec 012 AC-13: every sentence true). The text never says "verified". |
| D8 | Landlord instruction | Ask to see the movements in her bank or wallet app, **or in her statement**. | Nequi's app shows movement details for the last 30 days; older ones need a statement or a support request ([Nequi help center](https://ayuda.nequi.com.co/hc/es/articles/36758865273229--C%C3%B3mo-consultar-y-compartir-el-comprobante-de-un-movimiento-en-Nequi)). |
| D9 | Repeats | Warn the worker, using only her own loaded payments; list repeated endings on the verifier. Never block, never compare across users. | With 4 characters, coincidences are normal. In a list of 20 digit-only endings, two match by chance 1.9% of the time; in a list of 50, 11.5% of the time; a year of 150 referenced payments expects about one repeat. A hard rule would reject real payments. A check across users would reveal other people's payments. |
| D10 | Storage form | Store the ending in clear, never a hash of the full reference. | A short numeric reference can be recovered from its hash by trying every value, so the hash would hide nothing, and the landlord could not read it. |
| D11 | `/demo` | One static line on Margaret's review screen. No state, fixture or seed change. | Judges learn the feature exists. The tour's payments are cash, and changing that would touch the reducer, tests, screenshots and the recorded video before the freeze. |
| D12 | Data rights | Export includes the reference. Erasure treats it like amount and date. | It is part of the version (spec 009). |

## Acceptance criteria

Test layers: **unit** is vitest `tests/unit`; **db** is vitest `tests/db` against the local
Amplify Gen 3 backend; **e2e** is Playwright `tests/e2e` (desktop and 360 px, mocked backend).
Name tests `013 AC-n: …`. Priority is **Must** unless marked Should or Could. Exact strings are
in "UI strings"; the ACs quote English.

### Recording a payment (worker)

- **AC-1 [unit, e2e]:** Given the "Record payment" form, when the method is "Nequi or Daviplata"
  or "Bank transfer (Bancolombia or other)", then a text field "Reference (optional)" with the
  `referenceHint` text appears right after the method. When the method is "Cash" or "Other",
  there is no such field. When the method changes to cash or other, by hand or through a
  screenshot proposal (spec 007), then the field's value is cleared and no reference is sent.
- **AC-2 [unit, e2e]:** Given the reference field, when the worker types or pastes text, then the
  field keeps only ASCII letters and digits, upper-cased, and only the last 4 of them: pasting
  `Ref: m8472-91` shows `7291`. When she saves with 1 to 3 characters, or with 4 characters and no
  digit (`LUIS`), then she sees "Type the last 4 letters or numbers of the reference, with at
  least one number, or leave it empty." and no request is sent. When she saves with the field
  empty, then the payment is recorded as today, with `reference: null`.
- **AC-3 [db]:** Given an active link, when the worker calls `record_payment` with method
  `wallet` or `transfer` and reference `4821`, then version 1 stores `reference = '4821'`, its
  `hash` equals the v2 canonical hash of its fields (computed independently by the test), the
  worker's automatic confirmation has that hash as `seen_hash`, and `payment_status.reference`
  reads `4821`. With the reference omitted or null, the version stores null and its hash is the
  v1 canonical hash, exactly as before this spec.
- **AC-4 [db]:** Given `record_payment` and `correct_payment`, when they receive
  - method `wallet` or `transfer` with reference `' ab12 '`, then `AB12` is stored;
  - method `wallet` or `transfer` with `''`, `'   '` or null, then null is stored;
  - method `wallet` or `transfer` with `'ABC'`, `'ABCDE'`, `'AB-1'`, `'12 34'`, `'ABCD'`,
    `'ÄB12'`, `'ß123'` or `'ab1٣'` (an Arabic-Indic digit), then the call fails with
    `invalid_reference` (SQLSTATE 22023);
  - method `cash` or `other` with any non-empty reference, then the call fails with
    `reference_not_allowed` (22023).

  Every failed call creates no payment, version or confirmation and leaves the daily quota
  unchanged. Given a direct insert into `payment_version` by the table owner (test only,
  bypassing the RPCs) with reference `'ab12'`, `'4821X'`, `''`, `'ABCD'`, or `'AB12'` with method
  `cash`, then the check constraint rejects it.
- **AC-5 (Should) [unit, e2e]:** Given the worker already has a payment, with any of her clients,
  whose current version has reference `4821`, when she saves a new payment with reference `4821`,
  then instead of saving she sees "Your payment from {name} on {date} already has a reference
  ending in 4821. Each movement has its own reference. Is this one right?" (the most recent such
  payment) with "Yes, record it", which records the payment unchanged, and "Review details",
  which returns to the form with every value kept. The check uses only payments already loaded
  on her device and sends no request (unit for the matching rule, e2e for the screen and the
  absence of a request). When the spec 002 AC-9 identical-payment warning also applies, only
  that warning shows.

### Confirmation, correction and history (both parties)

- **AC-6 [unit, e2e]:** Given a version with reference `4821`, when either party opens the
  payment, including the client's `/confirm#p=` screen and the desktop pane, then "Reference ends
  in" with `4821` appears in the facts right after the method, in both languages. When that party
  still has to respond, then the hint "If your receipt or app shows this reference, check its
  last 4 characters. If they don’t match, choose “{action}”." appears, where `{action}` is the
  button that party sees ("Doesn’t match" for the client, "Ask for a correction" for the worker).
  A version without a reference shows neither, and every existing screen renders as before
  (existing e2e assertions pass unchanged).
- **AC-7 [db]:** Given version 1 with reference `4821` recorded by the worker, when the client
  confirms it with its hash, then the payment is confirmed and the client's `seen_hash` equals
  that v2-format hash. When the client sends instead the hash the same fields would have without
  the reference (computed like control A0 below), then the call fails with `payment_changed` and
  no confirmation is created.
- **AC-8 [db, e2e]:** Given the client on version 1 with reference `4821`, when she taps
  "Doesn’t match", changes only the reference to `4812` and saves, then version 2 exists with
  reference `4812` and the same amount and date, authored by the client and counting as her
  confirmation; version 1 is superseded; the payment stays declared until the worker confirms
  version 2 (spec 003 AC-5 to AC-7). When she clears the field instead, then version 2 has no
  reference and a v1-format hash. The correction form shows the reference field prefilled with
  `4821` after the date, and the help "Change the amount, date or reference. The other party will
  review the new version." Saving with amount, date and reference all unchanged shows "Change the
  amount, date or reference to propose a correction." and sends nothing. For `cash` and `other`
  payments, the correction form and its texts are unchanged.
- **AC-9 [db]:** Given a confirmed payment, when either party adds, changes or removes its
  reference through `correct_payment`, then a new version is created, the earlier confirmations
  do not count for it (spec 003 AC-6 and AC-11), and the payment stays declared until the other
  party confirms the new version.
- **AC-10 [unit]:** Given a payment whose versions differ only in the reference, when its version
  history opens, then the later version lists "Reference" under "Changed", and each version that
  has a reference shows "ends in {reference}" after its amount, date and method.
- **AC-11 [unit]:** Given the API client, when it records or corrects a payment, then
  `record_payment` and `correct_payment` always receive a `reference` key (a 4-character string
  or null); when it prepares or issues a certificate, then `prepare_certificate` and
  `issue_certificate` always receive `include_references` (true or false). The existing payload
  test in `tests/unit/core.test.ts` gains these keys. The RPC errors `invalid_reference` and
  `reference_not_allowed` map to `invalidReference` and `referenceNotAllowed`.

### Integrity

- **AC-12 [db]:** Given the four published vectors in `tests/db/core.test.ts` (three chained
  versions and the escaped `prev_hash` one), when `private.hash_version` runs after this spec's
  migration on the same rows plus a trailing null `reference`, then each returns exactly its
  published hash (`e3bdce66…`, `b90cb7e6…`, `6bf6669b…`, `719dacce…`). No expected hash in that
  file changes. This is the proof that every chain and confirmation in production stays valid.
- **AC-13 [db]:** Given vectors A to D in "Canonical form and test vectors", when the SQL
  function and the test's independent TypeScript serialization (`JSON.stringify` of the payload
  in canonical key order, then SHA-256) compute them, then both produce the published hashes byte
  for byte, and the control A0 (A without its reference) produces `50bab1a0…`.
- **AC-14 [db]:** Given a link whose versions carry references, with their confirmations, when a
  test (as the table owner, with the immutability trigger disabled) sets one version's reference
  to null or to another value, then `private.verify_chain` returns `broken` at that version's
  `seq` and lists that version's confirmations as invalid, and `verify_certificate` for a
  certificate covering that link returns `chain_intact: false`. Only the stored value chooses the
  format (null gives v1, anything else v2): no function argument or column selects it.

### Certificate

- **AC-15 [unit, db]:** Given the issue form, when it opens, then "Include payment references" is
  unchecked. Given `prepare_certificate` or `issue_certificate` called without
  `include_references` or with false, when the selection contains confirmed payments that have
  references, then the content has no `references` key. Its top-level keys are exactly those of
  certificates issued before this spec (`declared_count`, `disputed_count`, `expires_on`,
  `from_date`, `issued_on`, `months`, `to_date`, `witness_count`, `witnesses`, `worker_name`, and
  `demo` for demo accounts), and every month object keeps exactly `confirmed_count`, `month` and
  `totals_minor`.
- **AC-16 [db]:** Given `include_references` true, when the snapshot is computed, then the content
  has a `references` array with one entry per payment on the selected links whose current version
  is confirmed, dated within the period, and has a reference. Each entry has exactly four string
  keys: `amount_minor` (minor units, digits only), `currency`, `paid_on` (`YYYY-MM-DD`) and
  `reference` (matching `^[0-9A-Z]{4}$`). Entries are ordered by `paid_on`, then `reference` and
  `currency` (C collation), then `amount_minor` as a number. Declared, disputed and superseded
  versions, and payments outside the period or the selected links, never appear. No entry holds a
  name, display name, account id, link id, payment id, version number or hash. Every entry belongs
  to a payment counted in its month's `confirmed_count`. When no payment qualifies, there is no
  `references` key and the content equals the opt-out content byte for byte. A link whose client
  deleted her account (spec 005 AC-17) lists its confirmed referenced payments with nothing about
  the client.
- **AC-17 [db]:** Given content prepared with `include_references` true, when
  `issue_certificate` is called with false, or the reverse, or with a `references` list edited by
  the client (an entry removed, added or reordered), then it fails with
  `certificate_content_mismatch` and nothing is issued (spec 005 AC-12).
- **AC-18 [db, unit]:** Given the certificate vector in "Certificate content", when SQL
  `private.certificate_jcs` and TypeScript `canonicalize` serialize it, then both produce the
  published canonical text and digest `361a65b4…` (short code `361A-65B4-F2DE-2343`). The same
  certificate without `references` gives `0a6cac77…`.
- **AC-19 [unit, e2e]:** Given the issue form, when it renders, then "Include payment references"
  and its hint sit after the validity choice, and the "My certificates" intro reads the changed
  `certificate.intro`. When the worker checks the option and previews, then the preview shows the
  "Payment references" section exactly as the verifier will, and the choice survives "Change
  selection". When it is checked but no payment qualifies, then the preview says "No confirmed
  payment in this period has a reference." and the issued content has no list. Prepare and issue
  receive the same `include_references` value.

### Verifier and print

- **AC-20 [e2e, db]:** Given content without `references` (every certificate issued before this
  spec, including the live sample), when `/v#t=…` opens, then no reference heading or text
  appears and every existing verifier e2e test passes unchanged. `verify_certificate` keeps
  returning `chain_intact: true` for links whose versions have no reference (follows from AC-12).
  Release check, read-only: after the deploy, open the live sample link signed out. It must show
  "The content matches code …" with the same short code as before the deploy.
- **AC-21 [e2e]:** Given an active certificate whose verified content has `references`, when the
  page renders (desktop and 360 px, English and es-CO), then after the clients section a "Payment
  references" section shows, in this order: the count line ("Confirmed payments with a reference:
  2 of 3", where 2 is the list length and 3 the sum of the monthly confirmed counts), the
  `verifier.referencesSource` sentence, the `verifier.referencesCheck` instruction, and a table
  with the columns "Date", "Amount" and "Reference ends in", one row per entry in content order,
  with dates and amounts formatted like the rest of the page. There is no horizontal scroll at
  360 px and the existing axe check passes. Nothing from the list shows when the digest check
  fails (spec 006 AC-3 and AC-18).
- **AC-22 (Should) [unit]:** Given a verified list where an ending appears on two or more
  entries, when the section renders, then the line "These endings appear on more than one
  payment: {endings}. Ask about those movements." lists each repeated ending once, in order of
  first appearance, joined with the page language's list format ("4821 and 7730"; es-CO "4821 y
  7730"). Without repeats there is no such line.
- **AC-23 [unit]:** Given the printable certificate (spec 005 AC-6 and AC-14), when its content
  has `references`, then the same section prints in the chosen document language, with identical
  dates, amounts and endings in both languages.
- **AC-24 [unit]:** Given the new strings of this spec in both catalogs, when the spec 006 AC-15
  vocabulary test runs, then none of the forbidden terms appears, no new string contains
  `verif`, `certif`, `guarant` or `garantiz`, and the spec 006 AC-2 box stays verbatim.

### AI and letters

- **AC-25 [unit, e2e]:** Given the screenshot route with a stub model that returns the four
  fields plus `reference: "M84729163"`, `referencia: "9163"`, `last4: "0000"` and
  `account: "•••• 0000"`, when the browser receives the proposal, then it has exactly
  `amount_minor`, `currency`, `date` and `method`, and the route's log line contains none of those
  values (unit; spec 007 AC-10 and AC-12). The form's reference field keeps whatever the worker
  had typed, or stays empty, unless the proposed method is cash or other (AC-1) (e2e). The prompt
  file is unchanged.
- **AC-26 [unit]:** Given the certificate vector with and without `references`, when a letter is
  generated from each with the same digest argument (template path, and AI path with a stub
  model), then the letter texts are identical, the model requests are identical, and neither
  contains `4821` or `M7K2` (spec 008 AC-12).

### Data rights

- **AC-27 [db]:** Given a party to a link with a referenced payment, when either party downloads
  their data, then every version object includes `reference`: the 4-character string, or null
  (spec 009 AC-19 and AC-21).
- **AC-28 [db]:** Given the spec 009 AC-24/25 fixture with one link's payment made by `transfer`
  with reference `A1B2` and no reference on the other link, when the worker of the referenced link
  deletes her account, then its versions, references included, are hard-deleted (spec 004 AC-12)
  and the content of its certificates, list included, is purged (spec 004 AC-11). When the client
  deletes her account instead, then the references stay on the worker's versions like amounts and
  dates, every chain stays intact, and the AC-25 cross-link scan finds no shared value. The scan's
  list of constants gains only `('payment_version', 'reference', null)`.

### Compatibility and permissions

- **AC-29 [db]:** Given the migrated database, when its catalog is inspected, then exactly one
  function exists for each of
  `public.record_payment(uuid,numeric,text,date,text,text,text)`,
  `public.correct_payment(uuid,text,numeric,text,date,text,text,text)`,
  `public.prepare_certificate(date,date,uuid[],int,boolean)` and
  `public.issue_certificate(date,date,uuid[],int,text,text,boolean)`. Each is executable by
  `authenticated` only (not by `anon`, `service_role` or `public`). The new private functions are
  executable by no API role. The positional calls in `scripts/seed-demo-sql.mjs` and
  `private.seed_pilot_demo` (5, 6, 4 and 6 arguments) still resolve. `tests/db/seed-demo.test.ts`
  and `tests/db/security.test.ts` pass.

### Demo

- **AC-30 (Could) [unit]:** Given the `/demo` tour, when Margaret's review screen shows the
  exercise payment, then one static line shows `demo.review.reference` next to the existing
  `demo.review.hint`. The tour state, fixture, sample, letter and seed are unchanged, and spec 012
  AC-4 still holds (no request, no storage).

## Design and technical notes

### Canonical form and test vectors

Every value is a JSON string and the keys are fixed ASCII names in RFC 8785 order (UTF-16 code
units), as in spec 004 AC-3. `"paid_on"` sorts before `"payment_id"`, `"prev_hash"` before
`"reference"`, and `"reference"` before `"v"`.

- **v1, reference null (unchanged):**
  `{"amount_minor":…,"author_id":…,"created_at":…,"currency":…,"method":…,"number":…,"paid_on":…,"payment_id":…,"prev_hash":…,"v":"constancia/payment_version/1"}`
- **v2, reference present:**
  `{"amount_minor":…,"author_id":…,"created_at":…,"currency":…,"method":…,"number":…,"paid_on":…,"payment_id":…,"prev_hash":…,"reference":…,"v":"constancia/payment_version/2"}`

`hash = hex(sha256(utf8(canonical)))`. The `v` tag separates the two forms, and the stored
reference alone decides which applies.

**Worked vector A** (worker records a Nequi payment of COP 100,000 with reference `4821`, first
version on its link). The canonical text is 290 bytes:

```text
{"amount_minor":"10000000","author_id":"worker","created_at":"2027-01-09T23:00:00.123456Z","currency":"COP","method":"wallet","number":"1","paid_on":"2027-01-09","payment_id":"10000000-0000-4000-8000-000000000003","prev_hash":"GENESIS","reference":"4821","v":"constancia/payment_version/2"}
sha256 = 66c9e96803b9941abc62e7a4ace42371b474f1a32f505e841ea7564fafe8f07c
```

Computed with:

```sh
node -e 'const p={amount_minor:"10000000",author_id:"worker",created_at:"2027-01-09T23:00:00.123456Z",currency:"COP",method:"wallet",number:"1",paid_on:"2027-01-09",payment_id:"10000000-0000-4000-8000-000000000003",prev_hash:"GENESIS",reference:"4821",v:"constancia/payment_version/2"};const s=JSON.stringify(p);console.log(s);console.log(require("node:crypto").createHash("sha256").update(s).digest("hex"))'
```

All vectors share `created_at` `2027-01-09T23:00:00.123456Z` (SQL input
`'2027-01-09 18:00:00.123456-05'`), `currency` `COP`, `paid_on` `2027-01-09` and
`amount_minor` `10000000`. A to C form one chain on payment `…0003`. D is a separate link.

| Vector | Author | Method | Number | `prev_hash` | Reference | Form | SHA-256 |
|---|---|---|---|---|---|---|---|
| A | worker | wallet | 1 | `GENESIS` | `4821` | v2 | `66c9e96803b9941abc62e7a4ace42371b474f1a32f505e841ea7564fafe8f07c` |
| A0 (control: A without reference) | worker | wallet | 1 | `GENESIS` | null | v1 | `50bab1a075bcbf81fed01218b962928c6e8e3a956f6f4ce453a0a9b15edf1d3c` |
| B (client fixes a typo) | witness | wallet | 2 | A | `4812` | v2 | `59e2872bdf9760096cb66ed8c5c9c9f0e2cb4aca34d4c61a08b4f95c04b34531` |
| C (worker removes it) | worker | wallet | 3 | B | null | v1 | `22b3eda3217548021fcf254dc32230ae37c6dda2762d3c92b9f10750f147ea89` |
| D (payment `…0004`, letters) | worker | transfer | 1 | `GENESIS` | `M7K2` | v2 | `f827cfa39264656b1fc0536281115607530d240ad4a8130b3315037640fed082` |

The same script reproduces the three published v1 vectors of `tests/db/core.test.ts` byte for
byte, which confirms the v1 form above. The SQL test builds rows the way the v1 test does, with
`reference` as the 15th and last field, for example for A:
`row(null, '10000000-0000-4000-8000-000000000003', null, 1, null, 10000000, 'COP', '2027-01-09',
'wallet', 'manual', 'worker', '2027-01-09 18:00:00.123456-05', 'GENESIS', null,
'4821')::public.payment_version`.

### Data rules

- **Database (`private.normalize_reference(method, reference)`):** `btrim`; empty or null gives
  null. Otherwise the method must be `wallet` or `transfer` (`reference_not_allowed`), and the
  trimmed value must match `^[0-9A-Za-z]{4}$` under `pg_catalog."C"` and contain a digit
  (`invalid_reference`). Then it returns `upper(value collate pg_catalog."C")`. The RPC never
  truncates: a longer value is rejected, not shortened.
- **Client (`src/components/payment-values.ts`):** on every change, remove everything except
  `0-9A-Za-z`, upper-case, keep the last 4. On save the value must be empty, or 4 characters with
  a digit. Same examples as AC-2 and AC-4.
- **Display:** the ending is shown in the interface face with `font-variant-numeric:
  tabular-nums`, not monospace (DESIGN.md keeps monospace for the fingerprint). Atkinson
  Hyperlegible tells 0/O and 1/I apart. Only the 4 characters are ever shown; the UI never pads
  or masks them.
- Corrections are full versions: `correct_payment` stores exactly the reference it receives. The
  current client always sends it (AC-11).

### Migration outline

One new file after `20261209040000_witness_was_new.sql`, for example
`migrations/20261223000000_payment_reference.sql`. It is **expand-only**: DDL and function
definitions, no row writes, no backfill. Old browser tabs keep working against it (see threat
T9). Once any version with a reference exists, never drop the column or revert `hash_version`:
those chains would read as broken.

```sql
-- 1. Nullable column, no default: existing rows stay null and keep their v1 hashes.
alter table public.payment_version add column reference text;
alter table public.payment_version add constraint payment_version_reference check (
  reference is null or (method in ('wallet', 'transfer')
    and reference collate pg_catalog."C" ~ '^[0-9A-Z]{4}$'
    and reference collate pg_catalog."C" ~ '[0-9]'));

-- 2. Same signature, so grants stay. The v1 text is byte-identical when reference is null.
create or replace function private.hash_version(version public.payment_version) returns text
language sql stable set search_path = '' as $$
  select encode(sha256(convert_to(
    '{"amount_minor":' || to_json(version.amount_minor::text)::text ||
    ',"author_id":' || to_json(version.author_id)::text ||
    ',"created_at":' || to_json(to_char(version.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))::text ||
    ',"currency":' || to_json(version.currency)::text ||
    ',"method":' || to_json(version.method)::text ||
    ',"number":' || to_json(version.number::text)::text ||
    ',"paid_on":' || to_json(to_char(version.paid_on, 'YYYY-MM-DD'))::text ||
    ',"payment_id":' || to_json(version.payment_id::text)::text ||
    ',"prev_hash":' || to_json(version.prev_hash)::text ||
    case when version.reference is null then ',"v":"constancia/payment_version/1"}'
      else ',"reference":' || to_json(version.reference)::text ||
        ',"v":"constancia/payment_version/2"}' end, 'UTF8')), 'hex')
$$;

-- 3. Validation shared by both write RPCs.
create function private.normalize_reference(method text, reference text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  trimmed text := btrim(reference);
begin
  if trimmed is null or trimmed = '' then
    return null;
  end if;
  if method is null or method not in ('wallet', 'transfer') then
    raise invalid_parameter_value using message = 'reference_not_allowed';
  end if;
  if trimmed collate pg_catalog."C" !~ '^[0-9A-Za-z]{4}$'
    or trimmed collate pg_catalog."C" !~ '[0-9]' then
    raise invalid_parameter_value using message = 'invalid_reference';
  end if;
  return upper(trimmed collate pg_catalog."C");
end;
$$;
```

4. **Write path.** Drop the old signatures and recreate them with the new parameter **last**, so
   positional callers resolve and no overload makes calls ambiguous:
   - `private.insert_version(…, origin text, reference text)`, from
     `20261209034101_role_based_payment_history.sql`, inserting `reference`;
   - `public.record_payment(link_id, amount_minor, currency, paid_on, method, origin text default
     'manual', reference text default null)`, from `20261209034104_erased_ledger_ids.sql`;
   - `public.correct_payment(payment_id, current_hash, amount_minor, currency, paid_on, method,
     origin text default 'manual', reference text default null)`, from
     `20261209025609_core_rpc.sql`.

   Both RPCs call `private.normalize_reference(method, reference)` after
   `private.validate_version` (existing errors keep their precedence) and pass the result to
   `insert_version`. The exception rolls the quota debit back with the rest of the call.
   `respond_to_version` and the `chain_version` trigger do not change: they already bind and
   compute the hash from the full row.
5. **Reads.** `create or replace view public.payment_status` with the same definition and
   `v.reference` appended as the last column (replacing a view keeps its grants).
   `public.export_my_data()` is recreated from `20261209034102_account_erasure.sql` with
   `'reference', v.reference` in each version object.
6. **Certificates.** `private.certificate_snapshot` and `certificate_snapshot_base` stay as they
   are. Add two functions, both `stable`, so that they read the caller's statement snapshot and
   the list always agrees with the counts:
   - `private.certificate_references(link_ids uuid[], from_date date, to_date date) returns
     jsonb`: `jsonb_agg` over `public.payment_status` where `status = 'confirmed'`, `reference is
     not null` and `paid_on` is in the period, building `amount_minor::text`, `currency`,
     `to_char(paid_on, 'YYYY-MM-DD')` and `reference` in the AC-16 order. It returns null when no
     row qualifies.
   - `private.certificate_content(actor, from_date, to_date, link_ids, validity_days,
     include_references boolean) returns jsonb` (plpgsql): first `private.certificate_snapshot(…)`,
     which validates the selection and ownership; then, only when `include_references is true` and
     the list is not null, `snapshot || jsonb_build_object('references', list)`.

   Drop and recreate `public.prepare_certificate(…, include_references boolean default false)`
   and `public.issue_certificate(…, content, digest, include_references boolean default false)`
   from `20261209034102_account_erasure.sql`, calling `private.certificate_content(…)` where they
   called `private.certificate_snapshot(…)`. Everything else in `issue_certificate`, including
   `certificate_link`, the quota and the token, stays.
7. **Grants.** New functions get `EXECUTE` for `public` by default, so: revoke execute on
   `private.normalize_reference`, the new `private.insert_version`,
   `private.certificate_references` and `private.certificate_content` from `public, anon,
   authenticated, service_role`. Revoke the four public RPCs from the same roles, then grant them
   to `authenticated` only (AC-29).
8. Regenerate `src/lib/db.types.ts` with `npm run db:types`.

### Certificate content

The opt-in list adds one top-level key. Nothing else in the content changes:

```json
"references": [
  { "amount_minor": "10000000", "currency": "COP", "paid_on": "2026-12-05", "reference": "4821" },
  { "amount_minor": "10000000", "currency": "COP", "paid_on": "2027-01-09", "reference": "M7K2" }
]
```

Certificate vector for AC-18 (643 bytes; three confirmed payments, two of them with a reference):

```text
{"declared_count":"0","disputed_count":"0","expires_on":"2027-02-08","from_date":"2026-12-01","issued_on":"2027-01-09","months":[{"confirmed_count":"2","month":"2026-12","totals_minor":{"COP":"20000000"}},{"confirmed_count":"1","month":"2027-01","totals_minor":{"COP":"10000000"}}],"references":[{"amount_minor":"10000000","currency":"COP","paid_on":"2026-12-05","reference":"4821"},{"amount_minor":"10000000","currency":"COP","paid_on":"2027-01-09","reference":"M7K2"}],"to_date":"2027-01-09","witness_count":"1","witnesses":[{"display_name":"Margaret Collins","new_account":"false","signed_up_on":"2026-11-02"}],"worker_name":"Emily Carter"}
sha256 = 361a65b4f2de23430098a112c11b19dbb0912ba176ad511fc60d0097a8b8ad13   short code 361A-65B4-F2DE-2343
without "references": 0a6cac77e68176bf5a250b6f16b19c851ee42d062cc15685072c57e5ac713d99
```

- The verifier already re-serializes whatever content it receives before comparing digests
  (`src/lib/verifier/load.ts`), so certificates issued before this spec verify unchanged. The
  `Certificate` type gains an optional `references`.
- The verifier computes "{count} of {total}" from verified content only: the list length, and
  the sum of `months[].confirmed_count` (the same rule as spec 006 AC-18).
- The section sits last in `CertificateDetails`, after the clients, so that the verifier, the
  issue preview and the printable version all show it, and every page stays identical above it.
- Spec 005 AC-9 still holds: no email, account id or translated text. The only individual
  payments are the list entries, and their four fields cannot hold an email, a phone number or
  free text (`^[0-9A-Z]{4}$` with a digit).
- The letter (spec 008) reads the content with `JSON.parse` and builds its facts from named
  fields, so it ignores `references`. The model request carries no certificate value at all
  (spec 008 AC-12). AC-26 locks both.

### Screens

- **Payment form:** the reference field follows the method (or the date, in a correction),
  with `autoComplete="off"`, `autoCapitalize="characters"`, `spellCheck={false}`, and the hint
  linked with `aria-describedby`. Errors use `aria-invalid`, as the amount field does. The
  screenshot proposal never fills it (D5).
- **Review screens (`PaymentDetail`):** a fact row "Reference ends in" after "Payment method",
  and the AC-6 hint above the action buttons, only for the party who still has to respond.
- **Version history:** "Reference" in "Changed"; " · ends in 4821" after the method.
- **Issue form:** a checkbox after the validity choice. The preview notice
  `certificate.noReferences` appears only when the option is checked and the snapshot has no
  list.
- **Verifier and print:** heading, count line, source sentence, check instruction, an optional
  repeated-endings line, then a three-column table using the monthly table's styles.
- **`/demo` (Could):** one paragraph on Margaret's review screen, next to `demo.review.hint`.

### UI strings

App strings address the user as "tú"; verifier strings address the landlord as "usted", as the
existing catalogs do. Keys are suggestions; the texts are final.

| Key | English | es-CO |
|---|---|---|
| `reference` | Reference (optional) | Referencia (opcional) |
| `referenceHint` | Paste or type the reference your own app shows for this movement. We keep only its last 4 letters or numbers. Not a phone or account number. | Pega o escribe la referencia que tu propia app muestra para este movimiento. Solo guardamos sus últimas 4 letras o números. No es un número de teléfono ni de cuenta. |
| `invalidReference` | Type the last 4 letters or numbers of the reference, with at least one number, or leave it empty. | Escribe las últimas 4 letras o números de la referencia, con al menos un número, o déjalo vacío. |
| `referenceNotAllowed` | Only Nequi, Daviplata or bank transfer payments can have a reference. | Solo los pagos por Nequi, Daviplata o transferencia pueden tener referencia. |
| `duplicateReference` | Your payment from {name} on {date} already has a reference ending in {reference}. Each movement has its own reference. Is this one right? | Tu pago de {name} del {date} ya tiene una referencia que termina en {reference}. Cada movimiento tiene su propia referencia. ¿Esta es correcta? |
| `keepReference` | Yes, record it | Sí, registrarlo |
| `referenceEnding` | Reference ends in | La referencia termina en |
| `referenceCheck` | If your receipt or app shows this reference, check its last 4 characters. If they don’t match, choose “{action}”. | Si tu comprobante o tu app muestran esta referencia, revisa sus últimos 4 caracteres. Si no coinciden, elige “{action}”. |
| `referenceShort` | Reference | Referencia |
| `referenceInline` | ends in {reference} | termina en {reference} |
| `correctionHelpReference` | Change the amount, date or reference. The other party will review the new version. | Cambia el valor, la fecha o la referencia. La otra parte revisará la nueva versión. |
| `unchangedReference` | Change the amount, date or reference to propose a correction. | Cambia el valor, la fecha o la referencia para proponer una corrección. |
| `certificate.includeReferences` | Include payment references | Incluir referencias de pago |
| `certificate.includeReferencesHint` | Adds the date, amount and reference ending of each confirmed payment that has one, so the person can find them in your app. Without this, they see only monthly totals. | Agrega la fecha, el valor y la terminación de la referencia de cada pago confirmado que la tenga, para que la persona pueda buscarlos en tu app. Sin esto, solo ve totales por mes. |
| `certificate.noReferences` | No confirmed payment in this period has a reference. | Ningún pago confirmado de este periodo tiene referencia. |
| `certificate.intro` (changed) | A certificate shows someone your payments confirmed by both parties, as monthly totals. They see individual payments only if you include payment references. | Una constancia le muestra a alguien tus pagos confirmados por ambas partes, en totales por mes. Solo ve pagos por separado si incluyes las referencias de pago. |
| `verifier.references` | Payment references | Referencias de pago |
| `verifier.referencesCount` | Confirmed payments with a reference: {count} of {total} | Pagos confirmados con referencia: {count} de {total} |
| `verifier.referencesSource` | For each of these payments, {worker} and the client who paid confirmed the last 4 characters of its Nequi, Daviplata or bank reference, along with its amount and date. Constancia does not check references with any bank or wallet. | En cada uno de estos pagos, {worker} y el cliente que pagó confirmaron los últimos 4 caracteres de su referencia de Nequi, Daviplata o del banco, junto con su valor y su fecha. Constancia no consulta las referencias con ningún banco ni billetera. |
| `verifier.referencesCheck` | To check them, ask {worker} to show you these movements in her bank or wallet app, or in her statement. | Para comprobarlas, pídale a {worker} que le muestre estos movimientos en la app de su banco o billetera, o en su extracto. |
| `verifier.referenceDate` | Date | Fecha |
| `verifier.referenceAmount` | Amount | Valor |
| `verifier.referenceEnding` | Reference ends in | La referencia termina en |
| `verifier.referencesRepeated` | These endings appear on more than one payment: {endings}. Ask about those movements. | Estas terminaciones aparecen en más de un pago: {endings}. Pregunte por esos movimientos. |
| `demo.review.reference` (Could) | In the real app, a payment by Nequi or bank transfer can also carry the last 4 characters of its reference. Both parties confirm it with the amount. | En la app real, un pago por Nequi o transferencia también puede llevar los últimos 4 caracteres de su referencia. Las dos partes la confirman junto con el valor. |

`{date}` in `duplicateReference` uses the app's payment date format (spec 002 AC-14).
`{endings}` uses `Intl.ListFormat(locale, { type: 'conjunction' })`. Unchanged strings that
remain true: `privacyLaw` and `authorize` ("payment details", "the payments I record or
confirm"), `inviteIntro`, and the spec 006 AC-2 box.

### Threat analysis

| # | Threat | Scenario | Mitigation | Honest residual risk | ACs |
|---|---|---|---|---|---|
| T1 | Collusion | Worker and client record a payment that never happened and type any 4 characters. | The reference moves the check outside Constancia: each entry gives the landlord a date, amount and ending to find in her own app or statement, and an invented entry has no movement to show. The text never claims a bank check (D7), and the spec 006 AC-2 box is unchanged. | Money sent and then returned between the two leaves a real movement that Constancia cannot see. A landlord who doesn't look learns nothing. Whose app he is shown is not verified (spec 006 AC-2). | AC-21, AC-24 |
| T2 | Typo or fraud | The worker types `4812` for `4821`, the client confirms without checking, and the landlord finds no movement ending in `4812`. | Fixed 4-character field; the ending shown on both review screens with a hint to compare it; correction by either party (AC-8); the instruction and the repeated-endings line tell the landlord to ask, not to conclude. | Constancia cannot tell a typo from fraud. An issued certificate keeps the typo (spec 005 AC-2): she corrects the payment and issues a new certificate, and the old one stays valid until she revokes it or it expires. | AC-6, AC-8, AC-9, AC-22 |
| T3 | Reference reused across payments | One real movement's ending is attached to several payments to fill the list. | Each entry pairs the ending with its own date and amount, so a reused ending matches only the movement it came from. The verifier lists repeated endings (AC-22) and the worker is warned at entry (AC-5). There is no hard uniqueness rule (D9). | A landlord who checks one entry learns nothing about the others. Coincidental repeats are flagged too (1.9% of 20-entry lists); the line only says to ask. | AC-5, AC-16, AC-22 |
| T4 | Enumeration and privacy leaks on the public verifier | Someone tries tokens, looks payments up by reference, or a forwarded link exposes individual payments. | The list exists only on certificates where the worker opted in (off by default), shown in her preview, next to the existing "Anyone with this link…" notice and the 30-day default (spec 005 AC-18). Entries hold only date, amount, currency and 4 characters (AC-16). Tokens keep at least 240 bits (spec 005 AC-5). `verify_certificate` stays the only anonymous read and takes only a token (spec 006 AC-8). No RPC, index or check looks a payment up by reference, within or across accounts. | A forwarded link shows the list until it expires or is revoked. Dates and amounts of individual payments say more about her income than monthly totals. Four characters cannot move money or identify an account. | AC-15, AC-16, AC-29 |
| T5 | Downgrade from v2 to v1 | A version's reference is removed or changed so that it hashes as v1, for example to hide an ending that doesn't match. | The format is a pure function of the stored row, and "no reference" has a single encoding (null; `''` is rejected). The reference and the format tag are both hashed. UPDATE is blocked by triggers. Any change breaks the chain, invalidates that version's confirmations and makes certificates over the link report a broken chain. | A database superuser can rewrite and rehash a whole chain (spec 004 declared limit); printed digests of issued certificates still expose it. Removing a reference by correction is legitimate: a new version that both must confirm, visible in the history. | AC-12, AC-13, AC-14 |
| T6 | Replay | An old confirmation or certificate preview is replayed after a reference was added, changed or included. | Confirmations bind the version id and `seen_hash`, and count only when `seen_hash` equals the version's hash (AC-7). The database recomputes certificate content with the requested flag (AC-17). | None new. | AC-7, AC-9, AC-17 |
| T7 | Forged receipts | A fake app prints a convincing receipt with a reference. | The check is the movement in her own app or statement, never a screenshot. No image is stored or read for a reference (D5). | A convincing fake app on her own phone is beyond what Constancia can address, as with screenshots today. | AC-21, AC-25 |
| T8 | Phone, account digits or a name typed as the reference | The last 4 digits of the client's phone or masked account (receipts show `Cuenta: •••• 0000`) end up in a hashed version. | The hint says "Not a phone or account number". The digit rule keeps words out (D2). A phone ending repeats, so AC-5 warns on the second payment. No AI extraction (D5). | A one-off mistake stays in that version's history even after a correction and, if the client deletes her account, in the worker's record like the amount and date. Four digits identify no one. | AC-2, AC-4, AC-5, AC-28 |
| T9 | Stale client during a rollout | An old tab calls `correct_payment` without the new argument and drops the reference. | The default (null) keeps old clients working (expand-only migration). The new version needs the other party's confirmation, and the history shows "Reference" as changed. The current client always sends the key (AC-11). | One extra correction round. | AC-10, AC-11 |
| T10 | List and counts disagree | A confirmation lands between computing the monthly counts and the list. | Both read the same statement snapshot (`stable` functions inside one call of `prepare_certificate` or `issue_certificate`). | None. | AC-16 |
| T11 | Landlord cannot find an old movement | Nequi's app shows movement details only for the last 30 days. Older ones need a statement, which may show the movement differently. | The instruction names the statement (D8), and the date and amount still match. | Some older endings cannot be matched. This is a pilot question. | AC-21 |

### Files an implementer touches

| Path | Change | ACs |
|---|---|---|
| `migrations/20261223000000_payment_reference.sql` (new) | Everything in "Migration outline" | 3, 4, 7, 9, 12–17, 27–29 |
| `src/lib/db.types.ts` | Regenerated with `npm run db:types` | 11 |
| `src/lib/api/index.ts` | `reference` in `PaymentValues`, `Version` and `paymentColumns`; `references` in `CertificateSelection`; always send `reference` (record, correct) and `include_references` (`selectionArgs`); map the two new errors | 2, 11, 19 |
| `src/components/payment-values.ts` | Reference methods, client normalization, validation | 1, 2 |
| `src/components/payments.tsx` | `PaymentForm`: field, hint, error, clearing, repeated-ending warning, correction prefill and texts; `PaymentDetail` (also the client's `/confirm` screen and the desktop pane): fact row and hint; `VersionHistory`: changed list and ending | 1, 2, 5, 6, 8, 10 |
| `src/components/certificates.tsx` | Checkbox in `CertificateForm` (kept through `initial`); `certificate.noReferences` in `CertificatePreview` | 15, 19 |
| `src/lib/verifier/certificate.ts` | Optional `references`, `CertificateReference` type | 20, 21 |
| `src/lib/verifier/references.ts` (new) | Count, total and repeated endings, from verified content | 21, 22 |
| `src/lib/verifier/certificate-details.tsx` | "Payment references" section, last | 19, 21–23 |
| `src/app/v/verifier.css`, `src/lib/verifier/printable.module.css` | Table at 360 px and in print; tabular figures | 21, 23 |
| `src/app/v/verifier.tsx` | No change expected (the section lives in `CertificateDetails`); confirm | 20, 21 |
| `src/i18n/en.json`, `src/i18n/es-CO.json` | Strings in "UI strings" | All UI ACs |
| `src/components/demo/demo-screens.tsx` | One static line (Could) | 30 |
| `src/lib/screenshot/*`, `src/app/api/screenshot/route.ts`, `src/lib/letter/*`, `src/app/api/letter/route.ts` | No change expected; tests prove it | 25, 26 |
| `tests/db/core.test.ts` | Trailing `null` in the v1 row constructors (expected hashes untouched); v2 vectors; validation; constraint; downgrade; transitions; `has_function_privilege` with the new `record_payment` signature | 3, 4, 7, 9, 12–14, 29 |
| `tests/db/certificate.test.ts` | Opt-out shape, list rules, mismatch, JCS vector | 15–18 |
| `tests/db/data-rights-export.test.ts` | `reference` in exported versions | 27 |
| `tests/db/data-rights-deletion.test.ts` | A referenced transfer in the AC-24/25 fixture; the `('payment_version', 'reference', null)` constant | 28 |
| `tests/db/security.test.ts`, `tests/db/seed-demo.test.ts` | Existing tests pass as they are; add grant checks for the four new signatures | 29 |
| `tests/unit/core.test.ts` | Payload test gains `reference` and `include_references`; normalization cases | 2, 11 |
| `tests/unit/components.test.ts` | Field per method; fact row and hint; history | 1, 6, 10 |
| `tests/unit/certificate-ui.test.ts` | Checkbox default; payloads | 15, 19 |
| `tests/unit/verifier.test.ts`, `tests/unit/verifier-printable.test.ts` | Section, repeats, print, old content, vocabulary | 20–24 |
| `tests/unit/screenshot.test.ts`, `tests/e2e/screenshot.spec.ts` | Stub with reference-like keys and the log line (unit); the form field after a proposal (e2e) | 25 |
| `tests/unit/letter-render.test.ts`, `tests/unit/letter-generate.test.ts` | Same letter and model request with and without the list | 26 |
| `tests/unit/demo-ui.test.ts` | Static line (Could) | 30 |
| `tests/e2e/core.spec.ts` | Record with a reference, cash hides it, client review, "Doesn’t match" fix, both locales | 1, 2, 6, 8 |
| `tests/e2e/certificate-ui.spec.ts` | Issue with references | 19 |
| `tests/e2e/verifier.spec.ts` | Section at desktop and 360 px, both locales; the old fixture unchanged | 20, 21 |
| `docs/api/rpc.md`, `docs/architecture.md` §3.3 | New arguments and errors; v2 canonical form | Docs only |

Suggested TDD order: AC-12 and AC-13 (red), then the migration's column and hash; AC-3, 4, 7, 9,
14 and 29; AC-27 and 28; AC-15 to 18; then the client: AC-11, AC-1, 2, 6, 8 and 10, AC-19 to 24;
the guards AC-25 and 26; then the Should items (AC-5, AC-22) and the Could item (AC-30).

### Pilot questions (they do not block implementation)

The copy is written to be true whatever the answers are.

1. Do the payer and the receiver see the same reference for Nequi to Nequi, Daviplata,
   Bancolombia and Bre-B transfers?
2. Does each provider's statement show the reference of a movement?
3. Can a worker find and type the reference within the 30 seconds of spec 002?

### Follow-ups outside this spec's implementation

- `docs/legal/privacy.md`: list "the last 4 characters of a payment reference (optional)" among
  the payment data (legal-privacy role).
- `docs/legal/risks.md` R7 and R11: add this mitigation and decision D5.
- README, article and video (content role): "For digital payments, a landlord can find each
  payment in her own app." Never "verified by the bank".
- `docs/product/research/pilot/findings-template.md`: the pilot questions above.

## Demo

- **Video (optional, about 5 seconds):** Margaret's screen with "Reference ends in 4821", then the
  verifier's "Payment references" table and its instruction. Message: "For digital payments, the
  landlord can find each one in her own app." Record it on the local stack, or on production demo
  accounts only if Pablo separately authorizes those writes. This spec plans none.
- **At the public URL:** judges with two accounts record a Nequi payment with a reference,
  confirm it from the second account, and issue a certificate with "Include payment references".
  The live sample keeps its content, has no references, and still verifies after the migration:
  a certificate issued before the hash format changed still matches (AC-12, AC-20). `/demo` shows
  the static line (AC-30).
