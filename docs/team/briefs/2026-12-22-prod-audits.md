# Brief: prod-audits — devops/SRE + security (Codex)

Preamble: read and adopt `docs/team/roles/devops-sre.md`.

## Goal

`docs/ops/evidence/2026-12-22-audits.md` exists with two audits of Constancia as it runs today, each finding ranked (high/medium/low) with evidence and a concrete fix (file + change), so the orchestrator can schedule fixes before the January 3 freeze and keep the app up through judging (January 16 – February 12, 2027).

## Audit 1 — passive web perimeter (OWASP Top 10:2025)

Follow the method in `/tmp/claude-1000/s/281204605090/scratchpad/ecc/web-perimeter-owasp-2025-audit/SKILL.md` (read it fully, including its "Important Safety Contract") against **https://constancia.amplify.app** only (and the backend origin `https://constancia.backend.amplify.app` for CORS/header checks only).

- Passive and bounded: `curl` with `--connect-timeout 3 --max-time 5`, at most a few requests per check, no brute force, no fuzzing, no credentials, no sign-in, no writes, never print secret contents (boolean signals only).
- Cache-poisoning probe only if the skill's query-key isolation proof passes; otherwise record "not run: isolation not proven".
- Do not use any external scanner or scorecard API.
- Cover: exposed artifacts (`/.git/HEAD`, `/.git/config`, dotenv-style paths, `package.json`/lockfiles, `.map` source maps), CORS origin reflection on the site and on the Data API origin, unkeyed-header reflection, security headers vs `next.config.ts` and ADR-005, `robots.txt`/`sitemap.xml`/`security.txt`/`llms.txt`, cookie flags if any, HTTP→HTTPS redirect, TLS basics.

## Audit 2 — production readiness through judging

Follow `/tmp/claude-1000/s/281204605090/scratchpad/ecc/production-audit/SKILL.md`, using local evidence only (repo, configs, `docs/ops/`, `.github/workflows/`, `amplify.jsonc`, `gh run list` for the keep-alive workflow, live GETs). Focus on what would make a judge find the app broken between January 16 and February 12, 2027:

- Basic-plan backend inactivity pause: keep-alive workflow (`.github/workflows/keep-alive.yml`) schedule, last scheduled outcomes (`gh run list --workflow keep-alive.yml -L 20`), what happens if GitHub disables scheduled workflows on a quiet repo (60-day rule), alerting.
- Quotas and caps: Bedrock daily cap and template fallback, certificate/screenshot quotas, Amplify Basic limits; what a judge sees when a cap is hit.
- Live sample certificate expiry (`docs/ops/demo.md`): when does it expire relative to February 12, 2027?
- Error/empty states on `/`, `/demo`, `/v`, `/sign-in` when the backend is paused or slow.
- Migration 20261223000000 (payment reference) just deployed: confirm the live sample still renders and `/v` has no console errors.
- Cost risk with overage off; log retention.

## Files you may edit

- `docs/ops/evidence/2026-12-22-audits.md` (new). Nothing else.

## Files to leave alone

Everything else; report only. No production writes, no deploys, no workflow dispatch.

## Delivery

"Delivery" block from AGENTS.md listing every URL probed and command run. End the report with a table "Fix before Jan 3 / Fix before Jan 15 / Accept" and, for each fix, whether it needs Pablo. Codex cannot commit; leave the file uncommitted.
