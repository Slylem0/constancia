# Constancia database security review

## Verdict

**FAIL.** DB-01 is fixed in the follow-up migration. DB-02 remains open because the repository
lacks the scheduled invitation purge required by spec 001. The review covers the core migrations,
local PostgreSQL privileges, and the local Amplify Gen 3 Data API for specs 001–004.

## Findings

### DB-01 · Medium · Consent records could reference an unpublished notice · Fixed

The original validator checked identifier syntax without checking that the identifier corresponded
to a published notice. Both signup and invitation acceptance persist the validated identifier as
consent evidence. An unrecognized identifier leaves reviewers unable to recover the terms the
record claims were accepted. The finding concerns the integrity of the audit record and applies
to AC-001-20.

Evidence: [validator](../../migrations/20261209030234_harden_core_validation.sql#L18-L25),
[signup record](../../migrations/20261209025609_core_rpc.sql#L48-L65), and
[witness record](../../migrations/20261209025609_core_rpc.sql#L193-L219).

Regression: `consent validation rejects an unpublished notice identifier` in
[security.test.ts](../../tests/db/security.test.ts). It checks rejection at the shared
validator with a synthetic identifier.

The follow-up migration replaces the shared validator with an exact check against the single
version configured for this database, `2026-12-07`, which the spec and both RPC fixtures use. It preserves the
`invalid_notice_version` error and leaves historical consent rows untouched. Add future
published versions through a migration coordinated with the signup and invitation copy. The
repository privacy notice is still a draft.
[Follow-up migration](../../migrations/20261209031620_restrict_consent_to_published_notice_versions.sql)

### DB-02 · Medium · Expired invitations have no scheduled retention enforcement in the repository

The private purge function can delete expired pending links and their unconsented display names.
The anonymous heartbeat returns a timestamp. Repository references to the purge are its
definition, a manual test, and an integration requirement. AC-001-19 requires the scheduled
task. Until a job invokes the purge, expired display names remain stored and the link cap
continues to count those rows.

Evidence: [purge](../../migrations/20261209025609_core_rpc.sql#L236-L247),
[heartbeat](../../migrations/20261209025609_core_rpc.sql#L406-L409),
[link cap](../../migrations/20261209030406_restrict_core_service_grants_and_quota_buckets.sql#L34-L44),
and [operations contract](../api/rpc.md#operations).

Verification. The existing invitation lifecycle test invokes the purge explicitly against
29-day and 31-day fixtures. The scheduled invocation is an operational gap in this checkout.
A scheduler managed outside the repository remains unverified.

Suggested fix. Wire the daily maintenance job to a narrowly scoped database maintenance
identity with purge-only execution. Test the scheduled entry point against the two retention
fixtures, verify its last successful run, and align the schedule and expiry boundary with the
37-day retention requirement.

## Reviewed controls

| Control | Evidence and limits |
| --- | --- |
| Link isolation | RLS scopes reads to the two linked accounts. Confirmation visibility inherits version visibility, and the status view runs with the invoker's rights. The new witness Data API test checks link and profile visibility. Existing DB cases cover foreign ledger reads and foreign or inactive write targets. [RLS](../../migrations/20261209025608_core_ledger.sql#L120-L151), [view](../../migrations/20261209025608_core_ledger.sql#L250-L270), [write checks](../../migrations/20261209025609_core_rpc.sql#L307-L385). |
| Anonymous access and definer routines | Effective privileges restrict anonymous execution to heartbeat and deny anonymous relation reads. Definer routines pin an empty search path, qualify application objects, and derive the acting account from the session. Ledger RPCs apply link ownership or participation checks. No dynamic DDL was found in the exposed core RPCs. [Identity](../../migrations/20261209025609_core_rpc.sql#L1-L11), [grants](../../migrations/20261209025609_core_rpc.sql#L411-L439). |
| Append-only ledger | Effective grants for the three application roles are checked for direct writes, including column grants, TRUNCATE, TRIGGER, ownership, schema CREATE, and sequence mutations. Row triggers provide a second layer for UPDATE and DELETE. The owner remains privileged as described in the architecture. [Triggers](../../migrations/20261209025608_core_ledger.sql#L154-L180), [service grants](../../migrations/20261209030406_restrict_core_service_grants_and_quota_buckets.sql#L1-L19), [owner boundary](../architecture.md#33-version-hash-and-per-link-chain-spec-004). |
| Hashes and concurrent writes | The link row lock serializes appends, and unique constraints prevent duplicate sequence numbers and predecessor hashes. Corrections and responses lock the same link before checking the current hash. The existing tests cover canonical hashes and concurrent appends. The digest covers the fields defined by AC-004-3. The chain is internal to the database until a copy is anchored externally. [Constraints](../../migrations/20261209025608_core_ledger.sql#L42-L61), [hash trigger](../../migrations/20261209025608_core_ledger.sql#L182-L212), [correction and response](../../migrations/20261209025609_core_rpc.sql#L327-L403). |
| Same-account self-confirmation and invitation replay | Account ID and case-insensitive email checks reject self-witnessing. The link row lock and the expiry and consumption checks protect acceptance. The token is generated from two random UUIDs and only its hash is stored. The tests cover token shape, self-witness rejection, replay and expiry. The design verifies distinct accounts and permits collusion by distinct accounts, as acknowledged in ADR-002. [Token generation](../../migrations/20261209030406_restrict_core_service_grants_and_quota_buckets.sql#L46-L51), [invitee and acceptance](../../migrations/20261209025609_core_rpc.sql#L147-L221). |
| Quotas | Atomic upsert and a fixed Bogotá day bucket enforce per-account caps. Profile time-zone edits affect date validation. The quota bucket remains fixed. Existing cases cover invitation and version caps. Aggregate abuse across accounts and hosted request limits were outside local DB verification. [Atomic counter](../../migrations/20261209025609_core_rpc.sql#L92-L103), [active quota rules](../../migrations/20261209030406_restrict_core_service_grants_and_quota_buckets.sql#L34-L88). |
| PII exposure | Profile grants expose the documented columns to linked accounts. Invitation preview is authenticated and returns only the prescribed fields. The private invitation, consent and quota tables are inaccessible to application users. Payments and responses have no free-text fields. Certificate issuance, public verification and hosted log redaction were outside the reviewed migrations. [Profile grants](../../migrations/20261209025608_core_ledger.sql#L127-L151), [preview](../../migrations/20261209025609_core_rpc.sql#L171-L191), [private grants](../../migrations/20261209025608_core_ledger.sql#L105-L118). |

The findings affect witness privacy and the auditability of consent. Closing them with a
database validation check and a verified maintenance job supports the project's impact and
technical execution. The demo and article can then explain what a co-confirmation proves,
which makes the distinctive per-version confirmation flow easier to evaluate.

## Local verification before the fix

`npm run check:full` passed ESLint, TypeScript, the unit suite and database lint. Database lint
reported three `no_api_grant` warnings for the private consent, invitation and quota tables.
Those tables are intentionally private. Vitest reported 14 database tests passed and one failed.
The failure was DB-01 with the message `unpublished notice identifier was accepted`. The
aggregate command stopped before Playwright.
Running `npm run test:e2e` separately passed all four Playwright tests.

## Local verification after the fix

The new migration applied locally after all five existing migrations. `npm run check:full`
exited successfully. ESLint and TypeScript passed, with 1 unit test, 15 database tests and
4 Playwright tests passing. Database lint reported the same three `no_api_grant` warnings.
The DB-01 regression now passes. A separate SQL check confirmed that the validator accepts
the configured identifier and rejects null, empty, whitespace-padded and unlisted values.
