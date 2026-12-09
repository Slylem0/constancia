# Constancia terms of use

> **DRAFT. Not reviewed by a lawyer.** Plain-English source text. Before the pilot it needs: the
> monitored contact mailbox, a full Spanish (es-CO) translation (the version pilot users
> read), and review through free official help if paid counsel is unavailable. Do not use this
> draft with real users until the implementation gates in `docs/legal/legal-opinion.md` are
> addressed (the retention question is resolved by spec 009 rev. 5; its implementation is not yet
> verified). Reasons behind each clause: `docs/legal/risks.md`.

- Version: 0.1 (draft) · Effective from: [DATE]
- Operator: **Pablo Nicolás Marín** (individual) · Contact: **pnicolasmarin2007@gmail.com** (confirm monitored before publication)

---

## 1. In short

- Constancia keeps a record of payments **confirmed by both parties**: the person who was paid and
  the person who paid.
- It is **not** an official document, an employment certificate, an income certification or a
  bank statement.
- We **don't check** who people really are or where the money came from.
- Use it honestly. Recording fake payments to fool someone can be a crime.
- It is free. It is a hackathon project in a pilot, so it may change or stop.

## 2. Who can use it

- You must be 18 or older.
- You need an email address you control. We send sign-in codes there.
- One account per person. Don't create accounts for other people.

## 3. What each person does

**Worker** (the person who gets paid)
- Records each payment: amount, date and how it was paid.
- Invites each person who pays her to be a witness.
- Decides what to share, with whom, and for how long. She can cancel a shared summary at any time.

**Witness** (the person who paid)
- Checks each payment and taps **Confirm**, **Doesn't match** (and says the right amount or date)
  or **I don't recognise this payment**.
- Only sees the payments that involve them.
- Can leave at any time. Payments already confirmed stay in the worker's history, with nothing
  that connects them to the witness (see section 6).

**Verifier** (for example, a landlord)
- Opens a summary with a link or QR, without an account.
- Decides on their own how much to trust it.

## 4. What a confirmation means, and what it doesn't

When both people confirm a payment, it means **two different accounts said the same amount and
date**. That is all.

It does **not** mean:
- that we checked anyone's identity;
- that we checked the money moved, or where it came from;
- what kind of legal relationship the parties have or what obligations they owe;
- that any authority, bank or court must accept the summary or reach a particular conclusion.

**For witnesses, please read this before accepting:** confirming does not itself create or rule
out an employment relationship. It creates a record that you paid this person on those dates;
it may be used as evidence about work, including in a dispute. Your duties, if any, depend on
the actual arrangement, not this app's labels. If unsure about labor or social-security duties,
seek advice before confirming. We don't give legal or tax advice.

## 5. Your promises

You agree to:
- record and confirm only real payments, with the real amount and date;
- say "Doesn't match" or "I don't recognise this payment" when something is wrong;
- use only your own account, and not act as a witness for yourself (for example with a second
  email);
- not write health details, ID numbers or other people's private information in notes;
- not try to break, overload or get around the app's limits and protections;
- not use Constancia to deceive anyone.

Using a summary made with fake payments to get a lease, a loan or anything else may be a crime in
Colombia (for example, fraud or forgery of a private document). We can close accounts that break
these rules.

## 6. Payments can't be quietly changed

- A recorded payment is never edited. A correction creates a **new version** that both people must
  confirm again. Old versions stay visible to both, marked "replaced", and never count.
- A confirmation records what your account stated about a payment. Leaving a link ends future
  confirmations. A correction is marked as a new version.
- **If you delete your account, we erase you.** These Terms do not ask you to let us keep data that
  identifies you after you leave. What happens to shared payments:
  - **If the worker deletes her account,** her payments and their confirmations are erased. The
    witness no longer sees them.
  - **If a witness deletes their account,** the worker keeps her own payments. The witness's past
    confirmations still count, marked "confirmed by a former witness (account deleted)", with no
    name, email or account attached. The worker may remember who it was, but Constancia keeps
    nothing that connects the record to that person.
- A shared summary that belonged to, or named, a deleted account stops showing its contents.
  Paper copies already given to others cannot be recalled. See privacy notice, sections 9–10.

## 7. Shared summaries (certificates)

- The worker chooses the period, the witnesses and how long the link works (7, 30 or 90 days).
- **Anyone with the link or QR can open it** until it expires or is cancelled.
- A summary shows totals per month, how many payments were confirmed by both parties, how many
  were not, and each witness's name and the date their account was created. It never shows single
  payments, notes or emails.
- Each summary has a code. If someone has a printed copy, they can check the code on the screen.
- If the worker cancels a summary or deletes her account, the link shows it is no longer valid.
  We can't recall paper copies.

## 8. AI features

- **Reference letter:** the AI writes the words; the numbers come only from the summary, put in
  by our code. Read the letter before you share it. It has the same limits as the summary.
- **Screenshot reading (if available):** the AI suggests the amount and date. You must check them.
  Nothing is saved until you tap "Record payment". We don't keep the image.
- AI can make mistakes. You are responsible for what you record and share.

## 9. Availability

Constancia is free, provided "as is", as part of a hackathon pilot. It may be slow, paused for
maintenance, changed or shut down. If we plan to shut it down, we will try to tell you at least 30
days before, so you can save what you need. [PROPOSAL]

## 10. Responsibility

- We are responsible for running Constancia with reasonable care and for protecting your data as
  described in the privacy notice.
- We are **not** responsible for decisions that verifiers, landlords or others make using a
  summary, or for fake payments recorded by users who agreed to lie.
- Nothing in these terms limits rights that Colombian law gives you and that can't be waived
  (for example, under the consumer statute, Ley 1480 de 2011). [LAWYER TO REVIEW THIS SECTION]

## 11. Your data

How we use your data, where it is stored (Amazon Web Services, United States) and your rights
are in the **privacy notice**. You can delete your account from your profile, or write to the
privacy contact. [DO NOT PUBLISH THE PROFILE ACTION AS AVAILABLE UNTIL SPEC 009 IS IMPLEMENTED AND
TESTED.]

## 12. Changes

If we change these terms in an important way, we tell you in the app before the change applies.
If you don't agree, you can delete your account.

## 13. Law and contact

These terms follow the laws of Colombia. [LAWYER: confirm governing law and forum given where the
operator is established.] Questions: **pnicolasmarin2007@gmail.com**.

---

### Notes for the team (not user-facing)

- Section 4 "For witnesses" must also appear, shorter, on the invitation screen
  (`risks.md` §4.1). Spec 001 AC-8's current text "This is not a contract." is not enough on its
  own.
- Section 6 follows Pablo's decision of 2026-12-09 and spec 009 rev. 5: deletion erases or
  irreversibly anonymizes; no clause relies on the "contractual duty to remain" exception in
  Decreto 1377 de 2013 art. 9. Re-check this text against the implemented behavior (spec 009
  AC-24) before real data is collected.
- Section 5 crime references: Código Penal (Ley 599 de 2000) arts. 246 and 289. Keep the wording
  general ("may be a crime"); we are not qualifying anyone's conduct.
- Never use in this text or its translation: verified income, official, employer, salary,
  certificado laboral, certificación de ingresos (see `risks.md` §2).
- Replace pnicolasmarin2007@gmail.com with a working mailbox before publication; controller contact details
  still need counsel's review (privacy notice, section 13 team notes).
