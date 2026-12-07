---
id: 004
titulo: History integrity (append-only and verifiable chain)
estado: borrador   # borrador | aprobada | implementada | descartada
autor: product-manager
fecha: 2026-12-07
---

# History integrity (append-only and verifiable chain)

> Rev. 3 (2026-12-07): no `pgcrypto` (`sha256()` and `gen_random_uuid()` are native in Postgres);
> canonical serialization is RFC 8785 JSON (JCS) with every value as a string (ADR-002 §4);
> translated to English.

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
  - forbidding UPDATE and DELETE on versions, confirmations and issued certificates;
  - one hash per version, chained per link;
  - chain verification;
  - a documented canonical serialization, with test vectors.
- Excludes:
  - cryptographic signing with managed keys;
  - a daily external public anchor;
  - protection against a database superuser (declared as a limit).

## Acceptance criteria

- **AC-1:** Given any account (worker, witness or anonymous), when it attempts an UPDATE or DELETE
  on `version_pago`, `confirmacion` or `constancia` through the Data API, then the operation fails
  and the rows stay intact.
- **AC-2:** Given the database role the application uses (not a superuser), when it runs an UPDATE
  or DELETE directly in SQL on those tables, then the database rejects it (by permissions or by
  trigger).
- **AC-3:** Given a new version, when it is saved, then its `hash` is the SHA-256 (lowercase hex)
  of the UTF-8 bytes of the RFC 8785 (JCS) canonical JSON of: a format tag (`v`), payment id,
  version number, amount in minor units, currency, payment date, method, note, author id,
  `creado_en` and `hash_anterior`.
  - **Every value is serialized as a string** (including amount and version number), so SQL and
    TypeScript produce exactly the same text.
  - An empty note is `""`, never `null`.
  - `creado_en` is UTC with microseconds (`YYYY-MM-DDTHH:MM:SS.ffffffZ`).
  - `hash_anterior` is the hash of the version saved immediately before within the same link.
  - For a link's first version, `hash_anterior` is the constant `GENESIS`.
- **AC-4:** Given the test vectors published in `docs/specs/004-vectores.json` (at least 3: an
  initial version, a correction, and a note with non-ASCII characters, e.g. "Pagó doña Patricia —
  2 turnos"), when the hash is computed by the SQL implementation and by the TypeScript one, then
  both match the expected value byte for byte.
- **AC-5:** Given an untampered link, when chain verification runs, then it returns `intact` and
  the number of versions checked.
- **AC-6:** Given a link where a test, as superuser on a test database, changed the amount of
  version N, when verification runs, then it returns `broken at version N`.
- **AC-7:** Given a confirmation, when it is saved, then it stores the hash of the version it
  confirms. If that hash doesn't match the version's recomputed hash, verification marks the
  confirmation as invalid.
- **AC-8:** Given two versions created at the same time on the same link, when they are saved,
  then the chain stays linear, with no two versions sharing the same `hash_anterior`. Tested with
  concurrent writes.
- **AC-9:** Given any row in these tables, when it is created, then `creado_en` is set by the
  server; a client-sent value is ignored.
- **AC-10:** Given the database migrations, when they are applied, then they do not require the
  `pgcrypto` extension: the hash uses Postgres's native `sha256()` function.

## Design and technical notes
- ADR-001 and ADR-002 (accepted, D2): the hash is computed in a `BEFORE INSERT` trigger on
  `version_pago`, with native `sha256()` (no `pgcrypto`) and JCS (RFC 8785) restricted to string
  values. The chain is serialized by locking the link's row and by `unique` constraints (AC-8).
  Details in `docs/architecture.md` §3.3. This spec requires the result and the test vectors.
- Hashed content is language-independent: no translated text is ever part of a hash.
- **Declared limit** (in the README and the article): a database superuser could rewrite the whole
  chain and recompute the hashes. That is why each issued certificate's digest is printed and in
  the verifier's hands (specs 005 and 006). We never say "immutable" without qualification.
- This is the technical section that showcases Amplify Gen 3: integrity expressed in SQL
  migrations and RLS, with no extra services.

## How it is demonstrated
The database is not tampered with on camera. The video shows a 3-second shot of the integrity
tests passing. In the repo, the tests and the test vectors are public.
