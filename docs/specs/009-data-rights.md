---
id: 009
title: Data rights (delete my account, download my data, rights requests)
status: approved   # draft | approved | implemented | rejected
author: product-manager
date: 2026-12-09
---

# Data rights (delete my account, download my data, rights requests)

> New in rev. 4 (2026-12-07). Source: `docs/legal/risks.md` R3, R15, R17 and §3 (deletion design).
>
> **Rev. 8 (2026-12-22, [spec 013](013-payment-reference.md), effective once 013 is approved): the export includes each version's `reference`; erasure treats it like amount and date, and AC-25 counts a null reference as a constant.**
>
> **Rev. 7 (2026-12-09): AC-17 keeps the "new account" flag after witness deletion
> (`witness_was_new`), approved by Pablo after the security review.**
>
> **Rev. 6 (2026-12-09): AC-3, AC-4, AC-24 and design notes amended per ADR-003 (accepted by
> Pablo): two-step deletion, database transaction then auth user, with a retried sweep.**
>
> **Rev. 5 (2026-12-09): amended per Pablo 2026-12-09** (`docs/team/pending-decisions.md`).
> Trigger: `docs/legal/legal-opinion.md` gate 3 and Q4. A Terms clause does not safely justify
> keeping a linkable pseudonymous ledger, and "pseudonymous" is not "anonymous" when the other
> party knows who the person was. Pablo's decision: on account deletion, the person's
> confirmations and any data that can identify them are **erased or irreversibly anonymized**. Nothing linkable
> is kept on the strength of the Terms.
> - **Worker deletes:** her links, payments, versions and confirmations are **hard-deleted**, not
>   kept for the witness (AC-7 to AC-12 rewritten). The history is hers. A nameless copy kept for
>   the witness was exactly the linkable ledger the opinion warns about.
> - **Witness deletes:** the worker keeps her own payments. The witness's confirmations stay as
>   facts with no person attached, shown as "Former witness (account deleted)" (AC-13 to AC-17
>   rewritten). The date the account closed is no longer shown anywhere.
> - **Compatibility with spec 004:** the hash chain now carries the author's **role in the link**
>   (`worker`/`witness`), never an account id. Identity lives only in mutable columns outside the
>   hashed payload, so erasing it leaves every surviving hash `intact` (new AC-24, AC-25).
> - AC-5 changed: the deletion record and consent proof keep no account id. AC-18 changed: no
>   orphan job (worker deletion already removes the link). New: AC-24 (no residue), AC-25
>   (cross-link unlinkability), AC-26 (honest disclosure to the other party).
> - Matching edits: spec 004 rev. 5 (AC-2, AC-3, AC-4, AC-7, AC-11, AC-12, AC-13) and spec 005
>   rev. 5 (AC-15, AC-17). Spec 006 AC-14 needs the same label change as spec 005 AC-17 (not
>   edited here; see the delivery).
> - **Already built:** `migrations/20261209025608_core_ledger.sql` stores `auth.uid()` in the
>   hashed `payment_version.author_id` and in `confirmation.signer_id`. This must change before
>   any real data is collected. Only demo data exists (Pablo, 2026-12-09), so demo rows may be
>   reset. See "Implementation notes for the backend engineer".

## Problem
Ley 1581 de 2012 lets every data subject know, update and delete their data and revoke their
authorization at any time (art. 8). Constancia's history is append-only by design, and a
confirmed payment is a fact about **two** people. We need a deletion that really removes the
person, leaves the other party's record honest, and never breaks the integrity promise.

Pilot reason: the consent form must say what "withdrawing" means in the app before anyone signs
(`docs/product/research/pilot/pilot-plan.md` §6 item 2). In the app, withdrawing is "Delete my
account". The hackathon runs on demo data. A real pilot starts only after the legal-opinion
gates, and this spec closes gate 3 on the product side.

## User and moment of use
- **Worker** (Emily) who stops using Constancia, or wants her name off everything.
- **Witness** (Karen Hughes) who no longer wants to appear on Emily Carter's certificates.
- **Any data subject** who wants a copy of their data, or prefers to write an email instead of
  using the app.

## Scope
- Includes:
  - "Delete my account" in Profile, self-service, completed immediately (sign-in account within
    24 hours if the auth service fails at that moment, ADR-003);
  - what happens to each kind of data when a worker or a witness deletes;
  - "Download my data" as a JSON file (access right);
  - a "Your data" screen with the rights-request email and the legal deadlines;
  - a deletion record kept as proof, with no account id, email or name.
- Excludes:
  - recalling paper or screenshot copies of certificates already handed out (impossible; the UI
    says so);
  - erasing what the other party remembers or noted outside Constancia (the UI says so);
  - deleting data from backups and access logs before they roll over (declared in the privacy
    notice; architecture §7.2.7: logs 14 days);
  - an in-app ticketing system for rights requests (email is the channel);
  - "pause" or "hide" modes short of deletion;
  - account recovery after deletion.

## Definitions
- **Identifying data** of an account: its auth user id, email, sessions, sign-in codes, profile
  (name, language, time zone, sign-up date), any display name that refers to it (including the
  name the worker typed for a witness), its consent rows, quota counters, research events (spec
  010), and **any column that stores its account id**.
- **Anonymized** means no remaining row holds identifying data of the deleted account. No key,
  hash or table in Constancia can restore the link. A random value generated for this purpose
  and never derived from the account id or email is not identifying.

## Acceptance criteria

### Delete my account: common
- **AC-1 (changed in rev. 5: text):** Given a signed-in user, when they tap Profile > "Delete my
  account", then they see this text verbatim (EN; es-CO translated and reviewed) before any action:
  > **Delete your account?**
  > We erase your email, your name, your certificates and your letters.
  > If you recorded payments as a worker, we erase them too, with their confirmations. The people
  > who confirmed them will no longer see them.
  > If you confirmed payments as a witness, the worker keeps her own payments, marked "confirmed
  > by a former witness (account deleted)". We keep nothing that connects them to you.
  > Certificates you shared, or that named you, will show "no longer available". Copies on paper
  > can't be recalled.
  > This can't be undone. [Delete my account] · [Cancel]
- **AC-2:** Given the confirmation screen, when they tap "Delete my account", then the app asks for
  a fresh 6-digit email code (spec 001 AC-1) and deletes nothing until a valid code is entered.
  With a wrong or expired code it shows the spec 001 AC-2 message and nothing changes. "Cancel"
  changes nothing.
- **AC-3 (amended by ADR-003):** Given a valid code, when deletion runs, then `delete_my_account()`
  erases and anonymizes all application data in **one database transaction** and locks the
  account. If that transaction fails, nothing is deleted and they see "We couldn't delete your
  account. Nothing was changed. Try again or write to {privacy email}." The sign-in account is
  then deleted through the Amplify auth admin API (ADR-003). That step is idempotent and retried
  automatically, and the locked account can read or change nothing in the meantime.
- **AC-4:** Given a completed deletion, when it ends, then the session is closed and they see
  "Your account was deleted on {date}. Reference: {deletion id}." (Amended by ADR-003.) Their auth
  user, email, sessions and sign-in accounts are deleted immediately, or, if the auth service fails
  at that moment, within 24 hours, during which the account is locked (every request returns
  `account_deleted`, and signing in shows "Your account is being deleted"). The code used to
  confirm deletion is consumed. Any other pending code expires within its lifetime (10 minutes)
  and can only open a brand-new account. Signing in with the same email after deletion creates a
  brand-new account with no access to any earlier data (test, including a run where the auth step
  is forced to fail and the sweep completes it).
- **AC-5 (changed in rev. 5: no account id kept):** Given a completed deletion, when the records
  are inspected, then exactly one deletion record exists with a random `deletion id` (not derived
  from the account), server time, role(s) held, counts of what was erased per kind, and the
  notice versions and dates the person had accepted (spec 001 AC-20). It holds **no** account id,
  email, name or link id. The person's consent rows are deleted; the deletion record is the
  only proof kept that authorization existed.
- **AC-6:** Given a user who is a worker in some links and a witness in others, when they delete
  their account, then AC-7 to AC-12 apply to the links where they are the worker and AC-13 to
  AC-17 to the links where they are the witness, in the same transaction.

### When the worker deletes
- **AC-7 (changed in rev. 5):** Given worker T deletes her account, when deletion completes, then
  her `profile` row is deleted (no "Deleted account" tombstone is kept).
- **AC-8:** Given T had pending (not accepted) invitations, when deletion completes, then those
  invitations, including the display names she typed, are deleted.
- **AC-9 (changed in rev. 5: owner reference erased):** Given T's certificates, when deletion
  completes, then active ones become withdrawn (spec 005 AC-15). Every certificate of T, whatever
  its status, has its content purged **and its owner reference erased** (spec 004 AC-11). Its
  certificate-to-link rows are deleted. `/v#t=<token>` for any of them shows only the withdrawn,
  expired or revoked text (spec 006), never data.
- **AC-10:** Given T's letters and AI quota counters, when deletion completes, then they are
  deleted (spec 008 AC-23).
- **AC-11 (changed in rev. 5: hard delete):** Given T's links (as worker), when deletion
  completes, then each link and its payments, versions and confirmations are hard-deleted in the
  same transaction (spec 004 AC-12). No chain is left to verify for those links. A link of T's
  where T is the witness is untouched by this AC (AC-6).
- **AC-12 (changed in rev. 5):** Given witness W of a link whose worker deleted her account, when
  W opens "My links", then that link is gone and W sees once the notice "A link was closed because
  the other person deleted their account. Its payments were erased." (es-CO: "Un vínculo se cerró
  porque la otra persona eliminó su cuenta. Sus pagos se borraron."). The notice names no one.
  Any API call by W on that link's former ids returns not-found (test).

### When a witness deletes
- **AC-13 (changed in rev. 5):** Given witness W deletes her account, when deletion completes,
  then her identifying data is deleted as in AC-4 and AC-7. On each link where she was the
  witness, the stored witness account id and the display name are erased. The worker sees the
  label "Former witness (account deleted)" (es-CO: "Testigo anterior (cuenta eliminada)"). When
  a worker has more than one such link, they are numbered per worker in the link's creation
  order: "Former witness 2 (account deleted)".
- **AC-14 (changed in rev. 5: anonymized, not pseudonymous):** Given W's past confirmations,
  corrections and rejections, when deletion completes, then they are kept as facts tied only to
  the role `witness` of that link, with no account id. They still count for the worker exactly as
  before: a payment that was `confirmado` stays `confirmado`.
- **AC-15:** Given payments on W's links that were `declarado` (W had not confirmed), when W
  deletes, then they stay `declarado` forever and can no longer become `confirmado`.
- **AC-16:** Given active certificates of any worker that name W, when W deletes, then they become
  withdrawn, their content is purged and their letters are deleted (spec 005 AC-15, spec 004
  AC-11, spec 008 AC-23), and each affected worker sees the spec 005 AC-15 banner. Certificates
  that do not include W are untouched (test with two certificates, one with W and one without).
- **AC-17 (changed in rev. 5: no closing date):** Given a worker who issues a new certificate
  after W deleted, when it includes W's link, then W's past confirmed payments count under
  "Former witness (account deleted)" (spec 005 AC-17), with no name, sign-up date or closing date.
  **(Rev. 7, Pablo 2026-12-09)** The spec 005 AC-16 "new account" flag survives deletion: before
  erasing W, the deletion transaction stores on the link one non-identifying boolean,
  `witness_was_new` (true when W's account was created less than 30 days before W's first
  confirmation on that link). New certificates keep showing the flag next to "Former witness" when
  it is true, so deleting a second account cannot hide a self-confirmation pattern. The boolean is
  the only fact kept; the AC-24 residue scan still finds no id, email, name or date of W. Tests:
  29 days → flag survives deletion; 30 days → no flag; residue scan unchanged.

### No residue
- **AC-18 (changed in rev. 5: replaces the orphaned-link job):** Given a link where the witness
  deleted first and the worker deletes later, when the worker's deletion completes, then the link
  and its rows are hard-deleted by AC-11. No scheduled orphan job exists or is needed.
- **AC-24 (new, rev. 5) No residue:** Given a test database with worker T, witness W, two links,
  confirmed and corrected payments, a certificate, a letter, consent rows and quota counters,
  when T deletes and then W deletes (and, in a second run, W first then T), then a scan of every
  table and column in `public` and `private` finds no occurrence of T's or W's account id,
  email, name or display name. Chain verification on every remaining link returns `intact`.
  (ADR-003) The scan runs after the sign-in account step. A second run forces that step to fail.
  The scan then finds the deleted account's id only in `private.erased_account`, and finds nothing
  after the sweep runs.
- **AC-25 (new, rev. 5) Cross-link unlinkability:** Given witness W confirmed payments on links
  of two different workers A and B, when W deletes, then the rows of A's link and B's link share
  no value except constants (role labels, statuses, currencies, methods). Nothing left in the
  database shows that the same person was the witness on both links (test: join every column of
  A's link rows against B's).
- **AC-26 (new, rev. 5) Honest disclosure to the other party:** Given a worker whose witness
  deleted their account, when she next opens the app, then she sees once "One of your witnesses
  deleted their account. Their past confirmations still count, but no longer show who they were.
  Certificates that named them were withdrawn." (es-CO: "Una de tus personas testigo eliminó su
  cuenta. Sus confirmaciones anteriores siguen contando, pero ya no muestran quién era. Las
  constancias que la nombraban fueron retiradas.").

### Download my data
- **AC-19:** Given a signed-in user, when they tap Profile > "Download my data", then they get a
  JSON file, generated from what RLS lets them read, containing: their profile (email, name,
  language, time zone, sign-up date); their consent records; their links (display names, status,
  dates, role); for each link, every payment with all versions and confirmations (amount,
  currency, date, method, version number, author shown as "you" or the other party's display
  name or "Former witness (account deleted)", server times, status); their certificates (period,
  status, dates, short code, digest, and content if not purged); their letters (language,
  purpose, origin, date, final text).
- **AC-20:** Given the downloaded JSON, when it is inspected, then it contains no other user's
  email, no internal id of another account, and nothing from links they are not a party to (test
  with two unrelated links).
- **AC-21:** Given the file, when it is named, then its name is `constancia-my-data-{YYYY-MM-DD}.json`
  and its keys are in English; it is the same whatever the UI language.

### Rights requests and deadlines
- **AC-22:** Given any user (signed in or not), when they open "Your data" (from Profile and from
  the privacy notice footer), then they see, in their language: the controller's name, the
  privacy email `{privacy email}`, the rights they have (know, update, correct, delete, revoke,
  get proof of authorization, complain to the SIC), and these deadlines: "We answer questions
  within 10 business days (up to 5 more if we tell you why) and claims, including deletion
  requests by email, within 15 business days (up to 8 more if we tell you why)." The two in-app
  actions (AC-1, AC-19) are linked from the same screen.
- **AC-23:** Given the "Your data" screen and the deletion screen, when rendered, then they also
  say: "Copies kept in backups and server logs are erased when those roll over, within {backup
  period}." `{backup period}` is the **observed** period filled by the architect (risks.md §3.2 D),
  not a proposed one. The screen cannot ship with the placeholder (i18n test fails on a literal
  `{backup period}`).

## Design and technical notes
- **Why this keeps the other party's record honest.** Worker deletion: the history exists for the
  worker, who chose to erase it. The witness loses only a view of payments they made, which they
  can download beforehand (AC-19) and which their own bank or wallet records also show. Witness
  deletion: the worker's income record is her own data. What we keep is the fact "the witness of
  this link confirmed this version", with no person attached. The worker may remember who it
  was; Constancia keeps nothing that does, and the UI says so (AC-1, AC-26). This is the
  "deletion path that erases the former person's linkable data, with appropriate disclosure to
  the other party" of `docs/legal/legal-opinion.md` gate 3.
- **Why the chain survives (spec 004 rev. 5).** The hashed payload contains only the role of the
  author in the link (`worker` or `witness`), never an account id, email or name. A link has
  exactly one worker and at most one witness for its whole life, so the role identifies the
  author within the link as well as an account id did. Who holds each role lives in
  `link.worker_id` / `link.witness_id` and `link.display_name`, which are not hashed. Erasing them
  changes no hash, so verification stays `intact` (spec 004 AC-13). Hard-deleting a whole link
  (AC-11) removes the complete chain, so no partial chain is left to break.
- **Why not a per-link random party id.** It would also work, but adds a table and gains nothing
  over the role, because a link never changes parties. The role is the smallest design that
  satisfies AC-24 and AC-25.
- `delete_my_account()` is a `security definer` function. It is the only path allowed to use the
  spec 004 AC-11 and AC-12 exceptions. Deleting the auth user is confirmed
  (ADR-003): Amplify Gen 3 deletes users only through the CLI or `createServerAdmin` from server
  code, so deletion is two steps: the database transaction (erasure, deletion record and lock),
  then `deleteUser` from the `/api/account/delete` route, with a daily retry sweep.
- Display names typed for unaccepted invitations are also purged on a schedule (spec 001 AC-19).
- Research events (spec 010 AC-9) are deleted in the same transaction.
- Email requests (process, not code): Pablo (or the named controller) answers from the privacy
  mailbox. For a deletion request by email, he verifies the sender controls the account's email,
  runs `operator_delete_account(user_id)` (service_role only), then the sweep or
  `aws amplifygen3 backend user delete --env production --id <id> --yes`, and replies with the deletion reference. Each
  request is logged outside the repo with received date, type and due date, and that log is the
  only place the deletion id meets an email. It is kept for the legal claim period and then
  erased.
- Pilot participants have the same rights. In the pilot consent, "withdrawing from the app" means
  AC-1 to AC-18 and AC-24 to AC-26. Withdrawing research or image consent is separate and does
  not delete the account (PRD §5).
- Priority: AC-1 to AC-18, AC-22 and AC-24 to AC-26 are **Must** before any real data. AC-19 to
  AC-21 are **Should** (manual by email until built). AC-23 is Must once the backup period is
  known. For the hackathon demo (demo data only), AC-1 to AC-17 and AC-24 are the target.

## How it is demonstrated
Not in the 3-minute video. In the README and article, one paragraph: "Deleting your account
really erases you. A worker's history goes with her. A witness's past confirmations keep counting
for the worker, but nothing connects them to the witness any more. The hash chain still verifies,
because it never contained who you were, only your role." At the public URL, judges can create a
demo witness, confirm a payment, delete the witness and see the worker's certificate become "no
longer available" and the history show "Former witness (account deleted)".

## Implementation notes for the backend engineer
Outcome-level guidance; the architect owns the final design. Data is demo-only, so demo rows may
be truncated and re-seeded.

1. **Stop hashing the account id.** In `private.insert_version` (and every caller), write the
   author's role (`'worker'` or `'witness'`, derived from `link.worker_id`/`link.witness_id`) into
   `payment_version.author_id`, not `auth.uid()`. Consider renaming the column `author_role` with a
   `check (author_role in ('worker','witness'))`. The JCS key may stay `author_id` (architecture
   §3.3 already shows `"author_id":"worker"`); bump the format tag `v` if the key changes.
2. **Confirmations.** `confirmation.role` already exists; drop `signer_id` (or stop writing the
   account id to it). Code that compares `actor = current_version.author_id`
   (`core_rpc.sql` ~line 381) must compare the caller's role in the link instead.
3. **Test vectors** (`tests/db/core.test.ts`, spec 004 AC-4): replace `ledger-worker` /
   `ledger-witness` author values with `worker` / `witness` and regenerate expected hashes.
4. **Witness deletion.** Null `link.witness_id` and replace `link.display_name` with a constant
   (render the "Former witness" label from i18n, not stored text). The existing checks
   `(witness_id is null) = (accepted_at is null)` and `status = 'invited'` ⇔ no witness must allow a
   new terminal status (e.g. `'closed'`) with `witness_id` null. `witness_closed_at` may stay as an
   internal timestamp but is never rendered (AC-17).
5. **Worker deletion.** Delete, in order: `certificate_link` rows of her certificates, letters,
   confirmations, versions, payments, consent rows of her links, invitations, links. Then purge
   certificate content and set `certificate.worker_id` to null (nullable column; the
   `guard_certificate` trigger must allow only this transition inside `delete_my_account()`).
6. **Both roles.** Delete `profile`, `quota_usage`, `consent` rows (after copying versions and
   dates into the deletion record), research events, then insert the tombstone.
   The route deletes the auth user (ADR-003).
7. **Guards.** The immutability triggers stay. Allow the exceptions only when a transaction-local
   setting set by `delete_my_account()` is present, and test that the same statements fail
   outside it (spec 004 AC-11, AC-12).
8. **Tests to write first:** AC-24 (whole-schema residue scan for ids, emails and names, in both
   deletion orders), AC-25, spec 004 AC-13 (`intact` after witness deletion), AC-3 (atomic
   rollback on an injected failure), AC-4 (re-signup sees nothing).
