# Brief: <branch> — <role>

<For Codex agents, paste the preamble from docs/team/roles/<role>.md here.>

> Save every dispatched brief as `docs/team/briefs/YYYY-MM-DD-<rama>.md`.
> An agent knows only what is written here and in AGENTS.md.

## Goal

In one sentence, say what must exist when the work is done.

## Context

- Current state and rules — `/home/pablo/Projects/amplify-hackthon/docs/team/handoff.md`
- Spec — `docs/specs/NNN-….md` (criteria AC-x through AC-y)
- Relevant ADRs — …
- Existing work to reuse — …

## Files you may edit

- …

## Files to leave alone

- …

## Interface to preserve

Types, signatures, routes, or data models other agents rely on.

## Working method

1. For each AC, go from a failing test → minimum code → refactor.
2. If you change `src/i18n/*.json`, run `node scripts/letter-evals --record-mock` (the letter eval fingerprints the catalogs).
3. Run `npm run check` before delivery.

## Verification

Give the exact commands and expected output.

If the task changes any existing string in `src/i18n/*.json`, also require: search all of `tests/`
for each old string (`grep -rn "<old text>" tests/`) and run the full `npx playwright test`, not
only the suites named here. (2026-12-23: a pronoun change broke `tests/e2e/core.spec.ts`, which the
brief did not list.)

## Delivery

Use the "Delivery" block in AGENTS.md.
