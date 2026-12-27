# Brief: proof-real, security fixes (Codex)

Work in `~/.worktrees/amplify-hackthon/proof-real`, on top of `198713b`. Read `AGENTS.md`,
`docs/specs/015-offline-proof.md`, `docs/decisions/ADR-006-certificate-signature.md` and
`docs/security/signed-certificate.md`. State and rules: `/home/pablo/Projects/amplify-hackthon/docs/team/handoff.md`.

An independent review gave FAIL. For each item, write the failing test first, then the smallest fix.
If an item turns out to be wrong, prove it with a test and say so instead of changing code.

1. **High. A genuine QR from certificate A and a genuine file from certificate B both show success on
   the same page** (`src/app/check/checker.tsx`). When a valid QR is open, compare its signed digest
   with the digest recomputed from the file, and the two expiries. On a mismatch, show an unmistakable
   "these are two different certificates" result, not two seals. When they match, say so. Changing the
   fragment clears the previous file result. Cover both orders, and the sample QR with a real file.
2. **Medium. The QR has no issue day**, so `inspect()` uses the end of the period for the clock check
   (`src/lib/proof/summary.ts`). A clock set back is accepted, and a period ending in the future gives a
   false warning. Add the signed issue day to the binary format and use it. No real key has ever existed,
   so change version 1 in place and update every length limit, the spec and the ADR. Check the QR stays
   readable at the printed 35 mm size and report the module count before and after.
3. **Medium. Two tabs updating during a deploy can delete each other's saved scripts**
   (`public/check-sw.js`). Serialize preparation, build each version completely before switching to it,
   and only then delete the old one. A failed update keeps the last complete copy.
4. **Medium. The signed paper stays in memory after sign-out** (`src/components/proof-export.tsx`).
   Tie it to the signed-in user, clear it on sign-out and account change, and discard an answer that
   arrives after either. Turning the device must still keep the paper and spend no second export.
5. **Low. `next.config.ts` turns the export route's `no-store` into `no-cache`.** Keep `no-store` for
   `/api/` responses and test the header on the built server.

Do not add the worker's name to the QR: the product owner is deciding that. Do not touch the migration.

You may edit: the files named above, `src/lib/proof/`, `src/app/check/`, `src/i18n/*.json`, the related
tests, spec 015, ADR-006, `docs/security/signed-certificate.md` and the recorded letter results
(regenerate with `node scripts/letter-evals --record-mock`). `src/components/core-app.tsx` belongs to
`app-next`: avoid it. If sign-out cannot be observed any other way, make the smallest possible edit and
report it. Never weaken a test.

Verify with `unset LD_LIBRARY_PATH`, `npm run check` and
`npx playwright test proof-export check certificate`. If your sandbox blocks a command, say so.
You cannot commit: leave the changes in place. Work alone until done, without asking. Do not merge,
publish, deploy or work around a permission block. Update the attack table with these findings.
Finish with the delivery block from `AGENTS.md`, in English.
