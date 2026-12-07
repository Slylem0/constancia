---
id: 001
titulo: Accounts and worker–witness link
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# Accounts and worker–witness link

> Rev. 3 (2026-12-07): passwordless sign-in with a 6-digit code (ADR-002 §7); the Basic plan does
> send Auth emails; data authorization under Ley 1581 de 2012 (Colombia); bilingual app
> (English default, Spanish es-CO).

## Problem
A co-signature is only worth something if **another account**, different from the worker's,
confirms it. If she could open the link and confirm her own payments, the certificate would be
worthless (critique A1 in `r3-pm.md`). Each witness needs their own account and an explicit link
with the worker.

## User and moment of use
- **Worker** (Marisol, a caregiver in Bogotá paid per shift by three households; the same applies
  to any trade with recurring clients): creates her account on day one and sends a WhatsApp
  invitation to each household that pays her.
- **Witness** (Mrs. Patricia, who pays Marisol's Tuesday shifts): opens the invitation in
  WhatsApp's in-app browser, signs in with the 6-digit code sent to her email, with no password,
  and accepts being Marisol's witness.

## Scope
- Includes:
  - passwordless sign-up and sign-in: 6-digit email code (primary) and magic link (fallback);
  - data-processing authorization (Ley 1581 de 2012) at sign-up;
  - language choice (English or Spanish es-CO), saved per user;
  - single-use invitation link;
  - accepting the invitation;
  - list of links;
  - the witness leaving a link.
- Excludes:
  - passwords or passkeys in production;
  - legal identity verification (cédula);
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
- **AC-3:** Given a newly created account, when she completes her profile, then she cannot
  continue without accepting the data-processing authorization (purpose, rights and a link to the
  privacy notice, Ley 1581 de 2012), and the acceptance is recorded with server time.
- **AC-4:** Given a worker with a session, when she creates an invitation with a display name for
  the witness ("Mrs. Patricia"), then she gets a link with an unpredictable token (≥ 128 bits of
  entropy) that expires after 7 days, and a "Share on WhatsApp" button.
- **AC-5:** Given a valid invitation link opened without a session, when the visitor tries to
  accept it, then the system asks her to sign in with her email and code first, in the same tab,
  and does not create the link until then.
- **AC-6:** Given an invitation created by worker T, when account T (or any account with the same
  email as T) tries to accept it, then the system rejects it with "You can't be your own witness"
  and does not create the link.
- **AC-7:** Given an invitation already used or expired, when anyone tries to accept it, then the
  system rejects it and does not create the link.
- **AC-8:** Given a signed-in account with a verified email, other than the worker, when it opens
  a valid invitation, then it sees the display name it will have on certificates ("Mrs. Patricia")
  and the text "You will confirm the payments you make to her. This is not a contract." When it
  taps "Accept", an active worker–witness link is created with the acceptance date, the invitation
  is marked as used, and its authorization for that display name and its sign-up date to appear on
  the worker's certificates is recorded.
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

## Design and technical notes
- Platform: ADR-001 and ADR-002 (both accepted). Passwordless auth in `production`: `emailOtp`
  (6 digits, 10 min) primary and `magicLink` fallback. The code keeps the session in WhatsApp's
  in-app browser; the magic link would open it in another browser.
- **Resolved (was open):** the Basic plan **does send** Auth emails, from a shared sender (~100
  per day per account; Spanish templates available or via the `X-AmplifyGen3-Locale` header). The
  first code sign-in verifies the email. Invitations are **not** app emails: the worker shares the
  link on WhatsApp, so they don't use that quota.
- Invitation link format: `/unirse#i=<token>` (static page; `docs/architecture.md` §5.1).
- One account can be a worker in one link and a witness in another. The role depends on the link,
  not the account.
- Ley 1581 de 2012: authorization must be prior, express and informed. The privacy notice text
  (EN and es-CO) is written by the content team; the storage mechanism is the architect's call.
- Screens: sign-in with email and code, "My witnesses", "Invite witness" ("Share on WhatsApp"
  with `wa.me`/Web Share), the invitation acceptance page, and a language switch.

## How it is demonstrated
In the video (0:20–0:50), Mrs. Patricia signs in on her own phone with the 6-digit code. At the
public URL, judges can create two accounts, invite and accept, check that an account cannot be
its own witness, and switch the app between English and Spanish.
