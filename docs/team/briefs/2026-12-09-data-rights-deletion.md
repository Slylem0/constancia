# Brief: data-rights (part 2: account deletion) — backend + frontend engineer (Codex)

Read first and follow: `AGENTS.md`, `docs/team/roles/backend-engineer.md`,
`docs/team/roles/frontend-engineer.md`. Preamble: you are a senior engineer on Constancia; your
code protects a payment history someone may rely on for housing or credit. TDD per AC, real local
Postgres, deny by default, never edit a merged migration.

**Your branch has been rebased onto `main`.** Your earlier work (data export, "Your data" screen) is
committed on this branch as a WIP commit. `main` now also contains spec 010 (pilot-demo), with
migrations `20261209034000/34001/34002`.

## Goal
Finish spec 009 **Rev. 6**: self-service account deletion that erases or anonymizes the person in
one database transaction, then deletes the auth user, exactly as **ADR-003** decides
(`docs/decisions/ADR-003-account-deletion.md`, accepted by Pablo). Read ADR-003 fully: it is the
design. Read spec 009 Rev. 6 (AC-1 to AC-18, AC-22 to AC-26 and the implementation notes), and
specs 004 and 008 as amended.

## Design summary (ADR-003; the ADR wins if this summary differs)
1. `public.delete_my_account()` (security definer, `search_path = ''`): one transaction that
   erases/anonymizes everything per spec 009 implementation notes 1–7, writes the deletion record
   (AC-5), and inserts a tombstone `private.erased_account(user_id references auth."user" on
   delete cascade)`. `private.require_user()` refuses tombstoned ids (`account_deleted`).
2. `POST /api/account/delete` (Next.js route, `createServerAdmin`): verify session, verify the
   fresh 6-digit email code, call the RPC as the user, then `deleteUser`. If `deleteUser` fails,
   revoke sessions and still report success (data is gone, account locked).
3. `POST /api/account/finish-deletions`: idempotent sweep, limited in the DB to one effective run
   per 10 minutes; called daily by `.github/workflows/keep-alive.yml` and on every delete request.
4. `operator_delete_account(user_id)`: service_role only, for email requests.

## Integration with spec 010 (now on main)
Security review of spec 010 found: research events are purged only through
`private.withdraw_account_certificates` (sets `certificate_closed_at`). Deletion **must** go
through that hook (or purge `private.pilot_event` for the account in the same transaction), and a
deleted demo account must not be re-creatable as non-demo under the same subject. Add a test for
both. Demo accounts follow the same deletion path.

## Prove first (ADR-003 marks these NOT CONFIRMED): write these tests before the rest
- an FK from a `private` table to `auth."user"` with `on delete cascade` is accepted by migrations;
- `createServerAdmin().deleteUser` on the local stack cascades the tombstone;
- email-code sign-in works for a Google-created user (or document the fallback you choose).
If any of these fails, stop and report it in your delivery with the evidence; do not invent a
workaround that changes the user promise.

## Files you may touch
New migrations in `migrations/` (never edit existing ones), `tests/db/data-rights*`,
`tests/db/core.test.ts` (only the hash test vectors that implementation note 3 requires),
`src/lib/db.types.ts` (regenerate), `docs/api/rpc.md` (append), `src/app/` except `src/app/v/`,
`src/components/`, `src/lib/api/`, `src/lib/server/` (new, for the admin client), `src/i18n/*.json`
(keys under `dataRights.`), `tests/unit/data-rights*`, `tests/e2e/data-rights*`,
`.github/workflows/keep-alive.yml` (add the sweep step only).

## Do not touch
`src/app/v/`, `src/lib/verifier/`, `scripts/`, `seed.sql`, `next.config.ts`, `amplify.jsonc`,
`docs/specs/`, `docs/decisions/`, `docs/legal/`, `docs/architecture.md` (the orchestrator updates
docs).

## Verify
`npm run check:full` (AWS CLI at `~/.local/bin/aws`, first on PATH). Migrations must apply from
scratch. Stop docker stacks you start (memory is tight). No deploys. Do not commit (the orchestrator
commits). End with the Delivery block from AGENTS.md: a table with every AC of spec 009 → test →
status, the full check output, and anything pending.
