# Brief: security-review-db — security reviewer (Codex)

Read first: `AGENTS.md`, `.claude/agents/security-reviewer.md` (use it as your role prompt), `docs/decisions/ADR-002*`, `docs/architecture.md` §3–4, `docs/api/rpc.md`, specs 001–004.

## Goal
Adversarial review of the merged database layer (`migrations/`, `tests/db/`). Look for: RLS gaps (a witness or worker reading/writing another link's data, anon access), security-definer functions without fixed `search_path` or that trust caller input, ways to mutate history (UPDATE/DELETE/TRUNCATE, DDL via functions, sequence or trigger bypass), hash-chain forgery or forks under concurrency, self-confirmation (a worker acting as her own witness), invitation token guessing/replay, quota bypass, PII leaks.

## How
Prove each finding with a failing test in `tests/db/security.test.ts` (it must fail on current code). Do not fix production code. If something is safe, write a passing test that locks it in.

## Files you may touch
`tests/db/security.test.ts`, `docs/reviews/2026-12-08-db-security.md` (findings: severity, repro, suggested fix, verdict pass/fail).

## Verify
Run `npm run check:full` (AWS CLI at `~/.local/bin/aws`, first on PATH). Paste which security tests fail and why. Do not commit. Delivery block from AGENTS.md.
