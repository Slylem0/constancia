# Brief: readiness-fixes — devops/SRE + frontend (Codex)

Preamble: read and adopt `docs/team/roles/devops-sre.md` (and `frontend-engineer.md` for the CoreApp change).

## Goal

The fixes from `docs/ops/evidence/2026-12-22-audits.md` that need no account access are done: R3 (sign-in deadline), the code part of R1 (keep-alive hardening), P2 (security.txt), and the runbook updates for R1/R4/R6.

## Tasks

1. **R3 — bounded session start.** In `src/components/core-app.tsx`, bound session initialization (and method discovery) with a deadline (8 s, like `src/lib/verifier/load.ts`), ignore late results, and show a bilingual message with **Retry** and **Try the demo** (`/demo`) actions. First amend the relevant spec (`docs/specs/001-accounts-and-link.md`, add a short rev entry and one AC), then TDD: unit tests for delayed and rejected responses, and an e2e in `tests/e2e/sign-in-page.spec.ts` that stalls the auth request and sees the message. Strings in `src/i18n/en.json` and `src/i18n/es-CO.json` (then run `node scripts/letter-evals --record-mock`). The public landing must stay visible while the session loads (existing behavior).
2. **R1 — keep-alive hardening** in `.github/workflows/keep-alive.yml`: `timeout-minutes`, curl `--max-time`/`--retry 2`, fail the job unless the heartbeat response is the expected success body, run the deletion sweep step even if the heartbeat failed (`if: always()`), and keep the 12:17 UTC schedule. Do not dispatch the workflow; do not change secrets. Correct `docs/architecture.md` §7.2 and `docs/ops/deploy.md` to describe both steps.
3. **P2 — `public/.well-known/security.txt`** (RFC 9116): `Contact: https://github.com/Slylem0/constancia/security/advisories/new`, `Expires: 2027-12-31T23:59:59Z`, `Preferred-Languages: en, es`, `Canonical: https://constancia.amplify.app/.well-known/security.txt`. No email or personal data. Make sure `next.config.ts` headers/rewrites serve it as `text/plain` (add a test if headers are tested).
4. **Runbook** `docs/ops/runbook.md`: a "Judging window (Jan 16–Feb 12, 2027)" section with: a weekly check list (keep-alive last scheduled success < 36 h, live sample renders, Amplify Basic usage headroom with 50/80/100% actions and a build-freeze threshold, CloudWatch retention 14 days, budget alert recipients), the recovery steps (re-enable a disabled scheduled workflow, resume a paused backend per `docs/ops/deploy.md`), and the reset times of app limits (Bogotá day for certificates/screenshots/letters, UTC day for model slots).

## Files you may edit

`src/components/core-app.tsx`, `src/i18n/en.json`, `src/i18n/es-CO.json`, `tests/unit/*` (new or existing for core-app), `tests/e2e/sign-in-page.spec.ts`, `tests/evals/letter/results/prompt.v3.amazon.nova-lite-v1-0.json` (only via `--record-mock`), `docs/specs/001-accounts-and-link.md`, `.github/workflows/keep-alive.yml`, `public/.well-known/security.txt` (new), `next.config.ts` (only if needed for security.txt), `docs/ops/runbook.md`, `docs/ops/deploy.md`, `docs/architecture.md` (§7.2 only).

## Files to leave alone

Everything else. No production writes, no deploy, no workflow dispatch.

## Verification

`npm run check` green; `npx playwright test tests/e2e/sign-in-page.spec.ts tests/e2e/landing.spec.ts tests/e2e/pages.spec.ts` green; `actionlint` if available on the workflow (or explain).

## Delivery

"Delivery" block from AGENTS.md. Codex cannot commit; leave changes uncommitted.
