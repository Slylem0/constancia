# Brief: payment-reference-spec — product manager + security architect (Kiro)

## Goal

`docs/specs/013-payment-reference.md` exists, approved-ready, with verifiable acceptance criteria and a threat analysis, so a Codex engineer can implement an optional **payment reference** end to end with TDD and no further design questions.

## Product decision (Pablo, 2026-12-22, already made)

Judges doubt trust: two people can collude, and the app does not prove money moved. For **digital payments** (Nequi, Daviplata, bank transfer: methods `wallet` and `transfer`), the worker may add the **last digits of the transaction reference** (the number shown on the Nequi/bank receipt). The payer confirms it together with the amount. The landlord sees it on the certificate and can cross-check it against the worker's own statement or app. **No receipt image is ever stored** (spec 007 rev. 4 and `docs/legal/risks.md` R11 already discard screenshots; keep that).

## Design constraints to respect (decide details inside these)

- The reference is a field of `public.payment_version` (see `migrations/20261209025608_core_ledger.sql`). It is part of the version, so changing it creates a new version and both confirmations are required again (spec 003's rule). Confirmations bind to `seen_hash`.
- **Hash compatibility:** `private.hash_version` (same migration; also used in `20261209030234_harden_core_validation.sql` and `20261209034101_role_based_payment_history.sql`) must keep producing the exact v1 hash for versions with no reference, so every existing chain and confirmation in production stays valid. Versions with a reference use a v2 canonical form (`"v":"constancia/payment_version/2"` plus a `"reference"` key in RFC 8785 order). Specify the exact canonical string and add test vectors (`tests/db/core.test.ts` has the v1 vectors).
- Data minimization: store at most the last 4–6 characters (decide; justify), alphanumeric, normalized (trim, uppercase). Never the full reference, phone number, account number or names. Only allowed for `wallet`/`transfer`; rejected for `cash`/`other` at the database (check constraint / RPC validation), not only the UI.
- Payer side: the witness confirmation screen shows the reference next to amount/date/method; the witness can mark it as wrong via the existing "doesn't match"/correction path.
- Screenshot reading (spec 007): may it propose the reference? Decide. If yes it must extract only the last digits and keep AC-10's "anything else is discarded" rule; logs never contain it (AC-12).
- Certificate (spec 005) is frozen JSON with a digest and month aggregates. Decide how references appear to the landlord without breaking existing certificates: e.g. per month "12 of 20 payments carry a reference confirmed by both", and an optional per-payment list (date, amount, last digits) the worker opts into when issuing. Old certificates without the field must still verify (spec 006). Remember AC-9 (no emails/phones in content).
- Verifier (spec 006): wording must not overclaim. The reference is "provided by the worker and confirmed by the payer", not "verified by the bank". Suggest exact en and es-CO strings, and the landlord instruction ("Ask her to show these movements in her banking app").
- Live sample certificate in production must keep working without a re-seed. Do not plan any production data write.
- The `/demo` guided tour (spec 012) is optional: decide whether a reference appears there (a small static mention is enough), and keep scope small. Feature freeze is 2027-01-03.
- Data rights (spec 009): export includes the reference; erasure purges it like other version content. State it.

## Deliverables

1. `docs/specs/013-payment-reference.md` from `docs/specs/_template.md`: problem, users, scope / out of scope, numbered ACs (Given/When/Then), each testable (unit, db, or e2e — say which), exact UI strings in en and es-CO, the canonical v2 hash string with one worked test vector, migration outline (nullable column + constraints + updated hash function + updated RPCs to accept the field), and a **threat analysis** table (collusion, typo vs fraud, reference reuse across payments, enumeration/privacy leaks on the public verifier, downgrade of v2 to v1, replay) with the mitigation or the honest residual risk.
2. Short "Amends" notes (one-line rev entries) at the top of specs 002, 003, 004, 005, 006 (and 007/009/012 if touched), pointing to 013. Do not rewrite those specs.
3. A list of every file an implementer will need to touch (read `src/`, `migrations/`, `tests/` to find them: payment form, confirm screen, RPCs, certificate builder `src/lib/verifier/*`, `src/app/v/verifier.tsx`, catalogs).

## Files you may edit

`docs/specs/013-payment-reference.md` (new) and the rev headers of `docs/specs/00*.md` / `012`. Nothing else. Do not write code, migrations or tests.

## Verification

The spec has no TBDs; every AC names its test layer; the v2 vector is computed (you may compute it with node/crypto and show the command). Commit on your branch with `docs(spec): 013 payment reference` messages.

## Delivery

"Delivery" block from AGENTS.md (no check output needed beyond `npm run lint` passing if you ran it).
