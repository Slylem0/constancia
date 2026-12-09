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
| `invite_witness` | `display_name: string` | 64-character lowercase hex token. Use `/unirse#i=<token>` | Signed-in worker with an existing profile |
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
| `record_payment` | `link_id: uuid` plus payment fields below | New payment UUID. Use `/confirmar#p=<payment_id>` | Worker on the active link |
| `correct_payment` | `payment_id: uuid`, `current_hash: string` plus payment fields below | New version UUID | Either party on the active link |
| `respond_to_version` | `version_id: uuid`, `seen_hash: string`, `decision: 'confirm' \| 'unrecognized'` | Confirmation UUID. An identical retry against the current version returns the same UUID | The other party on the active link. The witness can choose `unrecognized` |

Payment fields are `amount_minor: number`, `currency: string`, `paid_on: string`, `method: string`
and optional `origin: string = 'manual'`. Methods are `cash`, `wallet`,
`transfer` and `other`. The source field also accepts `ai_suggested`. Registration and
correction share a limit of 60 versions per author per Bogotá calendar day.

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
| `record_payment`, `correct_payment` | `22023` | `invalid_amount`, `invalid_currency`, `invalid_payment_date`, `invalid_method`, `invalid_origin` |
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
