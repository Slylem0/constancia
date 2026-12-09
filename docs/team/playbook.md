# Team playbook

We work as a small product team, with Pablo as the human product owner and approver, and agents
in defined roles. We use **harness engineering** to make work easy to verify and mistakes hard
to miss, through specs, tests, checks, and reviews.

## Roles

Claude agents live in `.claude/agents/`. Codex agents run in workmux with a role preamble from
`docs/team/roles/` included in the brief.

| Area | Role | Who | Deliverable |
|---|---|---|---|
| Leadership | Product owner | Pablo (human) | Approves specs, ADRs, scope, and publications |
| Leadership | Tech lead / orchestrator | Claude, main session (`docs/team/orchestrator.md`) | Assignments, reviews, merges, and reports |
| Product | Product Manager | `product-manager` | PRD, specs, priorities |
| Product | User researcher | `ux-researcher` | Pilot scripts and findings |
| Product | Market and technical researcher | `researcher` or Hermes | Sourced reports |
| Product | Legal and privacy | `legal-privacy` | Risks, terms, privacy |
| Design | UX/UI designer | `ux-designer` or `-a cc` | `DESIGN.md`, flows, reviews |
| Engineering | AWS architect | `aws-architect` | ADRs, architecture, costs |
| Engineering | Frontend | Codex + `roles/frontend-engineer.md` | Screens with tests |
| Engineering | Backend and data | Codex + `roles/backend-engineer.md` | Migrations, RLS, logic |
| Engineering | DevOps / SRE | Codex or Hermes + `roles/devops-sre.md` | CI, deployment, keep-alive, runbook |
| Quality | Test engineer | Codex + `roles/test-engineer.md` | End-to-end tests, AC coverage |
| Quality | Code reviewer | `code-reviewer` | Verdict on the diff |
| Quality | Security reviewer | `security-reviewer` | Verdict on auth, RLS, and integrity |
| Quality | QA | `qa-reviewer` | Verdict on behavior |
| Launch | Content / DevRel | `content-writer` | Article, README, listing |
| Launch | Video producer | `video-producer` (`-a cc` for editing) | Script, video |
| Launch | Judge simulator | `judge-simulator` | Weekly score and priority changes |

See `docs/team/autonomy.md` for decision authority and escalation, and `docs/team/roadmap.md`
for the schedule.

## Workflow from idea to production

```
 0 Discover ──► 1 Specify ──► 2 Design ──► 3 Plan ──► 4 Build (TDD) ──► 5 QA ──► 6 Release ──► 7 Tell the story
   PM + Research   PM (spec)    UX + Architect   Tech lead   Codex in parallel   QA      Tech lead      Content
       ▲ gate         ▲ gate          ▲ gate                        ▲ gate              ▲ gate     ▲ gate
```

Each **gate** has a concrete requirement.

| Gate | Requirement | Approver |
|---|---|---|
| Idea | Idea matrix scored on the four judging criteria | Pablo |
| Spec | Approved spec with verifiable acceptance criteria | Pablo |
| Design | Flow, screens, and architecture ADR | Pablo |
| Code | Passing tests and checks, `code-reviewer` approval, and `security-reviewer` approval if auth, RLS, or integrity is affected | Tech lead |
| QA | `qa-reviewer` passes the branch's Amplify preview | Tech lead |
| Release | Merge to `main` → automatic Amplify deployment, followed by a smoke test at the public URL | Pablo |

## Three disciplines

**SDD — Spec-Driven Development.** The spec (`docs/specs/NNN-nombre.md`, with the template in
`docs/specs/_template.md`) is the source of truth. Every acceptance criterion has an ID
(`AC-1`…) and is verifiable. Code and tests reference those IDs.

**TDD — Test-Driven Development.** Red → green → refactor for each criterion. Use the test
pyramid: unit tests (Vitest) for logic, integration tests for Amplify functions and data, and
end-to-end tests (Playwright) for the main demo flows. An AC is complete only when tested.

**PDD — Prompt-Driven Development.** Treat prompts as code. Save every dispatched brief in
`docs/team/briefs/` using `_template.md`, version it, and improve it when an agent makes a
mistake. If the app uses AI, store its prompts in dedicated files and give them evaluations
and tests like any other feature.

## Feature definition of done

- [ ] Every AC in the spec has a passing test
- [ ] `npm run check` passes (lint, typecheck, and tests)
- [ ] `code-reviewer` approves (and `security-reviewer` if applicable), and the tech lead reads the diff
- [ ] `qa-reviewer` tests and passes the preview
- [ ] The feature is deployed and tested at the public URL
- [ ] If anything visible changed, a screenshot or clip is saved in `content/demo/` for the video

## Orchestration rules

- Run at most 3–4 agents at a time. Parallel tasks must edit different files.
- Use Codex for bounded tasks with a clear definition of done, Claude for design, judgment,
  and copy, and Hermes for research and automation. If a provider exceeds 80% of its quota,
  shift work to the other provider.
- Codex leaves commits to the tech lead, who reviews and commits the work.
- Turn recurring agent mistakes into rules in `AGENTS.md` or the brief template. This improves
  the harness and provides material for the article.
