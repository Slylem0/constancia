# Brief: witness-was-new — backend engineer (Kiro; written for Codex)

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

## Notes added at launch (Kiro, 2026-12-09 evening)
- Name the migration `20261209040000_witness_was_new.sql`: production has applied up to `20261209035001`,
  and another branch (`screenshot-reading`) holds `20261209035100`. Amplify refuses a migration older
  than the newest applied one.
- Another agent may run its own local stack. Before `aws amplifygen3 local run`, write a gitignored
  `amplify.local.json` in your worktree with a unique project name and ports (copy the shape from the
  main checkout's `amplify.local.json`, add 200 to every port). If Docker says the address pools are
  exhausted, run `docker network prune -f`. If `node` fails with a libffi error, use `env -u LD_LIBRARY_PATH`.
- You may commit on your branch (conventional messages ending with
  `Co-Authored-By: Kiro <noreply@kiro.dev>`). Do not push, merge or deploy.
