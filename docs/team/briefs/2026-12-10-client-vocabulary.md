# Brief: client-vocabulary — UX writer + frontend engineer (Kiro)

Read first: `AGENTS.md`, `DESIGN.md` (vocabulary table: the person who paid the worker is **client** /
**cliente**), `docs/product/research/walkthrough-2026-12-10.md` (rows 5 and 15), `docs/legal/risks.md` §2.

## Why
Pablo decided (2026-12-10): users must not see "witness" / "testigo". Marisol does not read "testigo" as
"the person who pays me". Use the DESIGN.md term everywhere the user reads it: **client / cliente**
("my clients" / "mis clientes", "former client (account deleted)" / "cliente anterior (cuenta eliminada)",
"invite a client" / "invita a un cliente"). Use natural phrasing; where "client" reads oddly, "the person who
paid you" / "quien te pagó" is fine. Keep gender-neutral Spanish where possible.

## Scope
- Every user-facing string in `src/i18n/en.json` and `src/i18n/es-CO.json`, and any user-facing label in
  `src/lib/verifier/` (certificate, printable view, `/v`) and `src/lib/letter/render.ts` (template letter text).
- **Do not rename code identifiers, database columns, RPC names, JSON keys inside the certificate snapshot,
  routes or i18n keys.** The certificate digest must not change: snapshot keys such as `former_witness`
  stay; only rendered labels change. If a label is part of the hashed content, stop and report it instead.
- The AI letter prompt (`src/lib/letter/prompt.v3.md`) already never says witness/testigo; leave it.
- Update tests that assert the old words; never weaken an assertion.

## Verify and deliver
`npm run check` and `npx playwright test` green (use `env -u LD_LIBRARY_PATH` if node fails with libffi);
after i18n changes run `node scripts/letter-evals --record-mock`. Grep proof: no user-visible
"witness"/"testigo" left in `src/i18n/*.json` values or rendered labels (list any you kept and why).
Commit on your branch (conventional message ending with `Co-Authored-By: Kiro <noreply@kiro.dev>`).
Do not push, merge or deploy. Final message: files changed, grep proof, check output.
