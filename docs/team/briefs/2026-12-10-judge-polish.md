# Brief: judge-polish — frontend engineer + UX writer (Kiro)

Read first: `AGENTS.md`, `DESIGN.md`, `docs/team/judging/2026-12-10.md` ("Rough edges on the live app" and change 8),
specs 006 (verifier) and 011 (landing), `docs/legal/risks.md` §2.

## Do (presentation and copy only)
1. `/` and `/v`: real `<title>`, meta description and Open Graph / Twitter tags (title, description, a 1200×630
   OG image in `public/` built from the brand, matching DESIGN.md). `/v` must not leak the token in any tag.
2. Verifier / certificate: when the certificate shows disputed or declared-only counts, add one plain line explaining
   them ("1 payment is disputed and is not counted" / "1 pago está en disputa y no se cuenta"), en and es-CO.
3. Verifier "code on the paper" field: a hint saying what to type and where to find it on the printout.
4. Landing example card: use the same sample names as the demo certificate in `docs/ops/demo.md`
   (synthetic names only), so the landing and the sample certificate tell one story.
5. Run the antislop checklist on every string you add.

## Files you may touch
`src/app/layout.tsx`, `src/app/page.tsx`, `src/app/v/**` (presentation only), `src/lib/verifier/**` (rendered
labels and layout only; never the snapshot, digest or JSON keys), `src/components/landing.tsx`, `src/app/*.css`,
`src/i18n/*.json` (en and es-CO together; then run `node scripts/letter-evals --record-mock`), `public/` (the OG
image), `tests/e2e/*`, `tests/unit/*`.

## Verify and deliver
`npm run check` and `npx playwright test` green (use `env -u LD_LIBRARY_PATH` if node fails with libffi).
Commit on your branch (conventional message ending with `Co-Authored-By: Kiro <noreply@kiro.dev>`).
Do not push, merge or deploy. Final message: what changed per item, screenshots paths, check output.
