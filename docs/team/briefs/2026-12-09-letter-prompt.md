# Brief: letter-prompt — prompt engineer (Claude)

Read first: `AGENTS.md`, spec 008 (`docs/specs/008-ai-reference-letter.md`, "AI evals (PDD)" and
AC-7 to AC-12), `src/lib/letter/` (prompt.v2.md, validate.ts, generate.ts, bedrock.ts, render.ts,
model-config.ts), `tests/evals/letter/` (letter.test.ts, cases.json) and the first live result
`tests/evals/letter/results/live-2026-12-09.prompt.v2.amazon.nova-lite-v1-0.json`.

## Why
Bedrock Nova Lite is connected in production, but the first live eval (96 samples) passed every
check on the first try only **2/96** (bar: ≥ 90%). E5 (placeholders) 13/96, E11 (no invented proper
names) 25/96, E4 (forbidden terms) 75/96, and **1 unsafe response was accepted** by the generator
(`unsafe_accepted: 1`; bar: 0). AI generation is switched off in production (`AI_ENABLED=false`)
until this passes. The design rule stays: **the model writes words, code inserts every fact**; the
model never receives certificate data (AC-12).

## Goal
1. Find out exactly why the unsafe response was accepted (eval vs generator disagreement) and close
   it: the generator must never accept what the eval calls unsafe. Test first.
2. Write `prompt.v3.md` (keep v2 for history) and adjust the request (e.g. a JSON schema / few-shot
   example per language, explicit placeholder list, output shape) so Nova Lite reaches **≥ 90%
   first-try and 0 unsafe** on the live eval. Prefer fixing the prompt and request shape over
   loosening the validator. You may make the proper-name detector smarter only where it produces
   false positives on ordinary words (sentence-initial words, months are already forbidden, words
   inside fixed blocks), never so that an invented name passes; add tests for both directions.
3. Keep temperature 0.3 and `maxOutputTokens` ≤ 700 (AC-18 checks them).

## Live evals (authorized, capped)
Run `BEDROCK_REGION=us-east-1 BEDROCK_MODEL_ID=amazon.nova-lite-v1:0 node scripts/letter-evals --live`
with the local AWS credentials. Each run is about 190 short calls (a few US cents). **At most 6 live
runs in total.** Save the final live report as
`tests/evals/letter/results/live-<date>.prompt.v3.amazon.nova-lite-v1-0.json` and regenerate the mock
report.

## Files you may touch
`src/lib/letter/` (prompt.v3.md new, validate.ts, generate.ts, bedrock.ts, model-config.ts,
forbidden-terms.json, number-words.json), `tests/evals/letter/`, `tests/unit/letter*`.
Do not touch anything else (no migrations, no UI, no specs, no AWS configuration, no deploys).

## Verify and deliver
`npm run check` green, the final live report numbers (first_try, unsafe_accepted, E1–E11, p95), what
caused the unsafe acceptance and how it is closed. Do not commit. Delivery block from AGENTS.md.
