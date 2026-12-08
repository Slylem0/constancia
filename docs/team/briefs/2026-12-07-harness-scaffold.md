# Brief: harness-scaffold — DevOps + test engineer (Claude)

## Goal
A working, empty-but-real Constancia app skeleton with the full engineering harness, so that
from tomorrow every agent can do TDD against specs and every merge is verified by machines.
Plus a 1-day **platform spike** on the new Amplify (Gen 3) that answers ADR-002's open risks.

## Read first
`AGENTS.md`, `docs/decisions/ADR-001-*.md`, `docs/decisions/ADR-002-*.md` (especially §8
testing/scripts and the "unconfirmed risks"), `docs/architecture.md`, `DESIGN.md`,
`design/prototypes/tokens.css`, `docs/team/roles/devops-sre.md`, `docs/team/roles/test-engineer.md`.
Use the **aws-amplify** skill (installed) for every Gen 3 command and file format; do not rely on memory.

## Build
1. Next.js app per ADR-002 (TypeScript strict, App Router). Package manager: npm.
2. i18n: `en` default + `es-CO`, message catalogs, a language switch component, a test that
   fails if any key is missing in a locale.
3. Styles: port `design/prototypes/tokens.css` as the app's design tokens. One placeholder home
   page and one static `/v` verifier placeholder page (no business logic yet).
4. Gen 3 backend scaffold (`amplify.jsonc`, local backend, an initial empty migration) per the skill.
5. Harness scripts exactly as ADR-002 §8: `npm run check` (lint + typecheck + unit, no Docker)
   and `npm run check:full` (db lint, RLS/RPC tests against the local backend, Playwright e2e
   incl. axe accessibility). Each with at least one real passing test.
6. GitHub Actions CI running `npm run check` (+ `check:full` if feasible) on push and PR.
7. Claude Code hooks are NOT in scope (the orchestrator handles them).

## Spike (AWS account authorized by Pablo, Basic plan only)
Use `~/.local/bin/aws` (v2.43+; `/usr/bin/aws` is too old). Create a throwaway Gen 3 app
`constancia-spike`, deploy the skeleton, and answer with evidence each unconfirmed risk listed
in ADR-002 (anonymous call counts as "use"? build vCPU-h; idle backend BCU-h; static files
served while SSR paused; passwordless tokens in local tests; generateObject with Nova if cheap
to test). **Never** run anything that costs money or is irreversible beyond the throwaway app;
if a step needs that, stop and write the exact command in your delivery for Pablo.
Keep the deployed URL alive (do NOT delete the spike app; the orchestrator decides).

## You may touch
Everything at repo root needed for the app (package.json, src/ or app/, amplify/ or amplify.jsonc,
migrations, tests/, playwright config, .github/workflows/, .gitignore), plus
`docs/ops/runbook.md` and `docs/decisions/spike-gen3-results.md` (new).
## Do NOT touch
`AGENTS.md`, `CLAUDE.md`, `docs/team/**`, `docs/specs/**`, `docs/product/**`, `docs/legal/**`,
`DESIGN.md`, `design/**`, `.claude/**` — other agents are editing them.

## Verify
`npm run check` and `npm run check:full` green locally; CI green on your branch after push
(push your branch: `git push -u origin harness-scaffold`); deployed spike URL loads.

## Deliver
The Delivery block from AGENTS.md + the spike results table + the exact lines to add to
AGENTS.md about the commands (the orchestrator will add them). Commit on your branch.
