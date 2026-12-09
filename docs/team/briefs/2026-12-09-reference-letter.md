# Brief: reference-letter — backend + frontend engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/backend-engineer.md`,
`docs/team/roles/frontend-engineer.md`, **spec 008** (`docs/specs/008-ai-reference-letter.md`,
approved, including Pablo's answers: worker's first-person voice, **no amounts** in v1, **no
certificate data sent to the model**), `docs/decisions/ADR-002-arquitectura-constancia.md` (D8, AI),
`docs/architecture.md` §6, spec 005 and 006 (certificate content and the verbatim blocks), spec 009
Rev. 6 (letters are deleted with the account), spec 010 AC-12 (demo banner in letter provenance),
`docs/api/rpc.md`, `DESIGN.md`. Preamble: senior engineer on Constancia; TDD per AC against real
local Postgres; deny by default; never edit a merged migration.

## Goal
Implement spec 008 end to end: from an active certificate the worker gets a reference letter in
en or es-CO, where **the model writes only words and code inserts every fact**; with a
deterministic template fallback that never fails, quotas, logging rules and the AI evals.

## Decisions already taken (do not reopen)
- Route name in English: `POST /api/letter` (the spec says `/api/carta`; English-only rule, and
  ADR-003 already refers to `/api/letter`). Same for RPC and table names: use English.
- Model: Amazon Nova Lite via the Amplify Gen 3 Bedrock integration, `BEDROCK_MODEL_ID`,
  `temperature` 0.3, `maxOutputTokens` ≤ 700, 10 s timeout. Use the aws-amplify skill guidance
  for the Gen 3 Bedrock integration and verify against the official docs.
- **`AI_ENABLED` defaults to `false`.** Bedrock is not enabled in production yet (it costs money
  and needs Pablo's ok). Everything must work and be fully tested with the template path and with
  a mocked Bedrock client. Do not enable model access, create budgets or change anything in AWS.
- Write `scripts/check-ai-config` (AC-18) so it can run later against production; it may fail
  today because the budget and model access do not exist yet; say so in the delivery.
- Letter deletion: letters of a worker are deleted inside the account-deletion transaction and
  when a certificate is withdrawn. Another agent is finishing spec 009 deletion; it will land on
  `main` before or while you work. Expose a private helper (e.g. `private.delete_letters_for_worker(worker uuid)`) and call it from the certificate-withdrawal hook; if `delete_my_account()` exists on `main` when you finish, call it there too (new migration), and add the AC-24 residue case for letters. If it does not exist yet, report it.
- Demo certificates (spec 010): the letter provenance block shows the `demo.banner` text first.

## Evals (PDD)
Implement the AI evals section of spec 008 as a runnable script with a fixed dataset (mock mode in
CI; a `--live` flag that calls Bedrock, not run by you). The validator, the template and the
property test over ≥ 200 generated certificates (AC-10) run in CI.

## Files you may touch
New migrations in `migrations/`, `tests/db/letter*`, `src/lib/letter/` (new), `src/app/api/letter/`
(new), `src/components/letter*.tsx` (new) and the minimal entry point in
`src/components/certificates.tsx` ("Write a letter" button), `src/lib/api/` (new `letter.ts` + one
export line + error-map lines), `src/lib/db.types.ts` (regenerate), `src/i18n/*.json` (keys under
`letter.`), `docs/api/rpc.md` (append), `scripts/check-ai-config*`, `scripts/letter-evals*`,
`tests/unit/letter*`, `tests/e2e/letter*`, `amplify.jsonc` (Bedrock integration and env only),
`package.json` (only to add the AI SDK / zod dependencies if needed, and script entries).

## Do not touch
`src/app/v/`, `src/lib/verifier/` (read only), `src/components/core-app.tsx`,
`src/components/account.tsx`, anything named `data-rights*`, `src/app/api/account/`, `docs/specs/`,
`docs/decisions/`, `docs/legal/`.

## Verify
`npm run check:full` (AWS CLI at `~/.local/bin/aws`). Migrations apply from scratch. Stop docker
stacks you start; another agent may run its own stack, never stop a stack you did not start. No
deploys. Do not commit. Delivery block with every AC of spec 008 → test → status, the eval
results in mock mode, and the full check output.
