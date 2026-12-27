# Decision authority for the team and Pablo

The team works independently. Pablo owns the product and delegates day-to-day work. He owns
decisions that change **what** we build, **whom** it serves, **what it costs**, or **what we
publish**. Follow the table and escalate when in doubt.

## Decision rights

| The team decides and records its decision | Ask Pablo |
|---|---|
| How to implement work covered by an approved spec or accepted ADR | Approving a spec or accepting an ADR |
| UI details within `DESIGN.md` | Changes in scope, including adding, removing, or changing features |
| Tests, refactors, bug fixes, and development dependencies | Any spending or AWS service outside the free plan |
| Assigning, retrying, and reassigning agent work | Irreversible creation, deletion, or modification of resources in the AWS account |
| Merging to `main` when all gates pass (authorized by Pablo on 2026-12-07; for the December 25 expansion, Pablo tries each branch and says yes first) | Publishing outside the repository, including Builder Center, the video, the article, social media, or a public repository |
| Research, drafts, and disposable prototypes | Anything involving real pilot participants (his mother, employers, landlords) and their data |
| Copy and documentation corrections | Changes to the idea, category, or video story |
| | Disagreements between two roles when specs and ADRs give no way to resolve them |

## Escalation

1. **Blocking.** When no useful work can proceed without an answer, the orchestrator asks
   immediately in the conversation, with options, a recommendation, and the effect of each answer.
2. **Nonblocking.** Record the question in `docs/team/pending-decisions.md` and continue other
   work. The orchestrator groups questions and presents them in priority order.
3. Every question for Pablo must be **self-contained**, with a recommendation and the
   consequence of each option. Avoid open-ended questions such as "What should I do?"

## Visibility

- `docs/team/reportes/YYYY-MM-DD.md` — daily orchestrator report covering completed and
  ongoing work, risks, Claude and Codex quota, and decisions made by the team.
- `docs/team/agenda.md` — major decisions and their status.
- `content/build-log.md` — "aha" moments for the article.
