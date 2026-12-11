# Brief: gen3-features — DevOps / SRE (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/devops-sre.md`, `amplify.jsonc`, `docs/ops/deploy.md`,
`docs/decisions/` (ADR-001, ADR-002), and the Amplify Gen 3 skill references in
`/home/pablo/.claude/skills/aws-amplify/references/`: `core-env.md`, `access-control.md`, `pull-request-deployments.md`,
`core-git.md`, `logs.md`, `metrics.md`, `firewall.md`, `gradual-deployment.md`, `deployment-deploy.md`,
`agent-workflows.md`, `troubleshooting.md`. Use `aws amplifygen3` at `~/.local/bin` (app `constancia`, region us-east-1).
Preamble: senior SRE; evidence over claims; least privilege; zero added cost.

## Why
Judges are AWS staff. We want to visibly use what is new in Amplify Gen 3 and is not available the same way on
Vercel + Supabase. Pablo approved this on 2026-12-10.

## Do (in this order; stop and report if a step would cost money, needs a browser login, or is unsupported)
1. **Preview environment:** deploy the current `main` to the existing `preview` environment (with its own backend
   and migrations) and protect it with Gen 3 **access control** so only signed-in team members can open it.
   Record the preview URL. Do not seed real data; you may run `scripts/seed-demo.mjs` against preview only if the
   script supports targeting it safely.
2. **Firewall logs and access logs** (`logs-config`): enable them for `preview` and `production` if the Basic plan
   includes them at no extra charge (check the references; if any cost or retention charge applies, do NOT enable
   on production, write the cost in your delivery). Show one sample query of each.
3. **Pull request deployments:** if the GitHub repo `Slylem0/constancia` (public) can be connected for PR previews
   without Pablo's browser, set it up; otherwise write the exact steps Pablo must run (`! command`) in your delivery.
4. **Gradual deployment:** document how a canary/linear rollout would be run for production
   (`docs/ops/deploy.md`), and if it needs no extra cost, configure it as the default for production deploys.
   Do not deploy to production yourself.
5. **Metrics:** capture the available metrics for production (requests, errors, latency) with the CLI and save a
   snapshot as evidence in `docs/ops/evidence/2026-12-10-gen3.md`.

## Rules
- **Never** run `deploy -e production`, rollback, promote, delete anything, change auth, disable access control,
  or change production env vars. Production is only touched by step 2 (logs), and only if free.
- No secrets in the repo. No changes to `src/` or migrations.

## Files you may touch
`docs/ops/deploy.md`, `docs/ops/evidence/` (new), `docs/decisions/ADR-004-gen3-platform-features.md` (new: what we
enabled, why, cost, what we did not and why), `amplify.jsonc` (only if a feature needs it; explain in the ADR).

## Deliver
Do not commit. Delivery block from AGENTS.md with: each step's status, exact commands run and their outputs
(trimmed), preview URL, costs found, and what Pablo must do.
