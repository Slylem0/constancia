---
id: 009
titulo: Data rights (delete my account, download my data, rights requests)
estado: borrador   # draft. borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Data rights (delete my account, download my data, rights requests)

> New in rev. 4 (2026-12-07). Source: `docs/legal/risks.md` R3, R15, R17 and §3 (deletion design),
> which is **not reviewed by a lawyer**. Resolves the PRD §10 question "right to deletion vs. an
> append-only history". Depends on specs 001–005 and 008 rev. 4 (free text removed; two
> documented exceptions to immutability in spec 004 AC-11 and AC-12).

## Problem
Ley 1581 de 2012 lets every data subject know, update and delete her data and revoke her
authorization at any time (art. 8). Constancia's history is append-only by design, and a
confirmed payment is a fact about **two** people: the worker's income record is also the witness's
record of what she paid. We need a deletion that removes the person, keeps the other party's
record honest, and never breaks the integrity promise.

Pilot reason: the consent form must say what "withdrawing" means in the app before anyone signs
(`docs/product/research/pilot/pilot-plan.md` §6 item 2). In the app, withdrawing is "Delete my
account".

## User and moment of use
- **Worker** (Marisol) who stops using Constancia, or wants her name off everything.
- **Witness** (Mrs. Patricia) who no longer wants to appear on Marisol's certificates.
- **Any data subject** who wants a copy of her data, or prefers to write an email instead of
  using the app.

## Scope
- Includes:
  - "Delete my account" in Profile, self-service, completed immediately;
  - what happens to each kind of data when a worker or a witness deletes (risks.md §3.2 A–C);
  - "Download my data" as a JSON file (access right);
  - a "Your data" screen with the rights-request email and the legal deadlines;
  - a deletion record kept as proof, with no email or name.
- Excludes:
  - recalling paper or screenshot copies of certificates already handed out (impossible; the UI
    says so);
  - deleting data from backups and access logs before they roll over (declared in the privacy
    notice; architecture §7.2.7: logs 14 days);
  - an in-app ticketing system for rights requests (email is the channel);
  - "pause" or "hide" modes short of deletion;
  - account recovery after deletion.

## Acceptance criteria

### Delete my account: common
- **AC-1:** Given a signed-in user, when she taps Profile > "Delete my account", then she sees this
  text verbatim (EN; es-CO translated and reviewed) before any action:
  > **Delete your account?**
  > We delete your email, your name, your certificates and your letters. Certificates you already
  > shared will show "no longer available". Copies on paper can't be recalled.
  > The people you recorded payments with keep a record of those payments, without your name,
  > while they still use Constancia.
  > This can't be undone. [Delete my account] · [Cancel]
- **AC-2:** Given the confirmation screen, when she taps "Delete my account", then the app asks for
  a fresh 6-digit email code (spec 001 AC-1) and deletes nothing until a valid code is entered.
  With a wrong or expired code it shows the spec 001 AC-2 message and nothing changes. "Cancel"
  changes nothing.
- **AC-3:** Given a valid code, when deletion runs, then it is done in one transaction by
  `suprimir_mi_cuenta()`; if any step fails, nothing is deleted and she sees "We couldn't delete
  your account. Nothing was changed. Try again or write to {privacy email}."
- **AC-4:** Given a completed deletion, when it ends, then the session is closed and she sees
  "Your account was deleted on {date}. Reference: {deletion id}." Her auth user, email, sessions
  and pending sign-in codes no longer exist: signing in with the same email creates a brand-new
  account with no access to any earlier data (test).
- **AC-5:** Given a completed deletion, when the records are inspected, then a deletion record
  exists with the pseudonymous account id, server time, role(s) held and the list of what was
  deleted, and her consent records (spec 001 AC-20) are kept; neither contains her email or name.
- **AC-6:** Given a user who is a worker in some links and a witness in others, when she deletes
  her account, then AC-7 to AC-12 apply to the links where she is the worker and AC-13 to AC-17
  to the links where she is the witness, in the same transaction.

### When the worker deletes
- **AC-7:** Given worker T deletes her account, when deletion completes, then her `perfil` row is
  kept only as a pseudonymous id, its name is replaced by the fixed label "Deleted account"
  (es-CO: "Cuenta eliminada") and her language and time zone are erased.
- **AC-8:** Given T had pending (not accepted) invitations, when deletion completes, then those
  invitations, including the display names she typed, are deleted.
- **AC-9:** Given T's certificates, when deletion completes, then active ones become withdrawn
  (spec 005 AC-15) and every certificate of T, whatever its status, has its content purged (spec
  004 AC-11); `/v#t=<token>` for any of them shows only the withdrawn, expired or revoked text
  (spec 006), never data.
- **AC-10:** Given T's letters and AI quota counters, when deletion completes, then they are
  deleted (spec 008 AC-23).
- **AC-11:** Given T's links, when deletion completes, then they become `inactivo`. Payments,
  versions and confirmations are kept, with no name attached, and spec 004 chain verification
  still returns `intact` (spec 004 AC-13).
- **AC-12:** Given witness W of a link whose worker deleted her account, when W opens her links,
  then the worker shows as "Deleted account" and W can read the payments she took part in
  (amount, date, status), read-only. Any attempt by W to confirm, correct or reject on that link
  is rejected (spec 003 AC-12).

### When a witness deletes
- **AC-13:** Given witness W deletes her account, when deletion completes, then her auth data,
  name and preferences are deleted as in AC-4 and AC-7, and the display name on each of her links
  is replaced by "Former witness 1", "Former witness 2"… (es-CO: "Testigo anterior 1"…), numbered
  per worker in order of the link's creation.
- **AC-14:** Given W's past confirmations, corrections and rejections, when deletion completes,
  then they are kept, pseudonymous, and still count for the worker exactly as before (a payment
  that was `confirmado` stays `confirmado`).
- **AC-15:** Given payments on W's links that were `declarado` (W had not confirmed), when W
  deletes, then they stay `declarado` forever and can no longer become `confirmado`.
- **AC-16:** Given active certificates of any worker that name W, when W deletes, then they become
  withdrawn, their content is purged and their letters are deleted (spec 005 AC-15, spec 004
  AC-11, spec 008 AC-23), and each affected worker sees the spec 005 AC-15 banner. Certificates
  that do not include W are untouched (test with two certificates, one with W and one without).
- **AC-17:** Given a worker who issues a new certificate after W deleted, when it includes W's
  link, then W's past confirmed payments count under "Former witness (account closed on {date})"
  (spec 005 AC-17).

### Orphaned links
- **AC-18:** Given a link where both the worker and the witness deleted their accounts, when the
  deletion maintenance job runs (daily, on the ADR-002 §9 schedule), then the link's payments,
  versions and confirmations are hard-deleted (spec 004 AC-12) and the link itself is deleted.
  With one party remaining, the job deletes nothing for that link.

### Download my data
- **AC-19:** Given a signed-in user, when she taps Profile > "Download my data", then she gets a
  JSON file, generated from what RLS lets her read, containing: her profile (email, name,
  language, time zone, sign-up date); her consent records; her links (display names, status,
  dates, role); for each link, every payment with all versions and confirmations (amount,
  currency, date, method, version number, author shown as "you" or the other party's display
  name, server times, status); her certificates (period, status, dates, short code, digest, and
  content if not purged); her letters (language, purpose, origin, date, final text).
- **AC-20:** Given the downloaded JSON, when it is inspected, then it contains no other user's
  email, no internal id of another account, and nothing from links she is not a party to (test
  with two unrelated links).
- **AC-21:** Given the file, when it is named, then its name is `constancia-my-data-{YYYY-MM-DD}.json`
  and its keys are in English; it is the same whatever the UI language.

### Rights requests and deadlines
- **AC-22:** Given any user (signed in or not), when she opens "Your data" (from Profile and from
  the privacy notice footer), then she sees, in her language: the controller's name, the privacy
  email `{privacy email}`, the rights she has (know, update, correct, delete, revoke, get proof of
  authorization, complain to the SIC), and these deadlines: "We answer questions within 10
  business days (up to 5 more if we tell you why) and claims, including deletion requests by
  email, within 15 business days (up to 8 more if we tell you why)." The two in-app actions (AC-1,
  AC-19) are linked from the same screen.
- **AC-23:** Given the "Your data" screen and the deletion screen, when rendered, then they also
  say: "Copies kept in backups and server logs are erased when those roll over, within {backup
  period}." `{backup period}` is filled by the architect (risks.md §3.2 D); the screen cannot ship
  with the placeholder (i18n test fails on a literal `{backup period}`).

## Design and technical notes
- Legal basis and the full deletion tables: `docs/legal/risks.md` §3. Two points are
  **[ASK A LAWYER]**: whether the Terms clause ("confirmations are lasting statements in the other
  party's record") is a valid contractual duty to remain (Decreto 1377 art. 9), and whether the
  pseudonymous ledger is acceptable when the other party knows who the person is.
- Because specs 002 and 003 rev. 4 removed free text, there are no notes or reasons to redact;
  the salted-commitment design of risks.md §3.3 is not needed.
- `suprimir_mi_cuenta()` is a `security definer` function, the only path (with the maintenance job)
  allowed to use the spec 004 AC-11 and AC-12 exceptions. Deleting the managed Better Auth user is
  **[NOT CONFIRMED]**: the architect must check that the Amplify-managed auth exposes user
  deletion; if not, this spec is blocked and Pablo is told.
- Display names typed for unaccepted invitations are also purged on a schedule (spec 001 AC-19).
- Email requests (process, not code): Pablo (or the named controller) answers from the privacy
  mailbox; for a deletion request by email, he verifies the sender controls the account's email,
  runs the same function through an operator path, and replies with the deletion reference. Each
  request is logged outside the repo with received date, type and due date. During the pilot,
  manual handling is acceptable for "Download my data" if AC-19 is not built yet.
- Pilot participants have the same rights. In the pilot consent, "withdrawing from the app" means
  AC-1 to AC-18; withdrawing research or image consent is separate and does not delete the account
  (PRD §5).
- Priority: AC-1 to AC-18 and AC-22 are **Must** before the pilot starts (14 Dec). AC-19 to AC-21
  are **Should** (manual by email until built). AC-23 is Must once the backup period is known.

## How it is demonstrated
Not in the 3-minute video. In the README and article, one paragraph: "You can delete your
account; the other party keeps a nameless record of the payments you shared, and shared
certificates stop showing data." At the public URL, judges can create a demo witness, confirm a
payment, delete the witness and see the worker's certificate become "no longer available" and the
history show "Former witness 1".
