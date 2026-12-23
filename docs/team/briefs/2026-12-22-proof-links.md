# Brief: proof-links — content writer (Codex)

## Goal

README and article point judges straight at the tests that prove the correction rule, every evidence link is pinned to a public commit, and a ready-to-paste Builder Center project description exists.

## Context

- Evening mock judging: `docs/team/judging/2026-12-22b.md`, ranks 1 and 3 of "Ten changes".
- Tests proving the rule: `tests/db/core.test.ts` (stale confirmation rejection, hash vectors). Find the exact test names and line numbers.
- Public repo: https://github.com/Slylem0/constancia (branch `main`). Pin links as `https://github.com/Slylem0/constancia/blob/<full-sha>/<path>#L<n>` using a commit that is already on origin/main (`git log origin/main -1`). Check each one anonymously with `curl -s -o /dev/null -w '%{http_code}'` → 200.
- Links to pin: deployment evidence `docs/ops/evidence/2026-12-10-gen3.md`, skill proof `docs/hackathon/agent-toolkit-proof.md#skill-use-tied-to-an-implemented-decision-excerpt-2026-12-09`, the test links above, ADR-003.

## Tasks

1. In `README.md` and `content/article.md`: add one short sentence linking the stale-confirmation rejection test and the hash vectors (e.g. "The rule is enforced in the database: see the test that rejects a confirmation of an old version"). Replace mutable `main` evidence links with pinned ones. Keep the article ≥ 500 and ≤ 1,450 words. Do not touch VIDEO_URL / ARTICLE_URL placeholders.
2. New `content/builder-center/project.md`: title (≤ 255 chars), description (≤ 512 chars, count them and state the count) leading with "A payer corrects 100,000 to 90,000. Neither amount counts until the worker agrees.", then Amplify Gen 3 Postgres + RLS and the /demo link; a body (~250 words) with app, repo, demo, article and video placeholders, category Social Good and tag `#social-good`. Plain, specific English; no hype words (run through the antislop principles: no "revolutionary", "seamless", "empower", no rule-of-three filler).
3. If you edit `src/i18n/*.json` (you should not need to), run `node scripts/letter-evals --record-mock`.

## Files you may edit

`README.md`, `content/article.md`, `content/builder-center/project.md` (new).

## Files to leave alone

Everything else.

## Verification

`npm run check` passes; list every pinned URL with its HTTP code; `wc -w content/article.md`.

## Delivery

"Delivery" block from AGENTS.md. Codex cannot commit; leave changes uncommitted.
