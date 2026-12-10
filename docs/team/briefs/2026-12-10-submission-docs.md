# Brief: submission-docs — content writer (Kiro)

Read first: `AGENTS.md`, `.claude/agents/content-writer.md`, `docs/team/judging/2026-12-10.md` (changes 3, 4, 5, 6,
7 and the "Rough edges"), `docs/hackathon/requirements.md`, `README.md`, `content/article.md`, `docs/architecture.md`,
`docs/team/pending-decisions.md` (category `#social-good`, known competitors), `git log --oneline -40`.

## Facts as of 2026-12-10 (use these, verify against git log)
- Production (https://constancia.amplify.app) runs specs 001–011, **including 007 (assisted screenshot reading,
  live eval 10/10 on amount, date, currency and method after prompt v2; v1 scored 0/10 then 3/10)** and 009 rev. 7.
- AI letters: prompt v3, live eval 96/96 first try, 0 unsafe (v2 was 2/96).
- First-user walkthrough at 360 px in es-CO: 16 findings, 13 fixed (`docs/product/research/walkthrough-2026-12-10.md`).
- "Witness" is being renamed to "client" in the UI (in progress on another branch); in docs say "client (the person
  who paid)" for the user-facing role.
- Not yet: video recorded, article published, real-user sessions, repo is private (Pablo will decide).
- Measured Bedrock cost: unknown (Pablo has billing access) — keep the estimate and say it is an estimate.

## Do
1. README: a five-line "At a glance" block at the top (problem with the DANE figure, solution, how Amplify Gen 3 is
   used, cost, category tag `#social-good`, links: live app, demo certificate, video and article placeholders kept as
   `<VIDEO_URL>` / `<ARTICLE_URL>`). Move "Trust and privacy" and "Run locally" lower. Fix the stale status (007 is
   live), remove the contradictory "live Bedrock invocation not demonstrated" sentence, add screenshot reading as the
   second Bedrock use in the cost table.
2. A short differentiation table in README and article: Constancia vs Unforged vs La Jefa vs Meu Acerto (who confirms,
   versioned history, shareable without an account, what it deliberately does not claim). Only facts you can source
   from the repo; mark anything unverified.
3. Article: `#social-good` as the first line, replace the four `<PILOT_NUMBERS>` with a short "What we measured"
   section (live evals, test counts, walkthrough, estimated cost), keep it honest that no real users were tested
   yet, remove "Draft … Not published" only from the body text that judges would read (keep a one-line note at the
   very top in an HTML comment), lead with "AI writes the words, code inserts every number". Keep ≥ 500 words and the
   six required sections.
4. `docs/architecture.md`: replace the Lambda keep-alive prose with what exists (GitHub Actions heartbeat) and the
   ADR-003 two-step deletion.
5. Run the antislop checklist on everything you write (no "seamless", "not X but Y", rule-of-three filler,
   staccato fragments, unsourced numbers).

## Files you may touch
`README.md`, `content/article.md`, `docs/architecture.md`. Nothing else.

## Deliver
Commit on your branch (`docs: submission README, article and architecture refresh`, ending with
`Co-Authored-By: Kiro <noreply@kiro.dev>`). Do not push or merge. Final message: what changed per item, word count.
