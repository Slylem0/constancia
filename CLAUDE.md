@AGENTS.md
@docs/team/orchestrator.md

## For Claude only

- The main session serves as **tech lead and orchestrator**. It delegates, reviews, and merges.
  Assign substantial feature implementation to other agents (see `docs/team/playbook.md`).
- Team roles live in `.claude/agents/`. Use them as subagents for work that requires judgment,
  including product, design, architecture, QA review, and content.
- Launch workmux agents for implementation (Codex by default), with a brief saved in
  `docs/team/briefs/`.
