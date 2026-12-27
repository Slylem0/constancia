# ADR-006 — Signed paper summary and full certificate download

Status: Proposed · 2026-12-25 · Spec 015

## Decision
Sign UTF-8 RFC 8785 JSON containing version "constancia-1", kid, expiresAt (UTC
instant from the issuance record) and content (the full frozen object). Add the
unpadded base64url Ed25519 signature as a sibling, canonicalize again and save
as JSON. Only app-pinned public keys are trusted. The separate sample key is
ephemeral per static render. Its private half is discarded. Rebuilding invalidates
earlier sample files. The bench compares with the original because a signature alone
cannot locate a changed field.

## Real export, off by default

`POST /api/proof` signs a certificate for its signed-in owner. It accepts only a
certificate ID and explicit consent. The snapshot, digest and expiry come from
`export_certificate`, called with the caller's own token, never `service_role`. The
server recomputes the digest before signing. `GET /api/proof` says only whether
the feature is on, and the export panel does not exist while it is off.

**Two acts enable it.** Public keys live in `src/lib/proof/issuer-keys.ts`, reviewed
like any code. The secret `CERT_SIGNING_KEY` lives on the server. The server
derives the public half of its secret and looks for it among the pins. No match
means no signing, so it cannot print papers that nobody can verify, and there is
no key ID setting to get wrong. Rejected: configuring the public key by
environment variable, which adds a trust source nobody reviews.

**Pins end.** Each pin has a last expiry it may vouch for. An offline copy that
never updates again still stops trusting that key. The server refuses to sign
past it.

**One migration. Needs the product owner's approval.** `export_certificate` adds one
function, executable by `authenticated` only, and changes no table, policy or existing
function. The task preferred none, so this is what was checked against the live grants:

| Need | Without a migration | Why it is not enough |
| --- | --- | --- |
| Read the owner's snapshot | Row level security and the column grants already allow it | Enough. This alone would need no function |
| Refuse a broken history | `private.verify_chain` has no grant for any API role. `verify_certificate` returns it, but only to `anon` holding the online token | The server stores only the token's hash. The worker's browser has the token only just after issuing |
| Redo that check in the route | Owners can read their payment versions | `private.certificate_link`, which says which links a certificate covers, is unreadable, and the hash would exist in two places |
| Limit per account | `private.consume_quota` has no grant. The letter and screenshot wrappers are for `service_role` | They would need `service_role`, which the task rules out, and would spend another feature's limit. A counter in server memory resets and is not shared between instances |

If the owner declines, the alternative is to drop the function, read the row through RLS,
and accept signing without a history check or a per-account limit. We do not recommend
it, because a signature cannot be taken back. The migration has only been applied to a
local database. To reverse it, drop the function.

**Name in the QR.** Pablo decided on December 26, 2026 that the QR carries the worker's name,
so a genuine code cannot pass under another name offline. Two costs are accepted: the name
can stay in the history of any phone that scans the paper, and the code is denser. Names are
never shortened. Paper width is the larger of 35 mm and 0.4 mm per module. The signature
does not prove identity: Constancia records the name and does not check an ID.

## Camera transport

The primary paper path is an absolute URL with an unpadded base64url fragment
at /check. It carries no bearer credential. The browser checks the Ed25519
signature over the exact preceding binary bytes. The signed digest is SHA-256
over the RFC 8785 certificate content used by spec 006. Two signatures bind the
same snapshot and expiry in different formats. The full JSON file remains available.

| Offset | Network byte order |
| --- | --- |
| 0 | Version 1, one byte |
| 1 | Pinned numeric key ID, one byte. Zero reserves the sample key |
| 2 | 32 raw digest bytes |
| 34, 38 | Inclusive start and end as signed 32-bit UTC days since Unix epoch |
| 42 | Unsigned 32-bit confirmed payment count |
| 46 | Unsigned 64-bit UTC expiry in Unix milliseconds |
| 54 | One byte currency count, 1–6 |
| 55 | Issue day as signed 32-bit UTC days since Unix epoch |
| 59 | Sorted entries, three uppercase ASCII currency bytes and unsigned 64-bit minor units each |
| 59 + 11n | UTF-8 name length as unsigned 16 bits, 1–320 |
| 61 + 11n | Complete worker name in UTF-8 |
| 61 + 11n + name | 64 raw signature bytes |

Measured before adding the name, with the existing uqr encoder at Q, including four quiet modules on
each side, for the 37-byte prefix https://constancia.amplify.app/check#.

| Currencies | Binary bytes | URL bytes | Previous symbol | Current symbol + margins | mm/module at 35 mm |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 134 | 216 | 69 | 69 + 8 | 0.455 |
| 2 | 145 | 231 | 69 | 69 + 8 | 0.455 |
| 3 | 156 | 245 | 69 | 73 + 8 | 0.432 |
| 4 | 167 | 260 | 73 | 77 + 8 | 0.412 |
| 5 | 178 | 275 | 77 | 77 + 8 | 0.412 |
| 6 | 189 | 289 | 77 | 77 + 8 | 0.412 |

No real key has existed, so v1 changes in place. Old sample fragments fail closed.
The maximum fragment is 682 characters. Both checks use the signed issue day
with the same one-day clock allowance, independent of the period end.
When checking a file alongside a scan, compare all 32 digest bytes and the
expiry millisecond after verifying both signatures. The printed code alone
is too short for this comparison.

Before the name was added, ZBar recovered each complete URL from a 413-pixel raster (35 mm at 300 dpi)
for one through six currencies using disposable signatures.
With the name, ZBar also recovered single-currency codes for names of 3, 34 and 80 characters,
including 80 four-byte emoji, drawn at 300 dpi and the printed width above. These are clean
rasters: a real printer and camera are still untested.

Before the name, seven currencies reached 89 modules or 0.393 mm. Fall back to the full file
for unsupported ranges. Measure again on the final origin before release.
ZBar decoded the local QR in both screen sizes and 300 dpi PDF rasters for
original, edited and visitor-signed copies. Physical camera testing remains open.
Use the same reachable secure origin and build on both devices. Localhost URLs
resolve on the scanning device itself. A first connected visit must finish caching.

Only display figures after checking the pinned key. Compare the first 16 hex
digits on paper with the signed digest. Monthly rows cannot be read
or compared from the QR alone. Treat the fragment as sensitive because browsers
and scanners can retain it. Keep online status separate. A visitor signature is
checked locally against its throwaway public key before checking it against the
pinned key. Neither visitor key is part of the QR. Scanners reject the copy
without needing to know which key produced it.

## Full content transport experiment
Used the spec 013 reference vector, eight-character key ID, 20-byte UTC timestamp,
64 random signature bytes and a 37-byte URL prefix ending in /check#. Measured
compact JSON and a favorable QR alternative (raw DEFLATE, base64url, qrencode
-8 -l Q -s 1 including four modules of margin per edge).

| Input | File bytes | Compressed URL bytes | Modules across |
| --- | ---: | ---: | ---: |
| Two references | 821 | 593 | 117 |
| Size stress with 20 reference entries | 2387 | 685 | 125 |

The second input repeats the first entry with distinct four-digit endings for sizing.
Compressed lengths vary with signature. Even at 35 mm these give 0.30 and 0.28 mm
per module, below our proposed 0.4 mm print target. The larger uncompressed URL
exceeded encoder capacity at Q. No physical scans performed. Use explicit scope text and
a manual comparison for the summary. Offer the file for full detail at the
cost of a separate transfer and a permanent copy.

## Operations for Pablo after approval

Creation, rotation and compromise steps, with the AWS pages they rely on, are in
`docs/security/signed-certificate.md`. Nothing there has been run. No key exists.

## Consequences
Zero incremental service spend for this prototype. Static assets use existing hosting.
Each export costs one database call and two signatures, limited to 10 per account and day. This isolates D3
from the core release and gives judges a short, repeatable experiment. Trust still
depends on the downloaded app, key custody and device time.
