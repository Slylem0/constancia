# Brief: story-docs — content writer (Claude)

## Goal

README, article and video script tell one consistent story built around the strongest, now-interactive claim — **a changed amount voids earlier assent; it counts only after both confirm the new version** — and reflect everything that is live as of December 22, 2026, so Gate 1 (an AI reading README + article) and the human judges score communication and originality higher.

## Context

- Read `AGENTS.md`, `docs/hackathon/requirements.md`, `docs/team/judging/2026-12-22.md` (7.5/10; its Submission package ranks 2 and 7 and the script part of 6 are this brief; also its "three costliest weaknesses" #3), `README.md`, `content/article.md`, `content/video/script.md`, `content/video/shot-list.md`, `content/build-log.md`.
- Live today (all on https://constancia.amplify.app): landing hero states "If anyone changes the amount, both of you confirm again. Until then, it doesn't count."; `/demo` lets the judge, as Doña Luz, choose "Doesn't match" on the December 5 payment, send COP 90,000, see December count zero while version 2 is pending, then Marisol confirms and it counts once (spec 012 AC-12); `/v` sample shows "20 confirmed payments · COP 2,000,000" for June–November (spec 006 AC-18), with recovery actions on every error (rev. 7); MIT license; security headers (ADR-005); branded 404. A parallel agent is polishing the demo (history copy while pending, a visible "Try a correction" choice, December total from 0 to COP 90,000, ending on the sample) — describe the flow at the level that stays true either way.
- The weakness to fix: "A judge following the article expects to correct June. The interactive choice changes December, the pending history sounds final, and the live certificate excludes December entirely." Make the README and article opening give a linked, concrete instruction ("Open the demo, choose Doesn't match on December 5 and watch COP 90,000 count once"), label June 15 as saved history (110,000 → 100,000, reconfirmed), and state the six-month cutoff (June–November) so nobody expects December in the certificate.

## What to write

1. `README.md`: opening with the one-minute instruction and links; status section updated to December 22 (what's live, specs 006 rev. 7, 011 rev. 7, 012 AC-12, ADR-005, license); keep honest limits (no real pilot users yet). Keep `<VIDEO_URL>` / `<ARTICLE_URL>` placeholders (publishing is Pablo's).
2. `content/article.md`: condense around the correction and one Gen 3 deployment result; keep every required section (summary, problem, aha, community tip, lessons/what we'd change, operating cost); update the dateline; ≥ 500 words but tighter than now. Use public GitHub links (https://github.com/Slylem0/constancia/blob/main/...) instead of relative paths.
3. `content/video/script.md` and `content/video/shot-list.md`: cut to ≤ 2:45 including holds; scenes for the hero rule, the interactive Doesn't match → pending zero → counted once, and the dated verifier total; keep the honest-limits scene, the competition mention, and description instructions starting with #AWSAmplifyCompetition per requirements. ≤ 380 spoken words with timecodes.
4. A short dated entry in `content/build-log.md` for December 22 (what changed, 7.0 → 7.5 mock score, what the orchestration did).
5. Run the `antislop` skill over the README opening and the article before delivery and fix what it finds. Plain, specific English; no hype words; never claim users, results or acceptance we don't have.

## Files you may edit

`README.md`, `content/article.md`, `content/video/script.md`, `content/video/shot-list.md`, `content/build-log.md`.

## Files to leave alone

All code, specs, `src/i18n/*`, `docs/**`, and everything under `content/video/` except those two files.

## Verification

Word counts (`wc -w`) for article and spoken script; every link you add checked with `curl -sI` (200); `npm run check` passes (paste).

## Delivery

"Delivery" block from AGENTS.md. Commit atomically with conventional messages on your branch.
