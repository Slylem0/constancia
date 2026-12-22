# Brief: verifier-errors — frontend engineer (Codex)

# Role: Frontend engineer (Codex)

You are a senior frontend engineer on Constancia. Read `AGENTS.md`, `DESIGN.md` and the spec in
your brief. TDD per acceptance criterion. `DESIGN.md` tokens only. Accessibility by default.
UI copy in i18n files, never JSX.

## Goal

No state on the public verifier `/v` is a dead end, and the messages tell the truth about what went wrong.

## Context (audit 2026-12-22)

- A bad token shows only "Certificate not found", with no home link, help or retry (`src/app/v/verifier.tsx` ~116-123). The empty state does have a home link (~66-70).
- Every catch path in `src/lib/verifier/load.ts` (~24, 29, 43) returns `paused`, so an offline visitor reads "The service is paused".
- The wordmark on `/v` is not a link home (`verifier.tsx` ~63).
- Spec `docs/specs/006-verifier-view.md` AC-5, AC-6, AC-7, AC-10, AC-13 (read them; AC-2 text stays verbatim). Spec 006 rev. 6 added AC-18 (totals) today; keep it working.

## What to build

1. Amend spec 006 (rev. 7, 2026-12-22): every non-active state (not found / malformed, expired, revoked, withdrawn, paused, network failure) shows a one-line explanation of what the visitor can do and a link home; paused and network failure each offer a Retry that re-runs the load without a full reload; `network` (fetch failed / offline / timeout without a response) is distinct from `paused` (the backend answered that it is paused or returned 5xx). Keep AC-6/AC-13 rules on not revealing reasons (e.g. "revoked" must not appear on the withdrawn screen).
2. Implement in `load.ts` (distinguish network vs paused), `messages.ts`, `verifier.tsx`; make the wordmark a link to `/`.
3. New i18n keys only with a `verifier.` prefix placed right after the existing `verifier.*` keys in `src/i18n/en.json` and `src/i18n/es-CO.json` (natural Colombian Spanish). Respect the vocabulary test. Then run `node scripts/letter-evals --record-mock` (the letter eval fingerprints the catalogs) and include that file in your changes.

## Files you may edit

`docs/specs/006-verifier-view.md`, `src/app/v/**`, `src/lib/verifier/{load.ts,messages.ts}`, `src/i18n/*.json` (only `verifier.*`), `tests/unit/verifier*.test.ts`, `tests/e2e/verifier.spec.ts`, `tests/evals/letter/results/prompt.v3.amazon.nova-lite-v1-0.json` (only via `--record-mock`).

## Files to leave alone

`src/components/**`, `src/app/layout.tsx`, `next.config.ts`, database code, production. Never sign in or write to production.

## Verification

`npm run check` passes (paste). `npx playwright test tests/e2e/verifier.spec.ts` passes, with new tests for network vs paused (route abort vs 503), retry, and home links. Screenshots 390×844 in en and es-CO of not-found and network-failure states under `test-results/verifier-errors/`. Stop any server you start.

## Delivery

"Delivery" block from AGENTS.md. Leave changes uncommitted (the orchestrator commits).
