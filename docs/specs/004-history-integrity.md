---
id: 004
title: History integrity (append-only and verifiable chain)
status: approved   # draft | approved | implemented | rejected
author: product-manager
date: 2026-12-09
---

# History integrity (append-only and verifiable chain)

> Rev. 3 (2026-12-07): no `pgcrypto` (`sha256()` and `gen_random_uuid()` are native in Postgres);
> canonical serialization is RFC 8785 JSON (JCS) with every value as a string (ADR-002 §4);
> translated to English.
>
> Rev. 4 (2026-12-07, legal review `docs/legal/risks.md` §3, right to deletion under Ley 1581):
> - **Free text is gone from the hash because free text is gone from the MVP** (specs 002 and 003
>   rev. 4). risks.md §3.3 proposed a salted commitment plus a redactable `version_texto` table;
>   we chose the simpler and stronger option of not collecting notes or reasons at all. Every
>   hashed field is now a structured value. If notes ever come back, they must use the salted
>   commitment design, never clear text in the hash.
> - AC-1 and AC-2 changed: two documented exceptions to immutability, reachable only through the
>   account-deletion function and the maintenance job of spec 009. AC-3 changed (no note). AC-4
>   changed (vectors). New: AC-11 to AC-13.
> - Nothing is built yet: no migration or vector file to rewrite.
>
> Rev. 5 (2026-12-09), matching spec 009 rev. 5, **amended per Pablo 2026-12-09** (deletion
> erases or irreversibly anonymizes; no Terms-based retention of linkable data):
> - AC-3 changed: the hashed author is the author's **role in the link** (`worker`/`witness`),
>   never an account id. Identity stays in unhashed columns that deletion can erase.
> - AC-7 changed: a confirmation stores the signer's role, not an account id.
> - AC-11 changed: the purge also erases the certificate's owner reference.
> - AC-12 changed: the hard delete runs inside `delete_my_account()` when the **worker** deletes,
>   not in a maintenance job for links both parties left.
> - AC-2, AC-4 and AC-13 adjusted to match.
> - Already built: the core ledger migration hashes `auth.uid()`. It must be changed and the
>   vectors regenerated before real data (demo data only today).
>
> Rev. 6 (2026-12-22, [spec 013](013-payment-reference.md), effective once 013 is approved): a version with a payment reference hashes in the v2 canonical form (`constancia/payment_version/2`); versions without one keep the v1 bytes, so AC-3 and AC-4 gain v2 vectors and no existing hash changes.

## Problem
A history anyone can silently edit is useless as evidence. Codex's critique, and ours: a hash
chain with no external checkpoint can be recomputed after being rewritten. This spec covers the
internal part (nobody edits or deletes through the app, and any tampering is detected). The
external part (the digest printed on a certificate held by a third party) is in specs 005 and 006.

## User and moment of use
No end-user screen of its own. It is used indirectly by the verifier (spec 006), by the technical
judges reading the repo and the article, and by the tests.

## Scope
- Includes:
  - forbidding UPDATE and DELETE on versions, confirmations and issued certificates, with two
    documented exceptions for the right to deletion (AC-11, AC-12);
  - one hash per version, chained per link;
  - chain verification;
  - a documented canonical serialization, with test vectors.
- Excludes:
  - cryptographic signing with managed keys;
  - a daily external public anchor;
  - protection against a database superuser (declared as a limit).

## Acceptance criteria

- **AC-1 (changed in rev. 4: exceptions added):** Given any account (worker, witness or
  anonymous), when it attempts an UPDATE or DELETE on `pago`, `version_pago`, `confirmacion`,
  `constancia` or `carta` through the Data API, then the operation fails and the rows stay intact.
  The only changes ever allowed are the two exceptions in AC-11 and AC-12, and only through the
  functions named there.
- **AC-2 (changed in rev. 4: exceptions added):** Given the database role the application uses
  (not a superuser), when it runs an UPDATE or DELETE directly in SQL on those tables, then the
  database rejects it (by permissions or by trigger), except when the statement runs inside
  `delete_my_account()` (spec 009) and matches AC-11 or AC-12.
- **AC-3 (changed in rev. 4: note removed; rev. 5: author role):** Given a new version, when it is
  saved, then its `hash` is the SHA-256 (lowercase hex) of the UTF-8 bytes of the RFC 8785 (JCS)
  canonical JSON of: a format tag (`v`), payment id, version number, amount in minor units,
  currency, payment date, method, the author's role in the link (`worker` or `witness`),
  `creado_en` and `hash_anterior`. No free text, account id, email or name is ever part of the
  hash (test: the stored author value is one of the two role strings).
  - **Every value is serialized as a string** (including amount and version number), so SQL and
    TypeScript produce exactly the same text.
  - `creado_en` is UTC with microseconds (`YYYY-MM-DDTHH:MM:SS.ffffffZ`).
  - `hash_anterior` is the hash of the version saved immediately before within the same link.
  - For a link's first version, `hash_anterior` is the constant `GENESIS`.
- **AC-4 (changed in rev. 4: the non-ASCII note vector is replaced; rev. 5: vectors use role
  authors):** Given the test vectors
  published in `docs/specs/004-vectores.json` (at least 4: an initial version with
  `hash_anterior = GENESIS`, a later version on the same link, a correction, and a certificate
  content (spec 005) with non-ASCII display names, e.g. es-CO "Doña Patricia Núñez"), when the hash or
  digest is computed by the SQL implementation and by the TypeScript one, then both match the
  expected value byte for byte.
- **AC-5:** Given an untampered link, when chain verification runs, then it returns `intact` and
  the number of versions checked.
- **AC-6:** Given a link where a test, as superuser on a test database, changed the amount of
  version N, when verification runs, then it returns `broken at version N`.
- **AC-7 (rev. 5: role, not account id):** Given a confirmation, when it is saved, then it
  stores the signer's role in the link (no account id) and the hash of the version it confirms. If that hash doesn't match the version's recomputed hash, verification marks the
  confirmation as invalid.
- **AC-8:** Given two versions created at the same time on the same link, when they are saved,
  then the chain stays linear, with no two versions sharing the same `hash_anterior`. Tested with
  concurrent writes.
- **AC-9:** Given any row in these tables, when it is created, then `creado_en` is set by the
  server; a client-sent value is ignored.
- **AC-10:** Given the database migrations, when they are applied, then they do not require the
  `pgcrypto` extension: the hash uses Postgres's native `sha256()` function.
- **AC-11 (new, rev. 4) Exception 1, certificate purge:** Given a certificate that is being
  withdrawn or revoked as part of an account deletion (spec 009), when `delete_my_account()`
  runs, then (a) the certificate's `contenido` is set to null while `token_hash`, `digest`, issue,
  expiry, `revocada_en`/`retirada_en` and status are kept, (b) every letter (`carta`, spec 008)
  of that certificate is deleted, and (c, rev. 5) when the deleting account is the certificate's
  owner, its owner reference is set to null. No other column of `constancia` changes. The same
  UPDATEs, or a DELETE on `carta`, attempted outside that function fail (test).
- **AC-12 (changed in rev. 5) Exception 2, worker's link:** Given a worker who deletes her account
  (spec 009 AC-11), when `delete_my_account()` runs, then it hard-deletes the `pago`,
  `version_pago` and `confirmacion` rows of every link where she is the worker, whole chains
  only. It never deletes rows of a link where the deleting account is only the witness (test:
  a witness's deletion leaves every version and confirmation of her links in place).
- **AC-13 (new, rev. 4):** Given a link where one party deleted her account (spec 009) and the
  other did not, when chain verification runs, then it still returns `intact`: account deletion
  changes no hashed field (the hash holds roles, not account ids; spec 009 AC-24).

## Design and technical notes
- ADR-001 and ADR-002 (accepted, D2): the hash is computed in a `BEFORE INSERT` trigger on
  `version_pago`, with native `sha256()` (no `pgcrypto`) and JCS (RFC 8785) restricted to string
  values. The chain is serialized by locking the link's row and by `unique` constraints (AC-8).
  Details in `docs/architecture.md` §3.3. This spec requires the result and the test vectors.
- Hashed content is language-independent: no translated text is ever part of a hash.
- Why the exceptions don't weaken the promise: AC-11 erases personal content of a certificate the
  holder or a named witness no longer backs; the digest stays, so a paper copy still proves what
  was issued, and the verifier page says the certificate is no longer available (spec 006). AC-12
  removes, whole, a history its owner chose to erase. Neither changes a surviving version or confirmation,
  so tampering with a live history is still detected (AC-6). The README states both exceptions.
- `carta` (spec 008) is added to the protected tables in AC-1 because its append-only rule (spec
  008 AC-3) uses the same mechanism; its only exception is AC-11(b). `pago` is added because AC-12
  deletes it; before rev. 4 it was implicitly protected.
- Marking a certificate `retirada` (withdrawn, spec 005 AC-15) uses the same mechanism the
  architect chooses for revocation (spec 005 AC-7); the content purge in AC-11 is the new part.
- **Declared limit** (in the README and the article): a database superuser could rewrite the whole
  chain and recompute the hashes. That is why each issued certificate's digest is printed and in
  the verifier's hands (specs 005 and 006). We never say "immutable" without qualification.
- This is the technical section that showcases Amplify Gen 3: integrity expressed in SQL
  migrations and RLS, with no extra services.

## How it is demonstrated
The database is not tampered with on camera. The video shows a 3-second shot of the integrity
tests passing. In the repo, the tests and the test vectors are public.
