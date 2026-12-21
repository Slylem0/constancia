# Brief: article-lead — content writer (Codex)

## Goal

Raise originality and communication in the submission text. Implements ranks 2 and 4 (text part only) of `docs/team/judging/2026-12-21.md`.

## Changes

1. Open `content/article.md` with the question the product answers: who confirms a corrected cash payment? The rule "a correction drops the old confirmation until both agree again" comes before AI letter writing. Change the title to match.
2. Use one correction example in the article and README: the public demo's June 15 payment, recorded at COP 110,000, corrected by Doña Luz to COP 100,000 and confirmed again by Marisol. It is demo data; say so.
3. Separate clearly: the `/demo` tour shows the standard letter text; the 96 live samples are a model evaluation. Neither is real use.
4. Cut the hosting comparison duplicated between article and README; keep the evidence and all six required sections (`docs/hackathon/requirements.md`). Keep one `#social-good` tag.
5. In the article, replace relative repo links with links to https://github.com/Slylem0/constancia pinned to a commit that contains the file.
6. README "Status": specs now run to 012 (the guided demo); its AC-7 is deferred. Check that every date and figure matches the repo and the live certificate.

Plain, concrete English. No unsupported claims, no invented users. Leave `<VIDEO_URL>` and `<ARTICLE_URL>` as they are. Publish nothing.

## Files you may edit

`content/article.md`, `README.md`. Leave everything else alone, `content/video/**` included.

## Verification

Every link returns 200 or resolves to a file; article word count and sections checked against the requirements; `npm run check` passes.

## Delivery

"Delivery" block from AGENTS.md. Leave changes uncommitted.
