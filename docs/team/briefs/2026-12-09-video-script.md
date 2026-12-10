# Brief: video-script — video producer (Kiro)

Read first: `AGENTS.md`, `.claude/agents/video-producer.md`, `docs/hackathon/requirements.md` (video
rules), `README.md`, `content/article.md`, `docs/product/prd.md`, `DESIGN.md`, `docs/ops/demo.md`,
`docs/team/judging/2026-12-09.md` (what judges score), specs 001–011 titles in `docs/specs/`.

## Goal
Write `content/video/script.md`: a production script for a demo video **under 3 minutes (target
2:40)**, in English, that a judge (Amazon employee) understands without sound and with sound.
- Structure by timecode: the problem (one real-feeling person, no invented statistics), the product
  in action on the live app (record → the payer confirms → issue the certificate → anyone verifies at
  `/v`), the AI reference letter ("the model writes words, code inserts every number"), and how it is
  built on Amplify Gen 3 (managed Postgres with RLS, Bedrock integration pinned with budget alerts,
  live evals 2/96 → 96/96). End on the public URL.
- For every shot: timecode, what is on screen (exact route and screen, using only the demo accounts
  and demo certificate in `docs/ops/demo.md`), voiceover line, on-screen caption. Voiceover ≤ 380 words.
- Then `content/video/shot-list.md`: the screen recordings to capture (route, account, viewport
  1280×720 and 390×844, actions in order) and the stills/diagram needed.
- Claims must match the README and the product limits (`docs/legal/risks.md` §2): never "verified
  income", "official", "proof of income", or promises of acceptance by landlords or lenders. No real
  people's data. Do not invent user numbers or testimonials.
- Plain, specific language; run the antislop checklist on your own text before delivering
  (no "seamless", "game-changer", "not X but Y", rule-of-three filler, staccato fragments).

## Files you may touch
`content/video/` (new files only). Nothing else. Do not record or publish anything.

## Deliver
Commit on your branch (`docs: video script and shot list`, ending with
`Co-Authored-By: Kiro <noreply@kiro.dev>`). Do not push or merge. Final message: total runtime,
voiceover word count, and open questions for Pablo.
