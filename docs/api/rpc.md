# Core database RPCs

Call these functions through the Amplify Data API with `client.rpc(name, args)`. Parameter
names match the JSON keys below. UUIDs, dates, timestamps and hashes are strings on the wire.
A date uses `YYYY-MM-DD`. Timestamps represent a server instant.

## Profiles and invitations

| RPC | Parameters | Success | Who may call |
|---|---|---|---|
| `create_profile` | `name: string`, `data_consent: boolean`, `is_adult: boolean`, `notice_version: string`, optional `locale: string = 'en'`, optional `time_zone: string = 'America/Bogota'` | Profile object | Signed-in account completing its own profile |
| `my_profile` | None | Array with the caller's profile, or an empty array before onboarding | Signed-in account |
| `update_profile` | `name: string`, `locale: string`, `time_zone: string` | Updated profile object | Signed-in owner of an existing profile |
| `invite_witness` | `display_name: string` | 64-character lowercase hex token. Use `/join#i=<token>` | Signed-in worker with an existing profile |
| `preview_invitation` | `token: string` | One row in an array with `worker_name`, `display_name`, `expires_at` | Signed-in account with verified email, distinct from the worker by account and email |
| `accept_invitation` | `token: string`, `notice_version: string` | Activated link UUID | Same as preview, with an existing profile |
| `leave_link` | `link_id: uuid` | Deactivated link UUID | Witness on the active link |

A profile object has `user_id`, `name`, `locale`, `time_zone` and `created_at`.
Supported locales are `en` and `es-CO`. Use an IANA zone such as `America/Bogota`.
Pass the version identifier of the notice shown at signup or at the point of invitation
acceptance. Call acceptance when the witness explicitly accepts the invitation notice.

The token is returned once. Invitations expire after seven days and are limited to five
creations per worker per Bogotá calendar day. The worker can have up to ten non-inactive links,
including pending invitations awaiting purge. Existing links and their history remain readable to both parties after the witness
leaves.

## Payments

| RPC | Parameters | Success | Who may call |
|---|---|---|---|
| `record_payment` | `link_id: uuid` plus payment fields below | New payment UUID. Use `/confirm#p=<payment_id>` | Worker on the active link |
| `correct_payment` | `payment_id: uuid`, `current_hash: string` plus payment fields below | New version UUID | Either party on the active link |
| `respond_to_version` | `version_id: uuid`, `seen_hash: string`, `decision: 'confirm' \| 'unrecognized'` | Confirmation UUID. An identical retry against the current version returns the same UUID | The other party on the active link. The witness can choose `unrecognized` |

Payment fields are `amount_minor: number`, `currency: string`, `paid_on: string`, `method: string`
followed by optional `origin: string = 'manual'` and `reference: string | null = null`. Methods are `cash`, `wallet`,
`transfer` and `other`. The source field also accepts `ai_suggested`. Registration and
correction share a limit of 60 versions per author per Bogotá calendar day.

For wallet and transfer, send only the last four ASCII letters or digits, including at least
one digit. The database trims spaces, validates, then uppercases. Blank or omitted values
become null, including on correction. Cash and other reject nonempty references.
Both `payment_status` and each exported version include the nullable `reference`.

| Currency | Maximum in whole units | Minor units per whole unit |
|---|---:|---:|
| COP | 20,000,000 | 100 |
| CLP | 20,000,000 | 1 |
| ARS | 20,000,000 | 100 |
| PEN, MXN, USD | 100,000 each | 100 |

Default the form to COP and accept whole pesos. For example, 110,000 COP is sent as
`amount_minor: 11000000`. The database rejects fractional minor units for all currencies and
requires COP amounts to be multiples of 100. The payment date cannot be after today in the
author's profile zone.

## Reads

- `profile` exposes `user_id`, `name` and `created_at` for the caller and their counterparts.
  Use `my_profile` for the caller's locale and time zone.
- `link` exposes the caller's links, including the worker's pending invitations. Use
  `display_name`, `status`, `created_at` and `accepted_at` to display the list.
- `payment`, `payment_version`, `confirmation` and `payment_status` expose the ledger to the two
  parties. `payment_status` has one row per version. Filter out `superseded` and sort by
  `paid_on` descending for the current-payment list. For a payment's history, filter by
  `payment_id`, sort by `number` ascending and fetch the confirmations by `version_id`.
  Compare adjacent versions' fields to highlight changed facts.
- For the duplicate warning, look up a current version by `link_id`, `paid_on` and
  `amount_minor` in the selected `currency`. Duplicate registration remains available.
- `certificate` has owner-only reads. Certificate issuance, revocation and public verification
  belong to specs 005 and 006.

## Errors

Map the `message` to localized UI copy. The Data API can also reject a request before the
function runs, including malformed argument types, missing required arguments, unknown
arguments and missing grants. Refresh the current payment on `payment_changed`.

| RPCs | Code | Messages |
|---|---|---|
| Protected RPCs | `42501` | `sign_in_required` if the database has no caller identity |
| `create_profile`, `update_profile` | `22023` | `invalid_profile_name`, `invalid_locale`, `invalid_timezone`; creation also uses `consent_required`, `adult_required`, `invalid_notice_version` |
| `create_profile` | `PT409` | `profile_exists` |
| `update_profile`, `invite_witness`, `accept_invitation` | `42501` | `profile_required` |
| `invite_witness` | `22023` | `invalid_witness_name` |
| `invite_witness` | `PT429` | `invitation_daily_limit`, `invitation_link_limit` |
| `preview_invitation`, `accept_invitation` | `22023` | `invalid_invitation` for a missing, expired or consumed token; acceptance also uses `invalid_notice_version` |
| `preview_invitation`, `accept_invitation` | `42501` | `self_witness`, `verified_email_required` |
| `leave_link` | `42501` | `active_witness_link_required` |
| `record_payment`, `correct_payment` | `22023` | `invalid_amount`, `invalid_currency`, `invalid_payment_date`, `invalid_method`, `invalid_origin`, `invalid_reference`, `reference_not_allowed` |
| `record_payment`, `correct_payment` | `PT429` | `payment_daily_limit` |
| `record_payment` | `42501` | `active_worker_link_required` |
| `respond_to_version`, `correct_payment` | `42501` | `active_party_link_required`; response also uses `other_party_required` |
| `respond_to_version` | `22023` | `invalid_decision` |
| `respond_to_version`, `correct_payment` | `PT409` | `payment_changed`; response also uses `decision_already_recorded` |

## Operations

- `heartbeat()` is an anonymous RPC returning the server timestamp. It has no application errors.
- `private.purge_invitations()` is an admin SQL function returning the number of unaccepted
  invitations purged. It removes the invitation and the pending link with its display name
  30 days after expiry. The daily maintenance integration needs to invoke this function
  using database access.
- `private.verify_chain(link_id uuid)` is an admin SQL function. It returns one row
  with `status` (`intact` or `broken`), `seq` (number checked or first broken sequence),
  and `invalid_confirmations` (array of confirmation UUIDs whose hashes failed verification).
  An unknown link raises `P0002`.

## Certificates and public verification

| RPC | Parameters | Success | Who may call |
|---|---|---|---|
| `prepare_certificate` | `from_date: date`, `to_date: date`, `link_ids: uuid[]`, `validity_days: 7 \| 30 \| 90` | Snapshot object | Signed-in owner of the selected witness links |
| `issue_certificate` | Same selection, plus `content: string`, `digest: string` | `{ id, token, expires_at }` | Same as prepare |
| `list_certificates` | None | Array of the caller's certificates with `id`, `status`, `short_code`, `from_date`, `to_date`, `witnesses`, `expires_at` and `witness_withdrawal` | Signed-in owner |
| `revoke_certificate` | `id: uuid` | Server timestamp. An identical retry returns the original timestamp | Signed-in owner of the certificate |
| `verify_certificate` | `token: string` | Public response object described below | Anonymous client with the publishable key |

Both certificate RPCs accept a final `include_references: boolean = false` after
`validity_days` on prepare and after `digest` on issue. Use the same choice for both.
Only an opted-in snapshot with qualifying payments includes `references`. Each entry
contains four strings from a current confirmed version in the selection, ordered by
`paid_on` (ISO date), `reference` and `currency` (C collation), then numeric `amount_minor`.
The list participates in the digest and the public verifier returns it with the signed-off content.

The period uses inclusive dates and covers at most 12 calendar month buckets. The selected
links determine the current, non-superseded versions counted in the snapshot. Months include
`month` (`YYYY-MM`), `confirmed_count` and `totals_minor` keyed by ISO currency. The snapshot
also includes `worker_name`, `from_date`, `to_date`, `issued_on`, `expires_on`, `declared_count`,
`disputed_count`, `witness_count` and `witnesses`. Each distinct witness who confirmed a payment
has `display_name`, `signed_up_on` and `new_account` (`"true"` or `"false"`), or only `closed_on`
for a closed account. Dates are ISO calendar dates and the server derives issue, expiry and
account dates in UTC. The exact expiry instant is also returned on issue. Counts and minor
unit totals are decimal strings.

Use a 30-day initial selection. Pass the prepared object to `canonicalize` and then
`fingerprint` from `src/lib/verifier/integrity.ts`. Send the exact JCS text and its lowercase
SHA-256 digest to `issue_certificate`. The server independently recomputes both. If issuance
reports a mismatch, fetch a fresh snapshot for the worker to review. Ledger changes and the
UTC date boundary can invalidate a prepared snapshot. The limit is five successful issues
per worker per Bogotá calendar day.

Keep the token in memory on the issue screen. With the prepared snapshot and issue response,
`PrintableCertificate` renders the bilingual print view, the full fingerprint, paper code, QR,
link and sharing notice. The link is an absolute URL with path and fragment `/v#t=<token>`.
The server retains a SHA-256 token hash. Lists and reads do not return the token.

`verify_certificate` accepts the token in the POST body through the Data API. Active responses
contain `{ status: "active", content, digest, chain_intact }`. Other responses are
`{ status: "not_found" }` or `{ status: "expired" | "revoked" | "withdrawn", date }`.
Malformed and unknown tokens receive the same response. `content` is canonical JSON **text**.
Send the public call without a session, even if the visitor has another tab signed in.

The account-deletion transaction calls `private.withdraw_account_certificates(account_id)`
before anonymizing profiles or links. The hook purges names and payment aggregates
from affected snapshots and marks active certificates as withdrawn. Revoked and expired
certificates retain their status. The content purge deletes their letters and reviews.
For surviving workers, affected list rows retain the period and code, and
`witness_withdrawal` signals the owner banner.

| Code | Messages |
|---|---|
| `42501` | `sign_in_required`, `profile_required`, `owned_witness_link_required`, `owned_certificate_required` |
| `22023` | `invalid_certificate_selection`, `certificate_worker_name_required`, `no_confirmed_payments`, `certificate_content_mismatch`, `certificate_not_active` |
| `PT429` | `certificate_daily_limit` |

## Pilot instrumentation

- `confirmacion_abierta(version_id: uuid)` is an authenticated, best-effort write. Call it
  once when the witness's payment version renders. Start it without awaiting it in the
  view or confirmation workflow, and catch transport and API failures. The server checks
  witness ownership and current research consent. It stores only the event type, version
  ID and server timestamp. No event is recorded on the verifier.
- Invitation acceptance can return `42501 / demo_link_mismatch`. Map it to
  `demo.linkMismatch` in the app catalog.
- A demo certificate includes `"demo":"true"` in its canonical content and digest. Render
  `demo.banner` first on the verifier and printable certificate, and in the provenance
  block of any letter derived from that snapshot. Ordinary certificates omit this field.
- `metricas_piloto(worker_ids uuid[])` and `m3_piloto(worker_ids uuid[])` return JSON
  objects with `rows` and `summary`. Run them through the branch's administrative SQL
  connection as `amplify_admin`. The Data API roles have no execute permission.
- Pass UUID subjects as-is. For an opaque Better Auth subject, use
  `private.pilot_worker_uuid(subject)` in the operator SQL session to obtain its report UUID.
  M2 uses version 1's timestamp and the first dual confirmation of any version. Recent
  payments are reported separately. M3 matches the latest preceding event for each witness
  response, excludes automatic author acknowledgments, and reports `n` and `no_event`.
- The team sets `profile.medicion_investigacion` from signed research consent. The existing
  `private.withdraw_account_certificates(account_id)` hook also purges events associated
  with the closing account. Call it before changing the account's links or profile.
  The daily heartbeat purges all remaining events on the first run starting March 1,
  2027 in Bogotá. New event writes end at that boundary.

### Pilot follow-up

- Confirmation openings within 60 seconds of the previous stored opening for the same
  version are ignored. The RPC checks current research consent before locking profiles
  and rechecks it under lock to serialize with consent withdrawal and account closure.
- Demo seeding requires a `+constancia-demo` suffix in the email local part or an auth
  account ID already saved in the demo fixture. Both the script and the SQL function
  enforce this restriction.

### Personal data export

- `export_my_data()` (authenticated, security invoker) returns a JSON object with the caller's
  profile, consents, links, full payment histories and certificates. Ledger and certificate
  reads use the caller's RLS policies. Amounts in minor units are decimal strings to preserve
  PostgreSQL bigint precision in JSON clients. The export currently returns an empty `letters` array.
- `my_data_export_identity()` (authenticated) reads the current account's email, signup time
  and consent records for the export. It takes no account parameter. The export omits party
  account IDs, certificate token hashes, and invitation secrets.

### Account deletion

- `account_deletion_identity()` resolves the caller from the Data API's verified JWT.
- `authorize_account_deletion(user_id, code_digest)` is server-only (`service_role`). After
  verifying a fresh email OTP for the same subject, the server registers a digest with a
  one-minute lifetime. The raw proof is sent only from the server to the Data API.
- `delete_my_account()` is executable by `authenticated`. It requires and consumes the proof
  from the `X-Constancia-Deletion-Proof` header in the same transaction as app data erasure.
  It returns `deletion_id` and `deleted_at`. A normal authenticated request cannot bypass
  email verification. The server then deletes the managed auth user.
- `operator_delete_account(user_id)` is `service_role` only and performs the same data erasure
  and lock for verified email requests. Repeated calls do not duplicate the erasure record.
- `reserve_account_deletion_attempt(user_id)` and `release_account_deletion_attempt(attempt_id)`
  are `service_role` only. The server reserves a slot before checking an OTP. Five failed or
  pending checks in a rolling ten-minute window stop further checks for that account.
- `pending_auth_deletions()` is `service_role` only. It claims at most 20 pending IDs per
  ten-minute interval, prioritizing unattempted IDs and then the oldest attempt. The public
  sweep route returns an empty HTTP 204 on success.
- `consume_account_notices(notice_kind)` supplies and clears anonymous notices for the caller.
  The app consumes worker-deletion notices when opening My Witnesses and witness-deletion
  notices when opening the app.

## Reference letters

`POST /api/letter` accepts a worker's bearer JWT and exactly
`{ constancia_id, language, purpose }`. Languages are `en` and `es-CO`.
Purposes are `rent`, `loan`, `school`, and `other`.
The optional `X-Letter-Action` header selects `open` (default),
`regenerate`, or `standard`. Unknown certificate IDs and IDs belonging to other
workers return 404. Inactive certificates return 409. Extra body fields return 400.
A worker who already created 20 letters that Bogotá day receives 429 on a new
write. Saved letters remain available.
On 503 or a transport timeout the browser loads the worker's snapshot through RLS
and renders the same standard text on the device.

- `find_letter(certificate_id, letter_language, letter_purpose)` returns the owner's
  latest letter for the selection, including its optional review timestamp.
- `review_letter(id)` records and returns the owner’s first review timestamp for an
  active certificate. Review metadata lives separately from the immutable letter row.
- `consume_letter_quota(certificate_id, worker)` is server-only. It reserves one AI
  generation before inference, at most three per worker per Bogotá calendar day and
  100 across the app per UTC day. A validation retry uses the same reservation.
- `reserve_letter_open(certificate_id, worker, letter_language, letter_purpose)` is
  server-only. It checks the saved letter and any in-flight reservation under the
  certificate lock before debiting AI quota. Concurrent opens wait for the same
  saved result without holding a database transaction open during inference.
- `store_letter(worker, replace_existing, draft)` is server-only. It locks and
  checks the owned certificate again before storing the final text. A normal open
  reuses the latest letter. Regeneration appends a row.
- The certificate-content purge trigger deletes the affected letters, reviews,
  and in-flight reservations inside the withdrawal or account erasure transaction.
  Gen 3 account subjects are opaque text.

Bedrock defaults off unless `AI_ENABLED=true`. Amplify injects `BEDROCK_MODEL_ID`
and `BEDROCK_REGION` through a pinned Gen 3 integration. The model sees only the
versioned prompt, language, purpose, and two boolean flags. Before enabling AI,
run `npm run letter:check-config` against the target environment and
`npm run letter:evals -- --live` against Nova Lite. The config check reads deployment
settings, the scoped session policy, and budget subscriptions. The eval run writes
live evidence separately from the versioned mock evidence checked by CI under
`tests/evals/letter/results/`.

The bilingual template and device fallback keep the letter usable on a phone when
compute is paused. RLS and atomic quotas enforce access and bound spend on Amplify.
The draft label, review gate and provenance make the origin of the text clear.
The letter keeps the certificate's evidence and wording separate by giving the
model only the prose task and inserting every fact from the frozen snapshot in code.

## Assisted screenshot reading

`GET /api/screenshot` returns the current server-side feature availability as `{ enabled }`.
The default is disabled unless `AI_ENABLED=true`.

`POST /api/screenshot` accepts raw JPEG or PNG bytes with a matching `Content-Type`, a
`Content-Length` up to 5,000,000 bytes, an authenticated bearer token, and the selected
active witness link UUID in `X-Payment-Link`. The caller must own the link as its worker.
A successful response contains exactly `amount_minor`, `currency`, `date` (ISO date), and
`method`. The form shows an editable proposal and calls `record_payment` only on explicit
submission. It labels a reviewed proposal `ai_suggested` even if the worker edits it.

The service-only `consume_screenshot_quota(link_id, worker)` verifies the active worker
link and atomically reserves one of 10 daily worker readings (America/Bogota) and one of
100 daily AI calls shared with letters (UTC). A denial returns HTTP 429 before inference.
The browser uses a no-store upload request. The endpoint keeps the image in memory. Logs contain status,
latency, token counts and a fixed validation reason.

## Former witness flag (spec 009 rev. 7, AC-17)

- `public.link.witness_was_new boolean` is written only by `delete_my_account()` and
  `operator_delete_account()` (through `private.erase_account_data`), in the same statement
  that closes the link. It is `true` when the witness account was created less than 30 days
  (720 hours) before the witness's first confirmation on that link, and `false` otherwise,
  including when the witness never confirmed. It is `NULL` on live links and on links closed
  before migration `20261209040000`. A check constraint allows a value only on `closed`
  links. Clients hold no write grant on `link`.
- `prepare_certificate` (and `issue_certificate`, which recomputes it) emits a former-witness
  entry as `{"former_witness":"true"}`, or `{"former_witness":"true","new_account":"true"}`
  when the flag is true. The key is absent, never `"false"`, so certificates issued before
  rev. 7 and certificates for older accounts keep the same bytes and digest. The flag is part
  of the digest. The verifier shows the spec 005 AC-16 "new account" line under the
  "Former witness (account deleted)" label in `/v`, the printable view and the issue screen.
- The flag is the only fact kept about the deleted witness. It carries no id, email, name
  or date, and the AC-24 residue scan still finds none. In the AC-25 join test the two
  boolean values are listed as constants.

### 019 — Payment retries

`record_payment` accepts a trailing optional `request_id uuid`. Generate one UUID per submission,
including online, and reuse it after an uncertain response. For the authenticated author, matching
fields return the original UUID without another version or quota charge. A changed field returns
`PT409 request_mismatch`. Keys are independent across authors. Omitting the key retains legacy behavior.
