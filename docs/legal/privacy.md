# Constancia privacy notice and data policy

> **DRAFT. Not reviewed by a lawyer.** Written in plain English as the source text. Before the
> pilot it needs: (1) a monitored privacy mailbox and the controller's domicile, address and phone,
> (2) a full Spanish
> (es-CO) translation, which is the version pilot users will read, and (3) review by a Colombian
> data-protection review (a free consultorio jurídico if paid counsel is unavailable). Do not publish
> this draft or collect real data while the contact, deletion and backup placeholders below remain.
> Legal analysis and launch gates: `docs/legal/legal-opinion.md`.
>
> Writing rule: short sentences, common words, one idea per line. Target: a person who reads
> WhatsApp every day but not contracts.

- Version: 0.1 (draft) · Effective from: [DATE]
- Who is responsible for your data: **Pablo Nicolás Marín** (individual controller)
- Contact for anything about your data: **pnicolasmarin2007@gmail.com**
- Domicile, address and phone: **[REQUIRED BEFORE REAL USERS. KEPT OUT OF THIS PUBLIC REPOSITORY]**
- Rights requests are handled by: **Pablo Nicolás Marín** via the email above.

---

## 1. What Constancia does

Constancia helps a person who is paid by several clients keep a record of those payments.

- She records a payment.
- The person who paid confirms it from their own account.
- She can share a summary with someone she chooses, like a landlord.

## 2. Who is who

- **Worker**: the person who gets paid and records payments. She controls which summaries she shares; both parties have rights in their own personal data.
- **Witness**: the person who paid and confirms the payments.
- **Verifier**: the person who opens a shared summary, like a landlord. Verifiers don't have an
  account.

One account can be a worker in one place and a witness in another.

## 3. What data we keep

| Data | Who gives it | Why |
|---|---|---|
| Your email | You | To send you a sign-in code. To tell you about your account. |
| Your name (as you want it shown) | You | So the other person knows who you are. |
| Language and time zone | You | To show the app in your language and with the right dates. |
| The witness's chosen or approved display name (for example "Mrs. Patricia") | The witness, after authorization **[requires spec 001 amendment]** | To show who confirmed. |
| Payments: amount, currency, date and method (cash, digital wallet, transfer or other), plus the last 4 characters of a payment reference (optional, digital payments only). No free-text note | The worker or the witness | This is the record itself. |
| Confirmations: who confirmed, or said "doesn't match", and when | The witness or the worker | This is what makes a payment "confirmed by both parties". |
| Shared summaries (certificates): months, number of confirmed payments, totals, witness names and the date each witness joined, plus optional payment details listed in section 4 | Made by the app when the worker asks | So a verifier can check it. |
| Reference letters written with AI | Made by the app when the worker asks | So the worker can attach a letter. |
| Your consent: what you accepted and when | Made by the app | We must be able to prove you agreed. |
| Kept on the worker's own phone: payments waiting to be sent, and the names of active clients | You, when you use the app | So you can write down a payment without signal. Signing out, or a session that expires, erases the names. Drafts you have not sent stay for you to sign in again. After 30 days without signing in, they are erased the next time the app connects on that phone. Deleting your account erases everything on the phone you use to delete it. On another phone, names are erased the next time the app connects, and unsent drafts the first time it connects after those 30 days |
| Technical data: sign-in sessions, browser type, IP address, page requests | Your phone sends it | To keep your account safe and the service working. |

**We do not request in payment records:** your ID number (cédula), phone number, address, bank
details, health information or information about people you care for. If optional screenshot
reading is enabled, the image may incidentally contain another person's details (see below).

There is no free-text payment note or rejection reason in the approved pilot design.

**Screenshots (if this feature is on):** if you upload a screenshot of a payment, we send it to an
AI service to read the amount, date and method. We **do not keep** the image. It may show the
payer's name or phone, so crop those out before uploading. Do not upload a third person's
identifying details without an appropriate basis. This optional feature must remain off for
the real pilot until that risk is resolved.

We never read payment references from screenshots. You enter the last 4 characters yourself.
We erase them under the same rules as amounts and dates (section 10).

## 4. Who can see what

| | Worker | Witness | Verifier (with a link) | Us (the operator) |
|---|---|---|---|---|
| Your email | Only her own | Only her own | Never | Yes |
| Each payment | Yes, hers | Only payments made by her | Only the details shared below | Yes |
| A shared summary | Yes | No | Only while the link is valid | Yes |

- A witness **only** sees the payments that involve them, never the worker's other clients.
- A verifier sees totals per month, how many payments were confirmed, and the witness
  names. If the worker includes references, the verifier also sees the amount, currency, date
  and last 4 reference characters for each confirmed payment with a reference in the summary.
  The list does not identify who paid each amount. Notes and emails stay private.
- Anyone who has a summary link or QR can open it until it expires or the worker cancels it.
  Share it only with the person who needs it.

## 5. Why we use your data (purposes)

1. To run Constancia: accounts, recording, confirming, and sharing summaries.
2. To keep it safe: stop abuse, limit how many actions per day, find errors.
3. To write a reference letter with AI, only when the worker asks.
4. **Only during the pilot, and only if you agree separately:** to measure how the app is used
   (for example, how long confirming takes) and to talk with you about your experience.

If you agree to research measurements, an event can record which payment version you opened and
when. It is linkable to your account. You can withdraw this **optional** permission by writing to
our data contact without deleting your account; future measurement stops and your research events
are erased **[IMPLEMENTATION TO VERIFY BEFORE PILOT]**. Video, voice and article use require a
different, optional authorization. Refusing either optional use does not stop you using the app.

We **do not** sell your data. We **do not** use it for ads. We **do not** give you a credit
score. We **do not** routinely send your data to DIAN, UGPP, banks or landlords on our own;
section 7 explains legally required disclosure, and section 4 explains links you choose to share.

## 6. Where your data is stored

Read aloud uses only voices the browser identifies as local. Constancia does not record, store or transmit audio for this feature.

If you choose to dictate a payment, your browser listens. It may send the audio to its own provider to turn it into
text. Constancia does not receive the audio, and it does not keep the sentence after you leave the review. You can type
instead.

Your data is stored and processed by **Amazon Web Services (AWS)** in the **United States**
(region us-east-1), which works for us as a service provider. This includes the database,
sign-in emails and the AI service (Amazon Bedrock). AWS says it does not keep the text or images
we send to the AI service and does not use them to train its models.

Before launch we must check the applicable international-processing arrangements with AWS and
explain this use at sign-up. Naming a country in the sign-up text does not by itself establish
that all processor contracts and protections are in place.

## 7. When we may have to share data

We may have to give data to a public authority acting within its legal powers, or by court order
(Ley 1581 de 2012, art. 10 and art. 13). If that happens, we only give what is asked, we check
the request is legal, and we tell you unless the law does not allow us to.

**Good to know:** payment records confirmed by both parties could be used as evidence, for
example in a dispute between a worker and the person who pays her. Constancia does not decide
what kind of relationship you have. We don't give legal or tax advice.

## 8. How long we keep data

| Data | How long |
|---|---|
| Your account and history | While you use Constancia |
| Pilot accounts | At the pilot review on 28 Feb 2027 we will decide, with notice to users, whether to continue or close the service. **[SET AND IMPLEMENT A DEFINITE END-OF-PILOT RULE BEFORE PUBLICATION]** |
| Accounts with no sign-in for 24 months | Proposed: email advance notice; delete after 30 more days. **[IMPLEMENTATION AND PURPOSE REVIEW REQUIRED]** |
| Shared summaries | They stop working after 7, 30 or 90 days, or when the worker cancels them |
| Sign-in codes | 10 minutes |
| Invitations not accepted | Expire after 7 days; the pilot should not store an invited person's identifying name without authorization **[SPEC 001 AMENDMENT REQUIRED]** |
| Server logs | 14 days |
| Optional research events | Erase when research consent is withdrawn, the account is deleted, or at the 28 Feb 2027 pilot review **[VERIFY JOB]** |
| Proof of your consent, after you delete your account | A deletion record with a reference number, the date, and which notice versions you had accepted. It has no email, name or account id, so it cannot be connected to you inside Constancia. **[PERIOD TO SET]** |
| Our log of rights requests sent by email | Kept outside the app, with your email, only to answer the request and prove we did, for the period in which a claim can be made. **[PERIOD TO SET]** |
| Backups | Deleted data may remain until backup rotation; **[MEASURE ACTUAL PERIOD BEFORE PUBLICATION]** |

## 9. Your rights

Under Colombian law (Ley 1581 de 2012) you can:

- **Know** what data we have about you and how we use it.
- **Correct** it if it is wrong. Your name and preferences can be changed in the app. A payment
  is corrected by making a new version; the old one stays marked "replaced" and never counts.
- **Ask for proof** of the consent you gave.
- **Withdraw your consent** and **ask us to delete** your data (see section 10).
- **Complain** to the Superintendencia de Industria y Comercio (SIC), after you have first asked
  us (Ley 1581, art. 16).

**How:** write to **pnicolasmarin2007@gmail.com**, or use “Delete my account” and “Download my
data” in your profile **[ONLY ONCE BUILT AND TESTED]**. Rights requests are free. We may need
to verify that you are the person concerned before disclosing or deleting account data.

**How long we take:** questions, up to 10 business days. Requests to correct or delete, up to 15
business days. If we need more time, we tell you why, and we never take more than 5 (questions) or
8 (requests) extra business days.

## 10. What happens when you delete your account

When you delete your account, we **erase** the data that identifies you, or make it anonymous so
it can no longer be connected to you. We do not keep identifying data because of a sentence in the
Terms. **[DO NOT PUBLISH THIS AS A WORKING FEATURE UNTIL SPEC 009 IS IMPLEMENTED AND TESTED.]**

**When:** immediately. If our sign-in service has a temporary failure at that moment, your sign-in
account is removed within 24 hours; your other data is already erased and your account is locked
in the meantime.

**Always erased:** your email, sign-in, name, language and time zone, your consent records (see
the deletion record in section 8), your summaries' contents, your AI letters, your usage counters
and any research events.

A payment is about two people, so what happens to it depends on your role:

- **If you are the worker:** we erase your payments, every version and every confirmation. The
  people who confirmed them no longer see them. They see a short notice that a link was closed,
  without your name.
- **If you are a witness:** the worker keeps her own payments. Your past confirmations still
  count for her, shown as "confirmed by a former witness (account deleted)". We erase your
  account, your name and the name the worker used for you, and we keep nothing that connects
  those confirmations to you or to your other links. We tell the worker that a witness left,
  without saying who. She may remember who you were; we can't erase that.

**Shared summaries** that belonged to you, or named you, stop showing their contents. **Paper
copies** that were already handed to someone can't be recalled by us.

**Copies in backups and server logs** are erased when those roll over (section 8).

The integrity check of the payment history keeps working after a deletion, because it never
contained who you are, only whether a step was taken by "the worker" or "the witness".

## 11. Children

Constancia is for people 18 or older.
Do not invite a child or include a child's personal information. Contact us if you think such
information was added so we can assess and remove it promptly.

## 12. Security

- Sign-in with a one-time code, no passwords.
- Each person only sees their own data. This is enforced in the database itself.
- A correction creates a new version both people can see. Account deletion erases or anonymizes
  data as section 10 explains.
- Summary links are long random codes that we store only in scrambled form (hashed).

No system is perfect. If we learn of a security problem that affects your data, we will tell you
and the SIC as the law requires.

## 13. Changes to this notice

If we change something important, we tell you in the app before it applies. If we want to use
your data for a new purpose, we ask you again.

---

### Notes for the team (not part of the user-facing text)

- Legal content checked against: Ley 1581 de 2012 arts. 8, 10, 13–17, 26; Decreto 1377 de 2013
  arts. 5–9, 11, 13–15, 24–25; SIC Circular Externa 005 de 2017. Links in `docs/legal/risks.md` §6.
- Decreto 1377 art. 15 minimum content of a privacy notice: controller identity and contact,
  processing and purpose, rights, how to read the full policy. Sections 1–13 cover the full policy
  (art. 13); a short notice for the sign-up screen is in `risks.md` §4.2.
- The app must link this notice from sign-up, the invitation page, the profile and the footer of
  the verifier page.
- Before publication, confirm the contact mailbox is monitored and obtain the controller's
  required domicile, address and phone details through a private channel; do not invent or publish
  them here. Decreto 1377 de 2013 art. 13 requires these details in the policy (source in
  `docs/legal/risks.md` §6). Review the publication format with counsel.
- Section 3 "screenshots" applies only if spec 007 ships. Section 5.3 only if spec 008 ships.
- Sections 8 and 10 follow Pablo's decision of 2026-12-09 and spec 009 rev. 5 (erase or
  irreversibly anonymize; no Terms-based retention). They describe the approved design; verify
  them against the implemented behavior (spec 009 AC-24) before publication.
