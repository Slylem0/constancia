# Handoff: read this before touching the code

Snapshot: December 27, 2026, evening. The orchestrator updates this file whenever a branch changes
state. Commits move, so confirm with `workmux status` and `git log <branch>`. If your brief says
something more specific, follow the brief.

If you work in a worktree, your copy may be old. The current one is
`/home/pablo/Projects/amplify-hackthon/docs/team/handoff.md`.

## Rules in force now

1. **The expansion (specs 014 to 025) is approved by Pablo and joined in one release.** New features
   start from `main`, not from the old feature branches.
2. **A push to `main` is a production deploy** and applies pending migrations. Ask Pablo before each
   later release.
   **Push only `main`.** The old feature branches, `trial-all` and `main-before-release` are local working
   history and must never be pushed. The release is one commit on top of the published `main`.
3. Never invent customers, testimonials, figures, partners or company history.
4. Creating the production signing key needs Pablo's explicit approval. Until then no real certificate
   is signed. So does changing production data, such as the public sample at `/v`, which still shows its
   first names and pesos.
5. Never weaken a test to make it pass. Changing what the anonymous database role can call needs
   Pablo's approval.

## State

| Spec | What it added |
|---|---|
| 014 | Practice room for two phones, without an account |
| 015, 020 | Signed certificates that can be checked offline, open format and one-file verifier. Real signing is off |
| 016, 023 | Payments by voice, in `/say` and in the signed-in form |
| 017 | Signed-in app with months and a careful review for payers |
| 018 | Requests for a certificate with fixed dates |
| 019 | Unsent payments kept on the phone without signal |
| 021 | Payments read aloud with voices on the device |
| 022 | `/help`, `/status` and `/changes` |
| 024 | Dark mode: follows the system, or the person's choice. Print stays light and QR codes stay on white |
| 025 | Realistic sample names without honorifics: US names and dollars in English, Colombian names and pesos in Spanish. Real payments are never converted |

The release also lets our own pages ask for the microphone (`next.config.ts`). The earlier header blocked
dictation everywhere. `/v` still blocks it.

Still untested: real phones (dictation, reading aloud, two phones in a room).

## Decisions a new agent would not guess

- **Request period (018):** exact start and end dates, never "the last 6 months". The link must mean
  the same on any day. The worker can narrow the dates, never widen them. The deadline to answer is a
  separate fixed date.
- **Practice room (014):** Pablo approved using it without an account. Anonymous visitors may call
  exactly three database functions: `heartbeat`, `live_room` and `verify_certificate`. A test in
  `tests/db/security.test.ts` holds that list. To switch the room off:
  `revoke execute on function public.live_room(text,text,integer) from anon`.
- **Practice room limits:** one attacker could fill the ten rooms or use up the shared request limit.
- **Signed certificates (015):** the real issuer key list is empty on purpose, so nothing real is
  signed yet.
- **Spoken payments (016):** when unsure, the parser leaves a field empty. On the 40 reserved phrases
  the amount was right in 39, omitted in 1 and wrong in none. Keep wrong amounts at zero.
- **Signed-in app (017):** nothing is ticked in advance when a payer reviews payments, and a
  confirmation sends the exact version shown on screen.

## Who may edit what

- One agent per worktree, started from `main`. Two tasks that need the same file run one after the other.
- Several tasks usually touch `src/i18n/en.json`, `src/i18n/es-CO.json` and the recorded letter results. Keep both
  sides of the catalogs. Do not merge the recorded results by hand: run
  `node scripts/letter-evals --record-mock` after each merge.

## Checks and local tools

- Run `unset LD_LIBRARY_PATH` before Node or Playwright on this machine.
- `npm run check`, then `npx playwright test`.
- Database tests: `npx vitest run --project db`, against a local stack:
  `aws amplifygen3 local run --port 43991 --db-port 43992 --gui-port 43993 --mail-port 43994`. Run one database suite at a time: they share a database and
  time out under load. The local stack uses no production data.
- Codex cannot commit from a worktree. It leaves the changes and the orchestrator commits after review.
- If an agent stops for a permission, only Pablo approves it.

Memory is short on this computer. On December 26 the system closed eleven demo servers at once. Serve one
at a time, run one build at a time, and use at most four Playwright workers in total. Other projects of
Pablo's run tests here too: leave their processes alone.

## Known gaps

- `app-next`: with many payments waiting, "Issue a certificate" sits far down on a phone. In Spanish
  at 360 px, "Calendario" can wrap to a second line.
- `live-duo`: one heartbeat test failed once while two database suites ran together, then passed three
  times alone. Load is the likely cause, not a confirmed one.

## When you finish

Use the delivery block in `AGENTS.md`. Say what you did not test. The orchestrator then updates the
table above.
