# Brief: real-names — Frontend engineer (Codex)

Read `AGENTS.md`, `docs/team/roles/frontend-engineer.md` and
`/home/pablo/Projects/amplify-hackthon/docs/team/handoff.md` first.

## Goal
Every made-up person has a realistic, professional name. No "Doña", "Don", "Sra." or "Mrs." anywhere a
reader sees. English uses names common in the United States (the judges are there); Spanish uses names
common in Colombia. You start from `trial-all`.

## The names
| Role (internal id, unchanged) | English | es-CO |
|---|---|---|
| Worker (`marisol`) | Emily Carter | Mariana Torres |
| Client who corrects (`luz`) | Margaret Collins | Laura Restrepo |
| Second client (`alba`) | Susan Mitchell | Carolina Mejía |
| `patricia` | Karen Hughes | Patricia Núñez |
| `hernandez` | Robert Hayes | Andrés Hernández |
| `rosa` | Nancy Brooks | Rosa Jiménez |
| `carolina` | Laura Bennett | Claudia Vargas |
| `andres` | David Parker | Felipe Castro |
| `ana` | Anna Reed | Ana Gómez |

- Full name where a person is introduced, in lists, receipts, certificates and signatures. In running
  text, or where the full name does not fit, use the first name for BOTH parties ("Emily", "Margaret"):
  the two sides get equal treatment. Choose others in the same style for any name not listed.
- Fix grammar around each change (articles, possessives, gender).
- The disclosure that the people are made up stays wherever it is today.
- Keep internal ids, object keys, routes, file names and emails ending `example.test` as they are.

## What to change
1. `src/i18n/{en,es-CO}.json`, every hardcoded visible name in `src/` (including `src/lib/demo/letter.ts`,
   `src/lib/proof/server.ts` sample data, `src/components/story/`). Where code has one name for both
   languages, move it to the catalogs or select by locale.
2. The witness hint ("like 'Mrs. Patricia'… No surnames"): it asks real users NOT to enter surnames, for
   privacy. Keep that rule. Use a first-name example ("Karen"; "Patricia" in Spanish).
3. Say-it: the examples and practice clients. The parser must still understand what real people say, "Doña
   Luz" and "Mrs. Patricia" included: do NOT remove those cases from parser tests or evals. Add cases for the new names,
   with first name only and full name.
4. `tests/e2e/app-next/ledger.ts` and its `try.mjs`: names by locale.
5. `design/og/` and `public/og.png` if a name appears there (re-render with its script), plus alt text.
6. `README.md`, `content/` (article, Builder Center text, video script, shot list, recording scripts),
   `DESIGN.md`, `docs/product/prd.md`, `docs/product/flows.md`, and the specs whose criteria quote names.
7. Tests that assert the old names: change only the expected name, never the strength of the check.

## Leave alone
`migrations/` (already applied in production), `docs/team/`, `docs/product/research/`,
`docs/product/ideation/`, `design/prototypes/`: these are history. Amounts, dates, the currency and all
behavior. All colors and CSS, `src/app/layout.tsx`, the language switch: another agent (`dark-mode`) is
editing them now, including color lines in the story, hero and demo components.
If database-served sample data shows an old name to a visitor, do not add a migration: report where.

## Verification
- After changing catalogs: `node scripts/letter-evals --record-mock`.
- Add a unit test that fails if a catalog's own sample copy contains Doña, Don + name, Sra., Mrs., or the
  old names Marisol or Luz.
- `npm run check`, then browser tests: `landing`, `story-scroll`, `judge-demo`, `walkthrough`, `live`, `say`,
  `say-in-app`, `ask`, `certificate-ui`, `verifier`, `core`, `desktop-ux`, `app-next`. The computer is short on memory:
  at most 2 Playwright workers, one build at a time.
- Longer names must not wrap badly or overflow: look at screenshots at 360 px and 1440 px in both
  languages of the landing (every story scene), demo, live, payments and certificate. Keep them in `/tmp/real-names/`.
- Paste a final `git grep` for the old names, with a reason for each file that still has one.

## Rules
Work alone until done, without asking. If something is unclear, choose the most reasonable option and note
it at the end. Do not merge, push, publish or deploy, and do not work around a permission block. Never
weaken a test. Finish with the "Delivery" block from `AGENTS.md`. You cannot commit: leave the changes in place.
