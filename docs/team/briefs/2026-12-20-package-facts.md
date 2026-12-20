# Brief: package-facts — content writer (Codex)

## Goal

`README.md` and `content/article.md` are accurate as of 2026-12-20 and stronger for the Gate 1 AI reader: mock-judging changes #1 and #3 from `docs/team/judging/2026-12-20.md` are done.

## Context

- Read `docs/team/judging/2026-12-20.md` (whole file), `docs/decisions/` ADR-004 and its 2026-12-16 update, `docs/specs/003-confirmation-and-correction.md`, `content/build-log.md`.
- Gate 1 is an AI that extracts problem, solution, AWS use and operating cost. Make each explicit, short, and honest. No inflated claims; keep every existing honest limitation, but don't bury the pitch under caveats.
- Change #1: add a dated "Deployment (as of 2026-12-20)" paragraph citing ADR-004's update (GitHub branch deploys, branch mapping, fork-build protection, 7-day CloudWatch log retention). Replace "only metered line" wording with explicit assumptions for CloudWatch logs and Bedrock. Describe sign-in exactly as it is live on `main` (check `src/` for email code, Google, password; don't describe planned work as live). Update the README "Status" section, which stops at Dec 10.
- Change #3: add one worked correction example (labelled hypothetical, synthetic data): COP 100,000 payment → client disputes → worker corrects → fresh confirmation of the new version; explain why a confirmation never carries over to an edited version, and how this differs from checking a bank email. Add it to both README (short) and article (fuller, inside an existing section; keep the six required headings).
- Keep `<VIDEO_URL>` and `<ARTICLE_URL>` placeholders: those get filled at publication.
- Run the `antislop` checklist mentally: no "revolutionary", no "seamless", no em-dash chains, plain sentences.

## Files you may edit

- `README.md`, `content/article.md` only.

## Verification

- `wc -w content/article.md` stays ≥ 700 words; `grep -n '^## ' content/article.md` still shows the six required sections.
- Every factual claim about the deployment cites a file in the repo.

## Delivery

"Delivery" block from AGENTS.md. You cannot commit; leave changes uncommitted.
