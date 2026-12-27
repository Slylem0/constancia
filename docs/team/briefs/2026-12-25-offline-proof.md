# Brief: offline-proof — backend-engineer + frontend-engineer (Codex)

Preamble: read and adopt `docs/team/roles/backend-engineer.md`, then `docs/team/roles/frontend-engineer.md`.

## Goal

Anyone can check a Constancia certificate with no connection to our backend, and can try to forge one on a "tamper bench" and watch the check fail.

## Why

The Basic backend can pause, and today a certificate cannot be checked while it is paused. A digital signature lets the paper prove by itself that Constancia issued exactly this content. The tamper bench lets a judge attack it in ten seconds.

## Context

- Specs 005 (certificate), 006 (verifier), 004 (integrity); ADR-002 decision D3 deferred Ed25519 signing: read its reasons and answer them in the spec.
- Existing code: `src/lib/verifier/integrity.ts` (RFC 8785 canonicalization and SHA-256), `src/lib/verifier/load.ts`, `src/app/v/verifier.tsx`.

## What to build

1. **Signature.** Ed25519 over the canonical certificate content plus its expiry, made on the server. Public keys ship with the app, with a key id so keys can rotate. The private key comes only from an environment variable; tests and local runs generate a temporary one. Do not create or store a production key: document the steps for Pablo.
2. **Signed file or QR.** Measure whether a compact signed payload fits in a QR that prints and scans reliably. If the full content does not fit, choose between a compact summary in the QR and a downloadable signed file, and justify it with measured sizes.
3. **`/check`.** A static page that verifies the signature in the browser with Web Crypto, and works offline after the first visit (small service worker limited to `/check` and its assets; it must not cache any other route or any personal data). Feature-detect Ed25519 and give a clear message where it is missing.
4. **Honest states.** Offline can prove "Constancia issued this and nobody changed it". It cannot know whether the certificate was revoked later. The screen must say so and offer the online check.
5. **Tamper bench** on `/check`: load the made-up sample, let the visitor change the amount, a date or the number of payments, re-check, and show which part no longer matches. Label it as an experiment with made-up data. It must be impossible to produce a valid signature from it.

## Files you may edit

- `docs/specs/015-offline-proof.md` (new), `docs/decisions/ADR-006-certificate-signature.md` (new, Proposed), `src/app/check/**`, `src/components/check/**`, `src/lib/proof/**`, `src/app/api/proof/**`, a service worker file under `public/`, i18n files (prefix `check.`), new tests `tests/unit/proof*.test.ts`, `tests/e2e/check.spec.ts`; a new migration only if unavoidable

## Files to leave alone

- Everything else, including `/v`, the landing, `/demo` and existing certificates. The live sample certificate must keep working unchanged. Describe the integration into `/v` and the certificate screen as a follow-up.

## Status of this work

Pablo asked for bigger features. This one is NOT an approved spec yet: deliver a **draft spec plus a working local prototype on this branch** so he can decide by trying it. It will be reviewed before anything is merged. Feature freeze is January 3, 2027.

## Working method

1. Read `AGENTS.md`, `DESIGN.md`, `docs/product/prd.md` §7, `docs/specs/_template.md` and the specs named above.
2. Write the spec first (status: Draft, English, numbered Given/When/Then criteria, privacy, abuse, cost and failure cases). Then prototype with TDD, one failing test per criterion.
3. UI follows `DESIGN.md`: existing components, tokens and paper/phone language; color always with icon and word; no fintech look. It must work at 360 px, by keyboard, and with reduced motion. All strings go in both `src/i18n/en.json` and `src/i18n/es-CO.json`, under the key prefix given below. Do not change existing strings. Then run `node scripts/letter-evals --record-mock`.
4. Never write "verified income", "official", "employer" or "salary". Never promise more than the feature does.
5. No new paid service, no secrets in the repository, no calls to production, no changes to applied migrations (add new ones). No new runtime dependency unless the platform cannot do it; justify it in the spec.
6. Two other agents run on this computer: run only the test files you need while working. Use your own port for any server and stop only processes you started.
7. Work alone until finished, without asking. If something is unclear, choose the most reasonable option and note it at the end. Do not merge, push, publish or deploy, and do not work around a permission block. If you cannot commit, leave the changes in the worktree.

## Verification

`npm run check`, your new test files, and the existing Playwright files for the screens you touched. Paste the real output. Say plainly what you could not run.

## Delivery

The "Delivery" block in AGENTS.md, plus: the exact command and URL to try it locally, screenshots at 390 px and 1280 px saved in the folder named by `mktemp -d` (give the path), and the three weakest points of the feature.
