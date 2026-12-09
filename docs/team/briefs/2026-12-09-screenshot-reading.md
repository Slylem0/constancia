# Brief: screenshot-reading — backend + frontend engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/backend-engineer.md`,
`docs/team/roles/frontend-engineer.md`, **spec 007** (`docs/specs/007-assisted-screenshot-reading.md`,
approved), spec 002 (payment registration form), ADR-002 (D8, AI), `docs/architecture.md` §6, and
the **spec 008 implementation now on `main`** (`src/lib/letter/`, `src/app/api/letter/route.ts`,
migrations `2026120903500x_*`): reuse its Bedrock adapter, `AI_ENABLED` switch, quota functions,
model config and logging rules instead of duplicating them. Preamble: senior engineer on
Constancia; TDD per AC against real local Postgres; deny by default; never edit a merged migration.

## Goal
Implement spec 007: in the payment form, "Use screenshot" sends a JPG/PNG ≤ 5 MB to an SSR route
that asks the pinned model (Nova Lite) for **only** amount, currency, date and method, and returns
a proposal the worker reviews. The model never writes to the database and the image is never
stored.

## Decisions already taken (do not reopen)
- English names: route `POST /api/screenshot`, code in `src/lib/screenshot/`, origin values
  `manual` / `ai_suggested` (the spec's `sugerido_ia` is Spanish; English-only rule).
- `AI_ENABLED` defaults to `false` and Bedrock is **not** enabled in AWS yet. With AI off, the
  picker shows the manual-mode notice and the form keeps working (AC-5 path). Do not enable model
  access or change anything in AWS. Test everything with a mocked Bedrock client.
- Quotas: 10 readings per worker per day (fixed zone `America/Bogota`, not the user-editable
  profile zone), and the global daily AI cap shared with letters (spec 008).
- The image travels only in memory: no S3, no DB, no temp files, no logs (AC-3, AC-12). Validate
  type by magic bytes, not only the extension, and enforce the 5 MB limit before reading the body.
- AC-7 evals: build ≥ 10 **synthetic** screenshots (generated images, no real data, fake names and
  phone numbers) in `tests/evals/screenshots/` with expected values; mock mode runs in CI; a
  `--live` flag exists but you do not run it.
- Spec 007's open item (Nova Lite per-image cost) stays open: write the token/cost estimate you can
  derive from the official pricing page into your delivery, with the source URL.

## Files you may touch
New migrations in `migrations/`, `tests/db/screenshot*`, `src/lib/screenshot/` (new),
`src/app/api/screenshot/` (new), `src/lib/letter/bedrock.ts` and `src/lib/letter/model-config.ts`
(only to share them, e.g. move to `src/lib/ai/` and update imports), `src/components/payments.tsx`
(form entry point and proposal UI), `src/lib/api/` (new `screenshot.ts` + export line + error-map
lines), `src/lib/db.types.ts` (regenerate), `src/i18n/*.json` (keys under `screenshot.`),
`docs/api/rpc.md` (append), `tests/unit/screenshot*`, `tests/e2e/screenshot*`,
`tests/evals/screenshots/`, `scripts/screenshot-evals*`, `package.json` (script entries; a
dependency only if strictly needed).

## Do not touch
`src/app/v/`, `src/lib/verifier/`, `src/components/core-app.tsx`, `src/components/account.tsx`,
`src/components/data-rights.tsx`, `src/app/api/account/`, `docs/specs/`, `docs/decisions/`,
`docs/legal/`, `amplify.jsonc`.

## Verify
`npm run check:full` (AWS CLI at `~/.local/bin/aws`). Migrations apply from scratch. Stop only the
docker stacks you start. No deploys. Do not commit. Delivery block with every AC of spec 007 →
test → status, eval results in mock mode, the cost estimate, and the full check output.
