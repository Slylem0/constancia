# Signed certificate: threat model and key procedure

Covers spec 015 and ADR-006 as of 2026-12-26. Signing is **off**: no key exists and
`src/lib/proof/issuer-keys.ts` is empty. Nothing in the key procedure has been run.

## What a match means

"Constancia signed this content, and it has not changed." It does not mean that the
certificate is still active, that the person holding it is the person named, or that the
two parties told the truth.

## Assets

| Asset | Why it matters |
| --- | --- |
| Signing key | Whoever has it can produce certificates that every checker accepts |
| Pinned public keys and `/check` code | They decide what is accepted |
| Worker and client names, totals | Personal financial data, permanent once exported |
| Certificate status | Exists only online |
| Worker session | Can request signatures for that worker's certificates |

## Attackers

| Attacker | Can do | Defence | What remains |
| --- | --- | --- | --- |
| Forger with no key | Edit figures, re-encode, replay, re-sign with another key | Ed25519 over exact canonical bytes, pinned keys, strict formats | Pose as the person named (R1), or send people to a lookalike site (R2) |
| Curious recipient | Keep, copy and share the paper or file | Consent before export; the file omits the online link | Copies are permanent (R3) |
| Malicious worker | Export, then revoke; ask to sign other data | Server reads its own snapshot; expiry; limits text on every match | Show a revoked paper offline until it expires (R4) |
| Stolen session | Export the victim's active certificates | 10 a day per account; the client cannot choose content | Exports cannot be undone, and there is no list of them (R5) |
| Compromised build or dependency | Read the key, change pins or the checker | Reviewed pins, no new runtime dependency | Full compromise. Follow the compromise steps (R6) |
| Colluding pair | Confirm payments that never happened | None in the signature. The certificate says so | Constancia signs the false statement (R7) |

## Attacks tried

Severity is the effect if signing had been enabled with the prototype. "Held" means the
prototype already refused it; the tests stay as regression tests.

| # | Attack | Result | Severity | Test |
| --- | --- | --- | --- | --- |
| 1 | Paper forged under one name, handed over with another person's genuine file: the page showed only a seal | Hole. The page now shows the signed content, name included | High | `proof-export.spec.ts` AC-17 |
| 2 | A retired or stolen key stays trusted forever in offline copies | Hole. Every issuer pin now has an end | High | `proof-attacks.test.ts` AC-14 |
| 3 | Scripts of an old build, with withdrawn pins, stay in the service worker cache | Prune after replacement. With Web Locks, retry at worker startup against the saved HTML. Interrupted cleanup can leave unused assets until a successful pass | Medium | `proof-attacks.test.ts` AC-16 |
| 4 | Device clock set back revives an expired certificate | Hole, partly closed. A clock more than a day before issuance gets a warning in place of a match | Medium | `proof-attacks.test.ts` AC-14 |
| 5 | Partial, non-UTC or overflowing expiry text read differently per device | Hole. Only a complete UTC instant is accepted | Medium | `proof-attacks.test.ts` AC-14 |
| 6 | Any `Bearer` text plus an endless body makes the export route buffer it all. Found in review by the orchestrator, in code this task wrote | Hole. Bytes are counted and the stream is cancelled past 1 KiB | Medium | `proof-route.test.ts` AC-18 |
| 7 | Host error page (5xx) shown in place of the saved checker | Hole. The saved copy opens | Low | `proof-attacks.test.ts` AC-16 |
| 8 | Server signs a certificate that already expired | Hole. Refused | Low | `proof-attacks.test.ts` AC-15 |
| 9 | Server signs a file too large for its own checker | Hole. Refused | Low | `proof-attacks.test.ts` AC-15 |
| 10 | Turning the device discards the signed paper and costs another daily export. Found in this task's own component | Defect. The last paper is kept in memory | Low | `proof-export.spec.ts` AC-21 |
| 11 | Non-canonical JSON, BOM, duplicate or extra keys, deep nesting, invalid UTF-8 | Held | | `proof-attacks.test.ts` AC-12 |
| 12 | base64url padding, alphabet and trailing-bit variants; signature S + L | Held | | `proof-attacks.test.ts` AC-12 |
| 13 | Unsorted, duplicate or lowercase currencies; date, amount, count and expiry overflow | Held | | `proof-attacks.test.ts` AC-12 |
| 14 | Sample key as issuer and the reverse, relabelled key ID, `__proto__` as ID, other key types | Held | | `proof-attacks.test.ts` AC-13 |
| 15 | Signature of the file replayed on the QR and the reverse | Held. The signed bytes start differently: `{` against version byte 1 | | `proof-attacks.test.ts` AC-13 |
| 16 | HTML in names, on screen and in the printed document | Held. React and `importNode` never parse names as markup | | `proof-export.spec.ts` AC-17, AC-21 |
| 17 | Fragment or query stored in the cache, or another page stored as `/check` | Held | | `proof-attacks.test.ts` AC-16 |
| 18 | Another person's certificate ID | Held. Same status, body and headers as a missing one | | `tests/db/proof-route.test.ts` |
| 19 | Pair a genuine scan with a different genuine file, including sample substitution | Compare full content digest and expiry after verification. Clock and expiry warnings remain visible. Mismatched or unverifiable pairs lose both success seals. A new scan clears the file | High | `proof-summary.test.ts`, `proof-export.spec.ts` AC-17 |
| 20 | Roll back the clock after the period ended, or use a period ending after issuance | Both formats now check the signed issue day | Medium | `proof-attacks.test.ts` AC-14 |
| 21 | Two tabs refresh during a deployment and delete each other's scripts | Stage missing assets before replacing the page. Web Locks serialize worker generations. Without them, only same-worker updates serialize. Overlapping generations can still race and startup pruning is skipped | Medium | `proof-attacks.test.ts` AC-16 |
| 22 | Restore a previous session's signed paper or receive its delayed answer | Check the server session ID, through the auth client's own transport (cookie on one host, header across hosts as in production), before and after signing, including same-account login. Keep separate pending and completed copies per certificate | Medium | `proof-export.spec.ts` AC-21 |
| 23 | Global cache headers allow storage of signed API responses | API responses explicitly require no-store | Low | `proof-export.spec.ts` AC-19 |
| 24 | Another tab signs out before print or save | Recheck on focus, visibility return, print and save. A confirmed change clears all copies. Offline or unreachable auth leaves existing copies usable, so remote logout can go undetected until a later check | Medium | `proof-export.spec.ts` AC-21 (mocked auth) |

## Where the fragment can go

- **Not sent**: browsers leave fragments out of HTTP requests and the `Referer` header, so
  hosting logs do not have it. The app has no analytics or logging that reads it.
- **Not stored by the app**: the cache holds only `/check` and its static files. The export
  screen shows the address on paper without the fragment and has no link that contains it.
- **Can remain**: browser history and sync, the camera or scanner app, screenshots, and any
  chat where someone pastes the scanned address. It holds the worker's name, the period, issue day, digest, count, totals and
  expiry, not client names or the online link. The worker reads this before agreeing.

## What an attacker can still do

- **R1. Pretend to be the person named.** The QR signs the worker's name, so changing it breaks
  the signature. Constancia does not check IDs, so the page asks the recipient to compare the
  name with the paper and the person's ID.
- **R2. Print a QR to a lookalike site** that always says yes. Nothing we sign prevents
  this. The recipient must look at the address, or open `/check` themselves.
- **R3. Keep a copy forever**, after revocation and after account deletion.
- **R4. Use a revoked certificate offline until it expires**, at most 90 days. Moving the
  clock back to any date after issuance also hides an expiry.
- **R5. Export with a stolen session**, 10 times a day. Export history is not stored.
- **R6. Take over the site.** Script injection on our own origin could replace the cached
  checker: the CSP allows `'unsafe-inline'` scripts (ADR-005). No injection was found.
  Whoever controls the build can read the key (see scope below).
- **R7. Collude.** A signature proves who issued the certificate, not that it is true.
- **R8. Confuse the eye** with bidirectional or lookalike characters in names. The QR format
  refuses bidirectional controls, line breaks and names with nothing visible, and `/check` isolates
  the scanned name. Lookalike letters remain. The shared certificate view does not isolate names,
  on `/v` either.

## Known gaps

- A phone camera has not scanned the paper. The size was measured, not tested by hand.
- A phone that never reconnects learns nothing about withdrawn pins. Only the end of the
  pin stops it.

## Key procedure

### What AWS documents (read 2026-12-25)

From [Environment variables](https://docs.aws.amazon.com/amplify/latest/userguide/environment-variables.html):

- Server code, API routes included, reads variables and secrets through `process.env`. The
  browser does not get them.
- A change takes effect on the next deployment.
- By default the build **and** the running server both receive a secret. We found no scope
  that reaches only the running server, so a malicious build dependency could read the key.
  The `BACKEND` scope reaches neither: do not use it here.

From [Secrets](https://docs.aws.amazon.com/amplify/latest/userguide/environment-secrets.html):

- Values are encrypted with AWS KMS and cannot be read back after they are stored.
- Set the same name again with `--secret` to rotate. Without `--secret` it becomes plain text.

**Not confirmed**: that a multi-line PEM sent through standard input arrives unchanged. The
CLI help says only that one trailing newline is dropped, which our code tolerates. Step 5
below checks it. If it fails, signing stays off; nothing unsafe happens.

### Create

Needs the product owner's approval. Allow about a month between step 2 and any urgent need.

1. Pick the next unused ID from 1 to 255. Never reuse one. Pick `until`: the last day you
   plan to sign with this key plus 90 days, the longest certificate validity.
2. On a trusted computer, with screen sharing off, run this in Bash. It prints only the
   43-character public half. The private half goes straight to the secret and touches no file.

   ```bash
   set -o pipefail
   openssl genpkey -algorithm ed25519 \
     | tee >(openssl pkey -pubout -outform DER | tail -c 32 | basenc --base64url | tr -d '=' >&2) \
     | aws amplifygen3 var set CERT_SIGNING_KEY --secret --env production
   ```

   Never set it in `preview`: pull request code runs there.
3. Add the public half to `src/lib/proof/issuer-keys.ts`:
   `1: { key: '<public half>', until: '2027-06-30T00:00:00Z' },`. A unit test asserts that the
   list is empty. Change it on purpose, in the same reviewed pull request.
4. Merge and deploy to production. Until both halves are live, export stays off.
5. Open `https://<site>/api/proof`. `{"enabled":true}` means that the server can read the key
   and that its public half is pinned.
6. Export one certificate of your own, scan it with a phone in airplane mode, then revoke it.

There is no backup of the key, on purpose. Losing it only means creating the next one: papers
already signed keep working.

### Rotate

Before the current pin is within 90 days of its `until`, because the server refuses to sign
a certificate that expires after the pin.

1. Follow the steps above with the next ID. **Keep the old line** in the file.
2. Between setting the secret and deploying the new pin, export may be off for a few minutes.
3. Delete the old line once its `until` has passed. Do not extend an old `until`.

### If the key may be compromised

Speed matters more than order after step 1.

1. Stop signing: `aws amplifygen3 var unset CERT_SIGNING_KEY --env production`, then deploy.
   It takes effect only with that deployment.
2. Remove that ID's line from `issuer-keys.ts` and deploy. Connected checkers stop accepting
   the key on their next visit. **Every paper it signed stops matching, genuine ones too.**
3. Say so publicly: offline checks before the date are not reliable, use the online link.
   Online links do not depend on this key and keep working.
4. Copies that stay offline trust the key until its `until`. Nothing can shorten that.
5. Find the cause before creating another key. If the build was compromised, replace every
   other production secret as well.
6. Create a key with a new ID. Workers who need paper export again.
