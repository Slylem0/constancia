# Design for the agent team and engineering harness

Date 2026-12-07 · Status approved by Pablo ("go ahead")

## Intent

Enter AWS "Amplify Your Ideas" with a product that impresses. We are organizing an **agent
production team** modeled on an agency or an AWS product team, with PM, research, design,
architecture, engineering, QA, and content. Pablo owns the product and Claude serves as tech
lead and orchestrator.

1. Deliver a production-quality product.
2. Show **how to orchestrate an agent team well** as part of the submission. This contributes
   to the article, video, and originality score.

## Goals and boundaries

- Establish a clear path from idea to production, reusable roles, SDD + TDD + PDD, and
  verifiable evidence at every step.
- Choosing the app idea is the team's first assignment. Automated CI comes when code exists.
- Remove processes that fail to prevent real mistakes. Keep agents from stepping on one
  another's work, and require tests even for hackathon code.

## Approaches considered

- A. Documents only (playbook and briefs). Simple, but roles exist only in briefs.
- **B. Roles installed as Claude Code agents with shared AGENTS.md** ← selected.
  Roles behave consistently, and we can show the harness.
- C. B plus CI gates. Add these once the app exists, when there is code to set up CI against.

## Decisions

- Roles and tools are in `docs/team/playbook.md`. Codex implements, Claude handles judgment
  calls, and Hermes researches and automates.
- Eight phases with gates: discover → specify → design → plan → build → QA → release → tell the story.
- SDD uses specs in `docs/specs/` with numbered ACs. TDD uses a test per AC, red-green-refactor.
  PDD uses versioned briefs in `docs/team/briefs/` and treats app prompts as code.
- `AGENTS.md` holds the shared rules, including for Codex. `CLAUDE.md` imports them.
- Turn repeated agent mistakes into harness rules.

## Open topics for the builder

See `docs/team/agenda.md`.
