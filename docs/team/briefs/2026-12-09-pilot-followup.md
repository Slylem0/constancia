# Brief: pilot-followup — backend + frontend engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/backend-engineer.md`,
`docs/team/roles/frontend-engineer.md`, **spec 010** (`docs/specs/010*`), `docs/api/rpc.md`,
`docs/ops/demo.md`. Preamble: senior engineer on Constancia; TDD per AC against real local
Postgres; deny by default; never edit a merged migration.

## Goal
Close the gaps left by the first spec 010 delivery (already on `main`) and the low findings of its
security review.

### Pending ACs of spec 010
- **AC-5 / AC-8:** call `confirmacion_abierta(version_id)` when the witness opens a payment to
  confirm, asynchronously and never blocking or breaking the confirmation (AC-8: a simulated RPC
  failure leaves the confirmation flow working; e2e test).
- **AC-11:** show the localized message in the invitation UI when linking a demo with a real
  account is rejected (both directions; e2e).
- **AC-2:** add the test for an eligible payment exactly at the 48-hour boundary.
- **AC-9:** add the test for the date-cutoff purge in `heartbeat` (crossing March 1, 2027 Bogotá).
- **AC-12 (letters):** skip. Spec 008 (letters) is not implemented yet; QA confirmed there is no
  letter code in `src/`.
- **Cache test:** make the e2e cache test in `tests/e2e/pilot-verifier.spec.ts` derive its route
  list from the pages under `src/app/` instead of a hard-coded list (the rule in `next.config.ts`
  is now a catch-all except hashed assets).
- **Pre-existing flaky test:** `tests/db/security.test.ts` "anonymous heartbeat purges…" commits
  its fixture and fails on a second run (`duplicate key heartbeat-purge-worker`). Make it clean up
  or use unique ids. You may touch that test only.
- **L1 note:** the AC-13 seed test uses `pilot-*@example.test` addresses; update them to the
  reserved demo pattern you choose.

### Security findings to fix (new migration)
- **L1:** `private.seed_pilot_demo` and `scripts/seed-demo.mjs` must refuse any address that is
  not a reserved demo address (pattern `+constancia-demo` in the local part, or an existing row in
  `private.pilot_demo_seed.accounts`). Update `docs/ops/demo.md`. Test: a verified real user with
  no profile is refused and stays non-demo.
- **L3:** `confirmacion_abierta` keeps only the first event per version (or skips if one exists in
  the last 60 s), and checks consent before taking row locks. Test: repeated calls store one event.
- **L4:** DB tests that `update public.profile set demo = false` raises `demo_flag_immutable`, and
  that no RPC can write `medicion_investigacion` except the consent path.
- **L2:** document in `docs/ops/demo.md` that the demo certificate token is stored in plaintext on
  purpose (public demo); no code change.

## Files you may touch
New migrations in `migrations/`, `tests/db/pilot*`, `scripts/seed-demo.mjs`, `docs/ops/demo.md`,
`src/components/payments.tsx`, `src/components/witnesses.tsx`, `src/app/confirm/`, `src/app/join/`,
`src/lib/api/` (only a new file `pilot.ts` plus its export line in `index.ts`),
`src/i18n/*.json` (keys under `demo.` only), `src/lib/db.types.ts` (regenerate at the end),
`docs/api/rpc.md` (append), `tests/unit/pilot*`, `tests/e2e/pilot*`.

## Do not touch
`src/components/core-app.tsx`, `src/components/account.tsx`, anything named `data-rights*`,
`src/app/your-data/`, `src/app/api/` (another agent is building account deletion there in
parallel), `next.config.ts`, `amplify.jsonc`, `docs/specs/`.

## Verify
`npm run check:full`. Migrations apply from scratch. Stop docker stacks you start; another agent
runs its own stack in parallel, so never stop or reuse a stack you did not start. No deploys. Do
not commit. Delivery block with AC/finding → test → status and the full check output.
