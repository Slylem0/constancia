# Brief: signin-security-review — security reviewer (Codex)

Preamble: read and adopt `.claude/agents/security-reviewer.md`, then `AGENTS.md`.

## Goal

A PASS or FAIL verdict, with reproducible findings, on branch `signin-page` before it merges. Review only; change no product code.

## Context

- Diff: `git diff main...signin-page` (the branch exists in this repository).
- Brief it implements: `docs/team/briefs/2026-12-20-signin-page.md`. Specs 001 and 011 as amended on that branch (`git show signin-page:docs/specs/001-accounts-and-link.md`).
- It was meant to move and restyle sign-in UI into `/sign-in` with no change to auth logic.

## Check

1. No change to auth logic, tokens, session handling, API routes or migrations.
2. Email-link and Google return URLs still work; no open redirect through any return/next parameter.
3. `/join` and `/confirm` keep the invitation token and return path; no token reaches logs, query strings or a referrer.
4. Signed-in visitors on `/sign-in` go to `/`; no redirect loop.
5. Error messages do not reveal whether an email has an account.
6. No auth assertion in existing tests was deleted or weakened.
7. Run `npm run check` and the full e2e suite against that branch's code; paste results.

## Files you may edit

`docs/team/reports/2026-12-21-signin-security-review.md` (new) only.

## Delivery

"Delivery" block from AGENTS.md with the verdict first. Leave the file uncommitted.
