# Brief: open-proof (Codex)

You are a senior engineer on Constancia. Read `AGENTS.md` and `docs/architecture.md`.

## Goal
Anyone (a landlord, an NGO, a developer) can check a Constancia certificate without our site, our
server or our code, from a published format and a small verifier they can read in one sitting.

## Context
- Read first: `/home/pablo/Projects/amplify-hackthon/docs/team/handoff.md`. Your branch starts from `proof-real`.
- `docs/specs/015-offline-proof.md`, `docs/security/signed-certificate.md`, `src/lib/proof/`.
  The code there passed two security reviews. It is the reference: do not change its behavior.

## Start with the spec
Write `docs/specs/020-open-proof.md` from the template, short, with testable criteria. Then tests, then code:
1. **Format**: `docs/format/certificate-v1.md` describes both forms (signed file and QR summary) byte by byte:
   canonical JSON, header offsets, name rules, limits, key IDs, expiry, clock rule, and every reason to reject.
   Someone must be able to write a verifier in another language from this document alone.
2. **Verifier**: one dependency-free file, `tools/verify/verify.mjs`, for Node 22 or later. It takes a file
   or a QR address, works offline, and answers in plain words with documented exit codes. It must be an
   independent implementation: do not import from `src/`. It never sends or stores anything.
3. **Test vectors**: `tools/verify/vectors/` with valid and invalid cases signed only with the existing public
   sample key or keys generated for tests. Fictional people only. One test runs every vector through both the
   app's checker and the verifier and requires the same answer. Include the edge cases of AC-12 to AC-17 and AC-24.
4. **Page**: `/format`, static, both languages, explains in plain words what a check proves and what it cannot
   (revocation, who the person is, whether money moved), with a link to it from `/check`.
5. Say everywhere that no production key exists yet, so today only samples verify. Claim no adopters or standards body.

If the document and the code disagree, or you find a flaw in the reference, stop on that point and report it.

## Files
May touch: the spec, `docs/format/`, `tools/verify/`, `src/app/format/`, one link in `src/app/check/`, i18n
files (append one block), `tests/`. Do not touch: `src/lib/proof/`, `public/check-sw.js`, migrations, anything else.
Never create or print a production key, and publish nothing (no npm).

## Verify and deliver
`npm run check` and the Playwright suite pass. Never weaken a test. You cannot commit: leave the changes in the
worktree. Finish with the delivery format in `AGENTS.md`, including what you did not verify.

Work alone until you finish, without asking. If something is unclear, choose the most reasonable option and
note it at the end. Do not merge, push, publish or deploy, and do not work around a permission block.
