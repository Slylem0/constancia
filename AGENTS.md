# AGENTS.md — Rules for every agent working in this repository

Claude, Codex, and Hermes read this file. If your brief conflicts with this file, follow the
brief because it is more specific. In the absence of a brief, follow this file.

## Project

Our entry in the **AWS "Amplify Your Ideas"** hackathon is due January 15, 2027, at 23:59 GMT-8.
**Constancia** is a co-confirmed payment history for informal work (see
`docs/product/prd.md`). It runs on the **new AWS Amplify (Gen 3) Basic plan** (ADR-001).
The submission includes a web app live at a public URL, a public repository with an OSI license, a README, a video under
3 minutes, and an article of at least 500 words. See `docs/hackathon/requirements.md` for the full requirements.

Judges give equal weight (25% each) to **technical innovation and originality** (it also breaks ties),
**craft and execution, usefulness and impact, and creativity and storytelling**. Justify every decision
against all four criteria.

## Language (non-negotiable)

**Everything in this repo is written in English**: code, comments, docs, specs, ADRs, briefs,
commit messages, UI copy (source strings), README, article and video. The judges are Amazon
employees and Gate 1 is an AI reading English text.
- The app is **bilingual**: English is the default locale; Spanish (es-CO) is a full translation
  for real pilot users. All UI strings live in i18n files, never hardcoded.
- Only the conversation between the orchestrator and Pablo is in Spanish.

## Repository map

| Path | Contents |
|---|---|
| `docs/team/handoff.md` | **Read first.** Current state of each branch, rules in force, merge order, local tools |
| `docs/team/playbook.md` | Team phases, roles, gates, and definition of done |
| `docs/specs/` | Feature specs, the source of truth for what to build |
| `docs/decisions/` | ADRs documenting technical decisions and their rationale |
| `docs/product/` | PRD, users, and research |
| `docs/team/briefs/` | Versioned briefs for dispatched agents |
| `content/` | Article, video script, and demo material |
| `.claude/agents/` | Claude team roles |
| `docs/team/roles/` | Role preambles for Codex |
| `docs/team/autonomy.md` | What the team decides and what it asks Pablo |

## Working rules (non-negotiable)

1. **A spec is required before coding.** Implement only what an approved spec in `docs/specs/`
   covers. If the spec is ambiguous, ask or document the question. Stay within scope.
2. **TDD.** For each acceptance criterion, write a failing test, add the minimum code that
   passes it, then refactor. Never delete or weaken a test to make it pass.
3. **Edit only the files your brief permits.** If you need another file, note it in your delivery.
4. **Keep changes small.** One branch per task. Use atomic commits with conventional messages
   (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
5. **Run checks before calling the work done.** Run `npm run check` when available (lint,
   typecheck, and tests) and paste the output in your delivery. Evidence is required.
6. **Keep secrets out of the repository.** Never commit keys, `.env`, or
   `amplify_outputs.json` containing real data.
7. **Keep costs at zero.** Everything must fit within the AWS free tier. Record any cost in the ADR.

## Delivery format

```
## Delivery
- What I did: …
- Files changed: …
- Acceptance criteria covered: AC-1 ✅ (test: …), AC-2 ✅ …
- Check output: <paste output>
- Open questions, risks, and work not done: …
```
