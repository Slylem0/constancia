# Constancia certificate v1

**Only samples verify today. No production key exists yet.** This is a project format.
A match binds bytes to a key. It cannot tell you whether a certificate was revoked,
who is presenting it, or whether money moved. Compare the signed name with the paper
and an ID. Check current status separately with the original online link.

## Try the portable sample

Save verify.mjs and sample.json from /format together. Use Node 22 or later.
No installation, network access or saved results are required.

    node verify.mjs sample.json
    node verify.mjs "https://example.invalid/check#FRAGMENT"

Replace the entire example address with the one you scanned. In the repository, a working one is in
tools/verify/vectors/qr.txt.
Use a literal argument, never evaluate scanned text as shell code. The address contains
personal data. Shell history and process listings can retain it. The checker only
reads a regular file or extracts the literal text after the first # from an HTTP(S)
address with path /check. It never follows the address. The host is unsigned.

Exit 0 means the signature matches a pinned key and the copy is current. Exit 1 means invalid, expired or
clock warning. Exit 2 means usage, unreadable input or missing algorithm support.
Never display unverified fields. A missing algorithm is not evidence of a bad signature.

## Trust and encoding

Use pure Ed25519 (RFC 8032, no prehash or context), a 32-byte raw public key and
a 64-byte signature. Verify the exact message specified below using a standard
library. Reject failed verification, invalid signatures or invalid keys. Never
accept a key from a certificate. The only portable pin is file ID "sample", QR
ID 0, public key `kW3qOg2dyXZXrsJUTykiab4-YPFyVoTyrBvDgwqgWBs`. It has no end.
The /check exercise makes a separate temporary sample key at build time.
Its samples and these downloads are deliberately scoped to different pins.

Issuer IDs are reserved from 1 through 255, written as decimal strings without
leading zeros in files. Never reuse IDs. Reject unknown IDs. An issuer pin has a
public key and a UTC end instant (until). Reject expiry later than that end,
including on offline copies. The issuer list is empty. Never promote a sample to issuer.

Throughout, base64url uses A–Z, a–z, 0–9, hyphen and underscore in that order.
No padding, spaces, percent decoding or alternate alphabets. Decode then re-encode
and require identical text, including zero unused bits. UTF-8 decoding is strict.
Keep U+FEFF as data wherever present. Do not normalize Unicode.

## Signed file

Reject over 65536 bytes. Parse one UTF-8 JSON value. Require byte equality to its
canonical encoding, including the signature. This excludes a leading BOM, duplicate
keys, extra whitespace and trailing newline. Reject invalid JSON, lone surrogates,
nonfinite numbers and any parse or serialization failure.

Canonical JSON (RFC 8785) is UTF-8 without BOM. Keep arrays in order. Recursively
sort object keys lexicographically by unsigned UTF-16 code units, shorter equal
prefix first. Use commas and colons without spaces. Use lowercase true, false and
null. Use ECMAScript JSON.stringify binary64 number spelling (zero for negative
zero, shortest round-trip decimal, exponential below 1e-6 in magnitude for nonzero
values and from 1e21, lowercase e with signed exponent and no leading zeros).
Quote strings and keys with double quotes. Escape quote and backslash with a
backslash, use \b \t \n \f \r for the five corresponding controls and lowercase
\u00xx for remaining U+0000–001F. Leave all other characters literal, including /.
The v1 producer uses strings for numbers and flags in the certificate.

The envelope is an object with these members in canonical order.

| Member | Value |
| --- | --- |
| content | frozen certificate object below |
| expiresAt | exact UTC expiration instant |
| kid | pinned ID string |
| signature | base64url Ed25519 signature, 86 characters |
| version | literal string constancia-1 |

Reject a different version, a missing required field or a kid that is not a JSON string. A list such
as ["sample"] is not a key ID, even in languages that would convert it to one. Remove only the top-level
signature. Canonicalize the remaining object, including any additional fields,
and verify those bytes starting with 0x7B. Never discard unknown signed data.
Require content.demo equal to the string "true" exactly for the sample role.
Real exports omit demo. Do not infer a role from the name or the host.

The producer's content fields are as follows. The file signature check authenticates
the snapshot as a whole. It does not independently audit its business rules or
apply the QR packing constraints to each JSON field.

- worker_name is the full name. from_date and to_date bound the period. issued_on
  is the signed issue day. expires_on is a display day. Dates are YYYY-MM-DD.
- declared_count, disputed_count and witness_count are decimal strings.
- months is an array of objects with month (YYYY-MM), confirmed_count and
  totals_minor (currency code to decimal integer string). Sum confirmed_count
  and sum each currency separately across months with exact integers. Amounts
  are minor units (CLP units, COP and USD hundredths).
- witnesses is an array. Each entry has display_name, signed_up_on and new_account
  ("true" or "false"), or former_witness ("true") with optional new_account
  ("true"), or the legacy closed_on date.
- Optional references is an array of objects with amount_minor, currency, paid_on
  and reference (the disclosed ending). Preserve every array's original order.

Compute SHA-256 over canonical content alone. For sample.json the lowercase hex is
`af62a80a974f412a9ae6606a709c6839080e63c3806565b12b0227e3482a5296`.

## QR summary

The fragment after /check# is at most 682 base64url characters, decoding to at
most 511 bytes. Offsets are zero-based. All integers are big-endian. Reject
truncation, extra bytes, invalid lengths and values outside the ranges below.

| Offset | Bytes | Meaning |
| ---: | ---: | --- |
| 0 | 1 | version 1 |
| 1 | 1 | unsigned key ID |
| 2 | 32 | raw content SHA-256 in digest order |
| 34 | 4 | signed start day |
| 38 | 4 | signed end day, at least start day |
| 42 | 4 | unsigned confirmed count, 0 through 4294967295 |
| 46 | 8 | unsigned expiry in Unix milliseconds, 1 through 8640000000000000 |
| 54 | 1 | unsigned currency count N, 1 through 6 |
| 55 | 4 | signed issue day |
| 59 + 11i | 3 | currency i, exactly three ASCII uppercase letters |
| 62 + 11i | 8 | unsigned total in minor units, 0 through 18446744073709551615 |
| E = 59 + 11N | 2 | unsigned name byte length L, 1 through 320 |
| E + 2 | L | full worker name in UTF-8 |
| E + 2 + L | 64 | signature over all preceding decoded bytes starting at offset 0 |

For i from 0 to N−1 require strictly increasing currency codes in byte order.
Reject duplicates. Never round, wrap or truncate a sum. Days count UTC midnights
from 1970-01-01 in the proleptic Gregorian calendar. Require exact round-trip
through YYYY-MM-DD. Use the issue day even if the period ends later.

Reject years outside 0000–9999, such as day 2932897 (10000-01-01) in the QR overflow vector.

Sign the full name without trimming or shortening. The producer allows 80 characters.
The binary reader enforces the byte limit. Reject malformed UTF-8, Unicode categories
Cc, Zl and Zp, U+202A–202E and U+2066–2069. Require at least one code point outside
both Default_Ignorable_Code_Point and ECMAScript whitespace (Zs, U+0009–000D,
U+FEFF, U+2028 and U+2029). Joiners may occur in otherwise visible names.
Preserve a leading U+FEFF. Isolate names for display and never interpret them as HTML.

## Time and comparisons

File expiry and pin end must be complete UTC times YYYY-MM-DDTHH:mm:ssZ or
YYYY-MM-DDTHH:mm:ss.sssZ with literal uppercase T and Z, ASCII digits and
years 0000–9999. Reject invalid calendar dates, hour above 23, minute or second
above 59, offsets, other fractions and rollover. Omitted milliseconds mean zero.

Only after signature verification, compare the device's Unix milliseconds with
the signed dates. First return clock warning if now is strictly less than issue
midnight UTC minus 86400000. Otherwise return expired if now is at or after
expiry. Otherwise report sample or issuer according to the pin. An inaccurate
clock can hide expiry. Issuance refuses already expired copies.

For a pair, verify each independently. If either fails, suppress success and
report comparison unavailable. Otherwise compare all 32 digest bytes and exact
expiry milliseconds. Report disagreement instead of success if either differs.
Keep time warnings even on agreement. Clear the previous file on a new scan.
The first eight digest bytes in uppercase hex grouped in fours with hyphens
are only a visual aid. The command checks one input per invocation and prints
the full digest and expiry for comparison on success.

## Test corpus

In tools/verify/vectors/cases.json each entry has a name, now in Unix milliseconds,
expected outcome and either file (base64url of exact bytes) or fragment (literal
QR payload). If repeat is present, concatenate that many copies of the decoded
file bytes before checking. Use pins.json only in isolated tests. ID 7 is a disposable test key
for issuer behavior. No production key exists. The fictional sample has an
intentionally long lifetime for reproducible tests. No private keys are needed.
