# Brief: witness-was-new — backend engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/backend-engineer.md`, **spec 009 rev. 7 AC-17**
(`docs/specs/009-data-rights.md`), spec 005 AC-16 and AC-17, ADR-003, and the deletion migrations on
`main` (`migrations/2026120903410*_*.sql`), the verifier label code
(`src/lib/verifier/certificate.ts`, `certificate-details.tsx`). Preamble: senior engineer; TDD
against real local Postgres; never edit a merged migration.

## Goal
Implement spec 009 rev. 7: when a witness deletes their account, keep one non-identifying boolean
`witness_was_new` on the link (true when the witness account was created less than 30 days before
their first confirmation on that link), and keep showing the spec 005 AC-16 "new account" flag
next to "Former witness (account deleted)" in new certificates, the printable view and `/v`.

## Tests first
- 29 days → flag survives deletion and appears in a certificate issued after deletion (digest
  includes it as today for `cuenta_nueva`/its English key).
- 30 days → no flag.
- AC-24 residue scan still finds no id, email, name or date of the witness (the boolean is allowed).
- Existing spec 005/006/009 tests stay green; e2e checks the label in en and es-CO.

## Files you may touch
One new migration in `migrations/` (timestamp after the newest on `main`), `tests/db/data-rights*`,
`tests/db/certificate*` (only new cases), `src/lib/verifier/` (label only), `src/components/certificates.tsx`
(label only), `src/i18n/*.json` (only if a new key is needed), `src/lib/db.types.ts` (regenerate),
`docs/api/rpc.md` (append), `tests/e2e/data-rights*`.

## Verify
`npm run check:full`, migrations apply from scratch **and** incrementally on top of the
production set. Stop only stacks you start. Do not commit or deploy. Delivery block.
