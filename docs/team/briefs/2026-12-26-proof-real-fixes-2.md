# Brief: proof-real, security fixes round 2 (Codex)

Same worktree, permissions, limits and delivery format as `2026-12-26-proof-real-fixes.md` in this folder.
Your round 1 changes are uncommitted in the worktree: keep them. A second review still says FAIL.
Failing test first, then the smallest fix. Prefer less code to more.

0. **Your round 1 session check does not work in a browser.** I ran the full Playwright suite: 412 passed,
   2 failed, both `015 AC-21 ignores a signed answer if the session changed during export` (desktop and
   mobile). No alert appears and the signed paper is shown after the session changed on the server.
   Probable cause, not confirmed: `auth.getSession()` answers from a copy in memory. Read the client in
   `node_modules/@aws-amplifygen3/backend-client-js` and its dependencies, find how to ask the server
   for a fresh answer, and use that here and in items 2 and 3. Do not change the test to pass.
1. **Mismatch hidden by a clock warning** (`src/app/check/checker.tsx`). A genuine QR that returns `clock`
   next to a different genuine file still shows the file's success seal, and the reverse. Compare
   whenever both signatures verified, including `clock` and `expired`. If either copy is invalid or
   unsupported, the other one must not read as a confirmation of the pair: say that they could not be
   compared. Keep the clock and expiry warnings visible.
2. **Sign-out in another tab** (`src/components/proof-export.tsx`). Tab A keeps a signed paper that can
   still be printed after tab B signs out. Check the session again when the tab becomes visible or
   focused, and before print and save. Clear the paper if that session is gone or different. No
   connection is not a sign-out: do not destroy a paper the worker is about to print offline.
3. **Same account signs back in.** A late answer is accepted because only the user ID is compared.
   Compare the session, without storing or logging any token. A normal token refresh must not
   throw away the paper.
4. **Regression from round 1.** Starting export B while A is pending discards A's answer after spending
   its daily quota. Keep state per certificate inside the session provider.
5. **Offline cache.** If the worker dies after replacing the page and before pruning, old scripts stay.
   The saved page does not use them, so severity is low. Prune leftovers at the next start of the
   worker if that takes a few lines without risking the copy in use. Otherwise document it, and
   document the behavior of browsers without Web Locks.

Verify with `npm run check` and list the browser tests I must run. Update the attack table honestly.
