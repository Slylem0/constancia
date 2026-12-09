# ADR-003: Account deletion in two steps, database erasure then sign-in account deletion

- Status: Accepted (Pablo, 2026-12-09, A1 and A2). Proposed by the architect. Unblocks spec 009 rev. 5.
- Date: 2026-12-09

> Depends on ADR-002 (accepted). **[NOT CONFIRMED]** = not in a primary source; it must be proven
> by a local test before merge. **[INFERENCE]** = our reasoning. Sources were read on 2026-12-09.

## Context

Spec 009 rev. 5 asks for a self-service "Delete my account" that runs as **one transaction**
(`suprimir_mi_cuenta()`, AC-3). At the end, the person's auth user, email, sessions and pending
sign-in codes must no longer exist (AC-4), no identifying data may remain in `public` or `private`
(AC-24), and every surviving hash chain must still verify (AC-24, spec 004 AC-13).

The implementing agent is blocked because Postgres cannot delete the auth user.

What Amplify Gen 3 actually offers (primary sources):

| Fact | Source |
|---|---|
| `auth."user"` can be read with SQL but "you can't change it with SQL or a migration". A trigger on it fails with `permission denied for table user`. | https://docs.aws.amazon.com/amplify/latest/userguide/backend-users.html |
| Users are deleted with `aws amplifygen3 backend user delete` or, from server code, `createServerAdmin({ baseUrl: AMPLIFY_BACKEND_URL + '/auth' }).deleteUser({ userId })`. "A delete removes the user, their sessions and their sign-in accounts." | same page, "Delete users" |
| `admin.revokeUserSessions({ userId })` signs a user out everywhere. `admin.banUser` refuses every sign-in (403 `BANNED_USER`). | same page, "Revoke sessions and ban users" |
| On user deletion, app rows that hold the id are handled as follows: with no FK they **stay**; with `on delete cascade` they are deleted; with `on delete set null` the column is cleared; with a plain FK the delete **fails** with 409 `USER_HAS_DEPENDENT_ROWS`. | same page, warning box |
| The browser SDK has no working admin methods (`AuthPluginNotEnabledError`). Better Auth's own `POST /auth/delete-user` exists only with `user.deleteUser.enabled` and confirms by **emailed link**. | same page |
| In the default **scoped** permission mode, deployed server code gets `amplifygen3:Connect` on its own environment's branches. A signed request then runs as `service_role`. No key or secret is needed. | https://docs.aws.amazon.com/amplify/latest/userguide/add-IAM-roles.html |

Repository facts (main plus worktree `data-rights`, 2026-12-09):
- No table has an FK to `auth."user"`, so `deleteUser` cannot fail with 409 today.
- Every public RPC resolves the caller through `private.require_user()`, which is one choke point.
- Every RLS policy keys on `auth.uid()`.
- The keep-alive is the GitHub workflow `.github/workflows/keep-alive.yml`. It calls `rpc/heartbeat` as `anon`. No Lambda is deployed.
- The browser client runs in token mode (a cross-host backend).

**Conclusion:** one Postgres transaction cannot include the auth user. The only supported ways to delete it are the admin API from server code, the CLI, and Better Auth's link-confirmed endpoint. The design must therefore make two steps behave like one.

## Options

1. **Database first, then the auth user from a Next.js route handler, with a lock and automatic
   retry.**
   - The RPC erases everything in one transaction and leaves a tombstone holding only the auth id.
     The tombstone blocks every RPC.
   - The route then calls `admin.deleteUser`. The tombstone has an FK
     `references auth."user"(id) on delete cascade`, so it disappears in the same operation that
     deletes the auth user.
   - A sweep retries leftover tombstones.
   - Pros: uses only documented features; the RPC is fully testable through the local Data API;
     the deletion id is returned naturally; a failure leaves a safe, locked state.
   - Cons: for minutes or, worst case, up to ~24 hours, the auth row (email) and the tombstone (id)
     remain.
2. **Auth first, then the database.**
   - If the database step fails after the auth user is gone, the person can no longer sign in.
     Their data then sits orphaned until an operator acts.
   - Rejected: it violates AC-3 ("nothing was changed") in the worst way.
3. **Cascade-driven erasure.** `profile.user_id references auth."user" on delete cascade`, with a
   `BEFORE DELETE` trigger on `profile` that runs the whole erasure. Deleting the auth user would
   then erase everything in one transaction.
   - Rejected for the hackathon. It depends on unverified internals:
     - whether Better Auth deletes sessions, accounts and the user in one transaction;
     - the auth service's statement timeout while our trigger runs;
     - the privileges of cascaded triggers.
   - It also cannot return the deletion id (AC-4, AC-5), and it hides the integrity-critical
     erasure inside a trigger fired by another service.
   - Worth revisiting only if AWS documents the transaction boundary.
4. **Better Auth `user.deleteUser.enabled` (`POST /auth/delete-user`).**
   - Rejected. It confirms by emailed **link**, which opens outside WhatsApp's in-app browser. The
     6-digit code was chosen for exactly this reason (ADR-002 D). It also cannot run our erasure,
     for the same reasons as option 3.
5. **Retry from GitHub Actions or a Lambda holding `amplifygen3:Connect`.**
   - Rejected. It puts `service_role` credentials outside Amplify, either through an OIDC role in
     GitHub or a new IAM policy. That is new IAM, an irreversible-ish account change, and a wider
     blast radius. The Amplify server already has the permission in scoped mode.

## Decision

**Option 1.** Names are in English per AGENTS.md: the spec's `suprimir_mi_cuenta()` becomes
`public.delete_my_account()`.

### Database (one migration, one transaction per call)

1. `private.erase_account(uid text) returns jsonb`, `security definer`, `search_path = ''`. This is
   the only code path that erases or anonymizes. It does exactly what spec 009 AC-5 to AC-18 and
   the "Implementation notes" list, in one transaction.
   - It sets the transaction-local guard setting first, so the immutability triggers allow only
     the spec 004 AC-11 and AC-12 exceptions.
   - It writes the deletion record (random `deletion_id`, no account id) and returns
     `{ deletion_id, deleted_at }`.
   - As its last statement, it inserts the tombstone.
   - It is idempotent:
     - if `uid` already has a tombstone, it returns `{ already_deleted: true }` and changes nothing;
     - if `uid` has no data, it still writes the tombstone and the deletion record.
2. `private.erased_account(user_id text primary key references auth."user"(id) on delete cascade,
   erased_at timestamptz not null default now())`.
   - This is the tombstone. It holds the auth id and nothing else: no email, no name, no link to
     the deletion record.
   - It exists only while the auth user exists, because the cascade removes it in the same
     operation that deletes the user.
   - Grants: none to `anon` or `authenticated`.
   - **[NOT CONFIRMED]** that an FK to `auth."user"` is accepted from the `private` schema. The
     docs show it in `public`. If refused, put the table in `public` with RLS on, no policies and
     no grants. The effect is the same.
3. `public.delete_my_account() returns jsonb`.
   - Grant execute to `authenticated` only.
   - It calls `private.erase_account(private.require_user())`.
4. **The lock.** `private.require_user()` raises `insufficient_privilege` with message
   `account_deleted` when `auth.uid()` has a tombstone.
   - Every public RPC already passes through it, including `create_profile`, which is the only way
     back in.
   - Reads need no change: after erasure, no row in `public` or `private` references the id, so
     RLS returns nothing.
   - Test: every granted RPC, called with a tombstoned session's JWT, returns `account_deleted`.
5. `public.pending_auth_deletions() returns setof text`.
   - Grant execute to `service_role` only. Revoke from `public`, `anon` and `authenticated`.
   - It returns at most 20 tombstoned ids.
   - It returns an empty set if it last ran less than 10 minutes ago. This is a one-row throttle
     in `private`.
6. `public.operator_delete_account(user_id text) returns jsonb`.
   - Grant to `service_role` only.
   - It calls `private.erase_account(user_id)`. This is the "operator path" for email requests in
     spec 009. Pablo runs it from a local script signed with his AWS credentials. The sweep, or
     `aws amplifygen3 backend user delete --env production --id <id> --yes`, finishes the auth step.
7. **Schema rule** for every future migration: an FK to `auth."user"` must be `on delete cascade`
   or `on delete set null`. A plain FK would make `deleteUser` fail with 409. A test asserts this
   by reading `pg_constraint`.

### Server (Next.js on Amplify hosting, the second SSR route after `/api/letter`)

`POST /api/account/delete`, body `{ code }`, header `Authorization: Bearer <user JWT>`:

1. Resolve the caller from the bearer token (`createClient` with `webTokenProvider`, as
   `/api/letter` does) to get `userId` and `email`. If there is no session, return 401.
2. **Fresh-code check (AC-2).** POST `${AMPLIFY_BACKEND_URL}/auth/sign-in/email-otp` with
   `{ email, otp: code }`, the publishable key and the backend's `origin`.
   - Use the email from the token, never from the body.
   - The browser has already asked for the code with
     `auth.emailOtp.sendVerificationOtp({ email, type: 'sign-in' })`.
   - Accept only if it succeeds **and** the returned user id equals `userId`. This consumes the
     code.
   - A wrong or expired code returns the spec 001 AC-2 error, and nothing has changed.
   - Google-only users use the same email code. **[INFERENCE]** `emailOtp` sign-in resolves an
     existing user by email. Prove it in an E2E test with a user created without a code.
3. **Database step.** Call `rpc('delete_my_account')` as the user, with the JWT from the fresh
   session. On error, return "We couldn't delete your account. Nothing was changed…" (AC-3).
   Because the step is one transaction, that sentence is true.
4. **Auth step.** Call `createServerAdmin({ baseUrl: AMPLIFY_BACKEND_URL + '/auth' })
   .deleteUser({ userId })`.
   - This deletes the user, every session (including the fresh one) and every sign-in account
     (Google included), and the cascade removes the tombstone.
   - Treat "user not found" as success.
   - On any other error, call `admin.revokeUserSessions({ userId })` as a best effort and log
     `auth_delete_deferred` with the deletion id only, never the user id or email.
   - Do not fail the request: the data is already gone and the account is locked.
5. Return `{ deletion_id, deleted_at }`. The client clears its stored session (token mode keeps it
   in `localStorage`) and shows AC-4's message.
6. Also run the sweep below, in-process and best effort, before returning.

`POST /api/account/finish-deletions` (no body, no auth):

- It calls `pending_auth_deletions()` with a `service_role` client
  (`createClient(url, { awsCredentialsProvider: fromNodeProviderChain() })`) and `deleteUser` for
  each id. It returns only a count.
- It is safe to leave public:
  - it is idempotent;
  - it only finishes deletions the owners already confirmed;
  - the database throttle caps it at one effective run per 10 minutes.
- `keep-alive.yml` gets a second step that calls it once a day after the heartbeat. No new secret
  is needed. The public app URL goes in a repository variable.
- Worst-case lag for the auth step is therefore ~24 hours (one cron cycle). The usual case is
  immediate.

### Ordering and failure table

| Failure point | State left | What the user sees | Recovery |
|---|---|---|---|
| Wrong or expired code | Unchanged | spec 001 AC-2 error | Retry |
| RPC fails (injected or real) | Unchanged (rolled back) | AC-3 error | Retry |
| RPC committed, response lost | Data erased, tombstone, auth user present, locked | Error. The client retries, and the RPC returns `already_deleted`, so the route continues to step 4 | Same request, or the sweep |
| `deleteUser` fails (503, throttling, backend paused) | Data erased; auth row and tombstone remain; every RPC refuses; sessions revoked if possible | AC-4 success message | Sweep on the next delete request or the daily cron (≤ ~24 h) |
| User signs in again during that window | Same auth user, locked | "Your account is being deleted. Try again later." (new i18n key) | Same |
| After the auth step | Nothing in `public`/`private`; a new sign-in creates a new id | — | — |

### Security notes

- `service_role` appears only in server code (`createServerAdmin`, the sweep client). Never in
  `NEXT_PUBLIC_*`. No key or secret exists for it.
- Scoped mode stays on. Do **not** switch to `full`. If a deployed 403 appears, read the
  deployment `SessionPolicy` first.
- The route acts only on the id from a verified token plus a valid code. The sweep acts only on
  tombstoned ids.
- Logs carry the deletion id only.

## Spec 009 amendments (proposed text, for the PM to apply; this ADR does not edit the spec)

- **AC-3** replace with:
  > **AC-3:** Given a valid code, when deletion runs, then `delete_my_account()` erases and
  > anonymizes all application data in **one database transaction** and locks the account. If that
  > transaction fails, nothing is deleted and they see "We couldn't delete your account. Nothing
  > was changed. Try again or write to {privacy email}." The sign-in account is then deleted
  > through the Amplify auth admin API (ADR-003). That step is idempotent and retried
  > automatically, and the locked account can read or change nothing in the meantime.
- **AC-4** replace the second sentence and add a clause:
  > Their auth user, email, sessions and sign-in accounts are deleted immediately, or, if the auth
  > service fails at that moment, within 24 hours, during which the account is locked (every
  > request returns `account_deleted`, and signing in shows "Your account is being deleted").
  > The code used to confirm deletion is consumed. Any other pending code expires within its
  > lifetime (10 minutes) and can only open a brand-new account. Signing in with the same email
  > after deletion creates a brand-new account with no access to any earlier data (test, including
  > a run where the auth step is forced to fail and the sweep completes it).
- **AC-24** add at the end:
  > The scan runs after the sign-in account step. A second run forces that step to fail. The scan
  > then finds the deleted account's id only in `private.erased_account`, and finds nothing after
  > the sweep runs.
- **AC-6, AC-11:** replace "`suprimir_mi_cuenta()`" with "`delete_my_account()`" wherever it
  appears, including Design notes and Implementation notes 6 and 7.
- **Design notes:** replace the **[NOT CONFIRMED]** paragraph on deleting the Better Auth user
  with:
  > Confirmed (ADR-003). Amplify Gen 3 deletes users only through the CLI or `createServerAdmin`
  > from server code, so deletion is two steps: the database transaction (erasure, deletion record
  > and lock), then `deleteUser` from the `/api/account/delete` route, with a daily retry sweep.
- **Implementation note 6:** replace "then the Better Auth user" with "then insert the tombstone.
  The route deletes the auth user (ADR-003)."
- **Email requests (process):** "runs the same function through an operator path" means
  `operator_delete_account(user_id)` (service_role only), then the sweep or
  `aws amplifygen3 backend user delete --env production --id <id> --yes`.

No other AC changes: AC-1, AC-2, AC-5 and AC-7 to AC-26 hold as written. The privacy notice
wording that matches AC-4 ("immediately, or within 24 hours if a temporary failure occurs") is
for the PM and legal to add.

## Consequences

**Benefits**
- The erasure is atomic and fully testable against the local Data API. AC-3's "nothing was
  changed" is literally true.
- No failure point leaves erased data with a working account, or a deleted account with
  unreachable data.
- Uses only documented Gen 3 features: the admin API, scoped-mode `amplifygen3:Connect`, an FK
  cascade to `auth."user"`, and RPC grants. It adds no IAM, secrets, Lambda or services. This is a
  good story for the "technical execution on Amplify" criterion.
- The same path serves self-service deletion and operator deletion.

**Costs**

| Item | Use per month | Free limit | Cost |
|---|---|---|---|
| SSR for `/api/account/delete` | < 50 calls, ~1 s each | 5 vCPU-h shared with builds | USD 0 |
| SSR for `/api/account/finish-deletions` | 30 cron calls + abuse ≤ 1 effective run / 10 min | same | USD 0 |
| Data API and auth requests | < 500 | 1 M requests | USD 0 |
| GitHub Actions extra step | 30 × a few seconds | free on public repos | USD 0 |
| **Total** | | | **USD 0** |

**Risks and open work**
- **Lag window.** Up to ~24 hours, the email stays in `auth."user"` (outside AC-24's scan scope)
  and the id stays in the tombstone. This is mitigated by the lock and the sweep, and it is well
  inside the legal 15-business-day deadline.
- **Paused backend.** If the backend is paused because BCU is exhausted, both steps fail cleanly.
  The user sees AC-3's message, and nothing has changed.
- **Unproven assumptions** to prove first in local tests, each [NOT CONFIRMED] or [INFERENCE]
  above:
  - an FK from `private` to `auth."user"` is accepted;
  - `emailOtp` sign-in by a Google-created user;
  - `createServerAdmin().deleteUser` on the local stack cascades the tombstone.
- **Public sweep endpoint** spam costs only SSR milliseconds. If it shows up in metrics, add a
  shared-secret header (an Amplify secret plus a GitHub secret).
- **Documentation follow-up** (architect): `docs/architecture.md`
  - §2: add a second SSR route;
  - §5: scoped `service_role` use;
  - §6: sweep in keep-alive;
  - §9: cost rows above.

  Also `docs/api/rpc.md`: add `delete_my_account`.

### Decisions for Pablo

| # | Question | Recommendation |
|---|---|---|
| A1 | Accept ADR-003 (two-step deletion; server code uses `service_role` through scoped-mode `amplifygen3:Connect`, no new IAM) | Accept |
| A2 | User-facing promise in AC-4 changes from "immediately" to "immediately, or within 24 hours if a temporary failure occurs" (account locked meanwhile) | Accept. It is honest and needed, because no supported mechanism can make the auth step atomic with the database |
