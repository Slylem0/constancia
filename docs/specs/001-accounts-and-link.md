---
id: 001
title: Accounts and worker–witness link
status: approved   # draft | approved | implemented | rejected
author: product-manager
date: 2026-12-07
---

# Accounts and worker–witness link

> Rev. 3 (2026-12-07): passwordless sign-in with a 6-digit code (ADR-002 §7); the Basic plan does
> send Auth emails; data authorization under Ley 1581 de 2012 (Colombia); bilingual app
> (English default, Spanish es-CO).
>
> Rev. 4 (2026-12-07, legal review `docs/legal/risks.md` R1, R4, R6): AC-3 changed (authorization
> text names AWS in the USA, records the notice version; separate 18+ checkbox); AC-4 changed
> (display-name hint); AC-8 changed ("This is not a contract." replaced by an honest notice). New:
> AC-17 to AC-20 (age, display-name validation, purge of unaccepted display names, notice
> version). Nothing of this spec is built yet, so no code or test changes.

>
> Rev. 5 (amended per Pablo 2026-12-09): Google sign-in alongside the existing email-code flow.
>
> Rev. 6 (amended per Pablo 2026-12-20): sign-in becomes its own page, `/sign-in` (new AC-25 to
> AC-28). Only presentation and routing change. Methods, tokens, redirects and sessions are the
> same as in rev. 5.

> Rev. 7 (2026-12-21): sign-in returns to a clean URL (AC-23 and AC-29).
>
> Rev. 8 (2026-12-21): each sign-in resumes its own destination (AC-29).
>
> Rev. 9 (2026-12-22): bounded sign-in startup and recovery (AC-30).

## Problem
A co-signature is only worth something if **another account**, different from the worker's,
confirms it. If she could open the link and confirm her own payments, the certificate would be
worthless (critique A1 in `r3-pm.md`). Each witness needs their own account and an explicit link
with the worker.

## User and moment of use
- **Worker** (Marisol, a caregiver in Bogota paid per shift by three households; the same applies
  to any trade with recurring clients): creates her account on day one and sends a WhatsApp
  invitation to each household that pays her.
- **Witness** (Mrs. Patricia, who pays Marisol's Tuesday shifts): opens the invitation in
  WhatsApp's in-app browser, signs in with the 6-digit code sent to her email, with no password,
  and accepts being Marisol's witness.

## Scope
- Includes:
  - passwordless sign-up and sign-in: 6-digit email code, Google when configured, and the existing magic link fallback;
  - a dedicated sign-in page at `/sign-in` (AC-25 to AC-28);
  - data-processing authorization (Ley 1581 de 2012) and an 18+ declaration at sign-up;
  - language choice (English or Spanish es-CO), saved per user;
  - single-use invitation link;
  - accepting the invitation;
  - list of links;
  - the witness leaving a link.
- Excludes:
  - passwords or passkeys in production;
  - legal identity verification (Colombian national ID card) and age verification (age is self-declared, AC-17);
  - automatic SMS or WhatsApp (the worker shares the link);
  - invitation emails sent by the app;
  - account recovery beyond what the auth provider offers.

## Acceptance criteria

- **AC-1:** Given a visitor without an account, when she enters her email, receives a 6-digit code
  and enters it before it expires (10 minutes), then an account is created with the email marked
  as verified and its sign-up date (server time). No password is requested.
- **AC-2:** Given an expired or wrong 6-digit code, when the visitor enters it, then no session is
  opened and she sees "The code is invalid or expired; request a new one" (es-CO: "El código no es
  válido o venció; pide otro").
- **AC-3 (changed in rev. 4):** Given a newly created account, when she completes her profile,
  then she sees two separate checkboxes, both **unticked by default**, and cannot continue until
  both are ticked:
  1. the data-processing authorization, verbatim (EN): "I authorize {operator name} to process my
     data (email, name, and the payments I record or confirm) to run Constancia, as described in
     the privacy notice. My data is stored with Amazon Web Services in the United States." with a
     link to the privacy notice (Ley 1581 de 2012); es-CO translation reviewed by the content
     team;
  2. "I am 18 or older." (es-CO: "Tengo 18 años o más.").
  The acceptance is recorded with server time and the version id of the privacy notice shown
  (AC-20). A test asserts that neither box is pre-ticked and that the profile cannot be saved
  with either one unticked.
- **AC-4 (changed in rev. 4):** Given a worker with a session, when she creates an invitation with
  a display name for the witness ("Mrs. Patricia"), then the display-name field shows the helper
  "Use a short name you both recognise, like 'Mrs. Patricia'. No surnames, phone numbers or ID
  numbers." (es-CO: "Usa un nombre corto que ambas partes reconozcan, como 'Doña Patricia'. Sin
  apellidos, teléfonos ni números de cédula."), and she gets a link with an unpredictable token
  (≥ 128 bits of entropy) that expires after 7 days, and a "Share on WhatsApp" button.
- **AC-5:** Given a valid invitation link opened without a session, when the visitor tries to
  accept it, then the system asks her to sign in first and does not create the link until
  then. She can use the email code in the same tab or choose Google where AC-21 allows it.
- **AC-6:** Given an invitation created by worker T, when account T (or any account with the same
  email as T) tries to accept it, then the system rejects it with "You can't be your own witness"
  and does not create the link.
- **AC-7:** Given an invitation already used or expired, when anyone tries to accept it, then the
  system rejects it and does not create the link.
- **AC-8 (changed in rev. 4):** Given a signed-in account with a verified email, other than the
  worker, when it opens a valid invitation, then it sees, before any button, the display name it
  will have on certificates ("Mrs. Patricia") and this notice verbatim (EN source; es-CO
  translated and reviewed):
  > **{worker} asks you to confirm the payments you make to her.**
  > Each time she records a payment, you check the amount and date and tap Confirm, or tell her it
  > doesn't match.
  > - Confirming is not signing a contract.
  > - It does create a record that you paid her on those dates. She can show a summary of it, with
  >   the name "{display name}", to people she chooses, such as a landlord. That record could also
  >   be used as evidence about the work she does for you.
  > - Your confirmations stay in her history even if you leave later. You can leave at any time.
  > - We don't give legal or tax advice. If you have doubts about your obligations when you pay
  >   someone for regular work, ask a professional.
  >
  > [Accept and continue] · [Read the privacy notice]

  The string "This is not a contract" appears nowhere in either catalogue (test). When it taps
  "Accept and continue", an active worker–witness link is created with the acceptance date, the
  invitation is marked as used, and its authorization for that display name and its sign-up date
  to appear on the worker's certificates is recorded with server time and the notice version.
- **AC-9:** Given two links (T1–W1 and T2–W2), when W1 queries payments or links through the Data
  API, then it only gets rows from link T1–W1 (RLS). A query targeting T2's data returns 0 rows.
- **AC-10:** Given an active link, when the witness leaves it, then the link becomes `inactivo`
  and the witness can no longer confirm new payments, but their earlier confirmations are kept
  intact.
- **AC-11:** Given a worker with a session, when she opens "My witnesses", then she sees each link
  with the display name, status (active, inactive or pending invitation) and date.
- **AC-12:** Given a worker, when she creates 3 invitations and all 3 are accepted, then she has
  3 independent active links.
- **AC-13:** Given a worker who already created 5 invitations today, when she tries to create a
  sixth, then she sees "You've reached today's invitation limit" and nothing is created.
- **AC-14:** Given any user-facing screen of the app, when the active language is English
  (default) or Spanish (es-CO), then every string is shown in that language. A test fails if any
  key exists in one catalog and not in the other.
- **AC-15:** Given a user who switches the language to Spanish (es-CO), when she signs out and
  back in on another device, then the app opens in Spanish (the preference is saved in her
  profile). A first-time visitor gets English unless the browser language is Spanish.
- **AC-16:** Given a user whose language is Spanish (es-CO), when she requests a sign-in code,
  then the email arrives in Spanish.
- **AC-17 (new, rev. 4):** Given a new account on the profile step, when she does not tick "I am
  18 or older" and tries to continue, then the profile is not saved and she sees "Constancia is
  only for people 18 or older." (es-CO: "Constancia es solo para personas de 18 años o más.").
- **AC-18 (new, rev. 4):** Given the invitation form, when the display name is empty, longer than
  40 characters, or contains any digit or the character `@`, then it is rejected with the AC-4
  helper text as the field message and no invitation is created. The es-CO examples
  "Doña Patricia" and "Sr. Luis" are accepted.
- **AC-19 (new, rev. 4):** Given an invitation that expired without being accepted, when 30 days
  have passed since its expiry, then a scheduled job deletes the invitation row, including the
  display name the worker typed, so no witness name typed without the witness's authorization is
  kept more than 37 days. "My witnesses" no longer lists it. Test: an
  invitation expired 31 days ago has no display name after the job runs; one expired 29 days ago
  still has it.
- **AC-20 (new, rev. 4):** Given the privacy notice is published with a version id (e.g.
  `2026-12-07`), when a user accepts AC-3 or AC-8, then the stored record holds the account id,
  the consent type (`signup` or `witness_link`), the notice version shown and server time. If the
  notice version changes, existing records are not modified.
- **AC-21 (rev. 5):** When Amplify advertises Google as configured, the worker sign-in,
  `/join` and `/confirm` show an accessible “Continue with Google” button (es-CO:
  “Continuar con Google”) with the official Google logo. Without Google configuration, the
  button is hidden. The 6-digit email code stays available.
- **AC-22 (rev. 5):** When a verified Google email matches a verified email-code account,
  Amplify Auth returns the same user ID, preserving the account's profile and history.
- **AC-23 (rev. 7):** After Google or email link sign-in, the same browser restores the original
  invitation or payment fragment under AC-29. New accounts still complete AC-3 and AC-17.
  Invitation visitors still review and explicitly accept the AC-8 notice.
- **AC-24 (rev. 5):** In detected embedded browsers such as WhatsApp, configured Google
  sign-in is replaced with “Open in Chrome/Safari to use Google” (localized in es-CO) and
  the same-tab email code stays available.

- **AC-25 (new, rev. 6):** Given a signed-out visitor, when she opens `/sign-in`, then she sees a
  page of its own, in the active language (en default, es-CO), with the heading "Sign in", the
  6-digit email code form, and the email link and Google buttons under the same conditions as
  AC-21 and AC-24. A three-step indicator (email, code, done) shows where she is. On desktop a
  brand panel sits beside the form; on a phone it shrinks to a band above it. The page has a link
  back to `/`, the language switch and the privacy notice link.
- **AC-26 (new, rev. 6):** Given any sign-in method used on `/sign-in`, when it succeeds, then the
  visitor lands on `/` (her home, or the profile step for a new account), exactly as before. The
  email-link and Google return URL is `/`. A visitor who already has a session and opens
  `/sign-in` is sent to `/` without seeing the form.
- **AC-27 (new, rev. 6):** Given an invitation (`/join`) or a payment confirmation link
  (`/confirm`) opened without a session, then the sign-in form still appears on that page, and
  the visitor returns to the same URL, fragment included, after signing in (AC-5, AC-23).
- **AC-28 (new, rev. 6):** Given `/sign-in`, then (a) the brand panel plays one slow loop of a
  receipt that is declared, gets the "confirmed by both parties" stamp and shows its carbon copy;
  with `prefers-reduced-motion` it shows the final frame and nothing moves; (b) the page does not
  scroll sideways from 360 to 1920 px; (c) changing step does not move the heading or the
  indicator above it, and the privacy link stays at the foot of the page while the content fits
  the window; (d) keyboard and screen reader order is: back link, language switch,
  heading, form, then the decorative panel.
- **AC-29 (rev. 8):** Google and email links return to the origin root, with at most a random
  attempt ID (`/?resume=<uuid>`). Without a destination they return to plain `/`. From the sign-in
  screen until the original page returns, request URLs, query values and referrers omit the
  invitation token and payment ID, including encoded forms.
  Store each path, fragment and creation time under a fresh random UUID in session storage for
  Google or local storage with the trimmed, lowercased email for email links. After the SDK returns
  home, remove the ID from history. Only a signed-in session with the matching attempt may resume
  once, replacing the page with a valid local `/join#i=<token>` or `/confirm#p=<uuid>`. Stay home
  for absent, unknown or expired IDs. A different email stays home and leaves the attempt for its owner.
  Expire attempts after 30 minutes. Clean up by timer while open and on each CoreApp or `/sign-in` load.
  Stored data may remain beyond 30 minutes only if neither is opened again in that browser.
  Remove failed attempts
  and clear all attempts on sign-out or direct sign-in from home or `/sign-in`. If storage is
  unavailable or the email opens in another browser, the visitor stays signed in at home and
  reopens the original link. The six-digit code still works in place.

- **AC-30 (rev. 9):** Bound session lookup and sign-in method discovery to eight seconds each.
  On timeout or rejection, ignore late results and offer localized Retry and Try the demo
  (`/demo`) actions on sign-in screens. Keep the public landing visible during lookup.

## Design and technical notes
- Platform: ADR-001 and ADR-002 (both accepted). Passwordless auth in `production`: `emailOtp`
  (6 digits, 10 min) primary and `magicLink` fallback. The code keeps the session in WhatsApp's
  in-app browser; the magic link would open it in another browser.
- **Resolved (was open):** the Basic plan **does send** Auth emails, from a shared sender (~100
  per day per account; Spanish templates available or via the `X-AmplifyGen3-Locale` header). The
  first code sign-in verifies the email. Invitations are **not** app emails: the worker shares the
  link on WhatsApp, so they don't use that quota.
- Google sign-in uses Amplify's managed OAuth and verified-email account linking, with the
  Google secret resolved by Amplify. This gives pilot users a second sign-in path, uses the
  existing backend within the Basic plan, keeps consent steps visible in the demo, and
  preserves the two independent accounts behind a co-confirmed record.
- Invitation link format: `/join#i=<token>` (static page; `docs/architecture.md` §5.1).
- One account can be a worker in one link and a witness in another. The role depends on the link,
  not the account.
- Ley 1581 de 2012: authorization must be prior, express and informed. The privacy notice text
  (EN and es-CO) is written by the content team; the storage mechanism is the architect's call.
  Silence is never consent (Decreto 1377 art. 7): hence unticked boxes (AC-3).
- Why the AC-8 wording (risks.md R1): the honest mitigation for the household's labor exposure is
  disclosure, not concealment. Never use "employer", "salary/wage" or "employment" in this flow,
  and never say "leaves no trace" or "has no legal effect for you".
- `{operator name}` is a placeholder until the data controller is named (risks.md R15).
- AC-19 runs on the existing daily heartbeat schedule (ADR-002 §9); the architect decides how.
- Deleting an account is spec 009.
- Screens: sign-in with email and code, "My witnesses", "Invite witness" ("Share on WhatsApp"
  with `wa.me`/Web Share), the invitation acceptance page, and a language switch.

## How it is demonstrated
In the video (0:20–0:50), Mrs. Patricia signs in on her own phone with the 6-digit code. At the
public URL, judges can create two accounts, invite and accept, check that an account cannot be
its own witness, and switch the app between English and Spanish.
