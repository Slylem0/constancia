# Constancia architecture

- Status — proposed 2026-12-07 (accompanies `docs/decisions/ADR-002-arquitectura-constancia.md`). The overview diagram, §5.3 (account deletion), §7.2 (keep-alive) and §9 (cost) were updated on 2026-12-10 to match what is deployed. Other sections still use the original proposal's names (for example `/api/carta`, `latido`, `ver_constancia`), which the code renamed to `/api/letter`, `heartbeat` and `verify_certificate`.
- Date: 2026-12-07
- Platform: new AWS Amplify ("Gen 3"), Basic plan, us-east-1 (ADR-001)

> Sources: each Amplify Gen 3 capability carries its official guide URL (`docs.aws.amazon.com/amplify/latest/userguide/...`), accessed on 2026-12-07.
> **[NOT CONFIRMED]** = does not appear in primary source; it must be tested.
> **[INFERENCE]** = our reasoning.
> Reference Specs: `docs/specs/001` – `007` (in draft). Table names follow those specs.

## 1. Overview

Constancia is a Next.js app hosted on Amplify. It uses **one Amplify backend** (Postgres 17, Auth backed by Better Auth, and a PostgREST-compatible Data API) and a Bedrock integration.
— https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.md

**Enforce integrity in the database.** Writes go through Postgres functions (`/rest/rpc/<nombre>`) that validate every invariant. Triggers block edits and deletes. The Next.js server handles the Bedrock call, which Postgres cannot make.

```mermaid
flowchart LR
  subgraph Clientes["Clients"]
    T["Worker<br/>(mobile, signed in)"]
    W["Client (the person who paid)<br/>(mobile, signed in by code)"]
    V["Verifier<br/>(landlord, no account)"]
  end

  subgraph Amplify["AWS Amplify (Gen 3) · Basic plan · us-east-1"]
    CDN["CDN + managed firewall<br/>static pages: /, /v, /join"]
    SSR["SSR compute (Next.js)<br/>/api/letter, /api/screenshot, /api/account/*"]
    subgraph BE["Amplify backend (1 per app)"]
      AUTH["/auth · Better Auth<br/>email code (OTP)"]
      API["/rest · Data API (PostgREST)<br/>roles anon / authenticated"]
      PG[("PostgreSQL 17<br/>RLS + triggers + functions")]
    end
  end

  BR["Amazon Bedrock<br/>fixed model (Nova Lite)"]
  GH["GitHub Actions (keep-alive.yml)<br/>daily heartbeat + pending deletions"]
  BUD["AWS Budgets<br/>alerts at USD 1 and 5"]

  T -->|HTTPS| CDN
  W -->|HTTPS| CDN
  V -->|scans QR code| CDN
  T -->|SDK: session + RPC| AUTH
  T -->|RPC as authenticated| API
  W -->|RPC as authenticated| API
  V -->|rpc ver_constancia as anon| API
  T -->|POST /api/letter, /api/screenshot, /api/account/delete with token| SSR
  SSR -->|as the user| API
  SSR -->|InvokeModel on the fixed model only| BR
  API --> PG
  AUTH --> PG
  GH -->|rpc heartbeat as anon| API
  GH -->|POST /api/account/finish-deletions| SSR
```

### Components and purpose

| Piece | Why | Source |
|---|---|---|
| Hosting + CDN + Next.js SSR | App and public pages. Official adapter for Next.js 15.5.15+ (recommended 16.2+) | https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.md |
| Managed Postgres 17 + SQL Migrations | Data, immutability and hash | https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.md |
| Data API (PostgREST), `/rest` and `/rest/rpc/<fn>` | Reads governed by RLS and writes through functions | https://docs.aws.amazon.com/amplify/latest/userguide/backend-data-api.md |
| Auth (managed Better Auth), email OTP | Passwordless sign-in for the worker and witness | https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-passwordless.md |
| First-party Bedrock integration | Reference letter or screenshot reading (see §5) | https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-bedrock.md |
| GitHub Actions workflow `.github/workflows/keep-alive.yml` | Daily `heartbeat` call so the Basic backend does not pause after seven idle days, then the sweep that finishes pending auth deletions (§5.3, §7.2). It runs outside AWS, and no Lambda or EventBridge schedule is deployed | `.github/workflows/keep-alive.yml`; pause rule in https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md |
| AWS Budgets | Alerts at USD 1 and USD 5 of actual monthly spend | `scripts/check-ai-config` checks that both thresholds are subscribed |

We omit S3 because we do not store images. We omit Aurora DSQL and SES. Auth sends sign-in emails, and the worker shares invitations over WhatsApp.

## 2. Frontend: Next.js (App Router) with static public pages

**Decision:** Next.js ≥ 16.2, Strict TypeScript, App Router.

| Criterion | Next.js | Astro | SvelteKit |
|---|---|---|---|
| Amplify Gen 3 support | Official adapter; ISR, middleware/proxy and server auth examples written **for Next.js** | Official adapter | Official adapter |
| Official examples of the backend (server session, `next.config.ts`, `createClientFromEnv`) | Yes, specific | Generic | Generic |
| Development speed with agents (Claude, Codex) | Fastest. Next.js has the largest training corpus and dedicated Amplify documentation | Good | Moderate |
| Risk | Larger bundle | Highly interactive app split into islands | Fewer Amplify SDK examples |

Sources: https://docs.aws.amazon.com/amplify/latest/userguide/server-side-rendering-amplify.md ·
https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-server-side.md

**The verifier page is deliberately static.** The CDN serves prerendered HTML for `/v`. The token goes in the **fragment** (`/v#t=<token>`), which never reaches the server or access logs. The browser calls a single function, `rpc/ver_constancia`, as `anon` and recalculates SHA-256 with Web Crypto (spec 006, AC-3).

1. The Basic plan shares SSR compute (5 vCPU-h per month) **with builds**. At the limit, "server-side compute pauses". The CDN continues serving static pages. **[INFERENCE]** We infer this from "Server-side compute pauses" versus "Your website stops serving", which applies only to the CDN. Test this behavior. — https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md
2. Spec 006 (AC-10) requires the page to load even if the backend is paused. A static page meets that requirement at no cost.
3. Browser-side digest verification lets the landlord check the hash independently of our server.
4. The CDN serves HTML on the first request. The Data API is the only source of latency. A sleeping backend wakes up "in seconds" (https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md), so the page shows "Checking…" with a loading skeleton.

Only `/api/letter` uses SSR (a route handler), because it needs AWS credentials for Bedrock. The private area uses client components that call the Data API through `@aws-amplifygen3/backend-client-js`.
— https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.md

### Libraries

| Use | Package | Note |
|---|---|---|
| Backend (auth + data) | `@aws-amplifygen3/backend-client-js` | Official SDK |
| Server-side session (`/api/letter` only) | Unnecessary. The client sends `Authorization: Bearer <token>` from `backend.auth.token()`, and the handler creates the client with `webTokenProvider` | Pattern from https://docs.aws.amazon.com/amplify/latest/userguide/backend-lambda.md |
| Validation | `zod` | Forms, RPC, and model output |
| AI | `ai`, `@ai-sdk/amazon-bedrock`, `@aws-sdk/credential-providers` | The official example of integration |
| Canonical JSON | `canonicalize` (RFC 8785, JCS) | Certificate content |
| QR | `qrcode` | Printable certificate |
| Tests | `vitest`, `@playwright/test` | §7 |

### Repository structure

```
amplify.jsonc                 # app and backend config (committed)
migrations/                   # SQL migrations with 14-digit timestamps (committed)
seed.sql                      # demo data (clearly labeled)
email-templates/              # only if custom SMTP is approved (see ADR-002, D6)
src/app/(publico)/page.tsx    # static landing page
src/app/v/page.tsx            # static verifier (reads #t=)
src/app/join/page.tsx       # accept invitation (reads #i=)
src/app/(app)/...             # private area (client)
src/app/api/carta/route.ts    # only route handler using Bedrock
src/lib/backend.ts            # createClient + generated types
src/lib/db.types.ts           # generado por `aws amplifygen3 local gen-types`
src/lib/canonico.ts           # JCS + SHA-256 (Web Crypto)
src/lib/carta/                # versioned prompt (PDD), Zod schema, fallback template
scripts/check-ai-config       # verifies the Bedrock integration scope and the budget alerts
.github/workflows/            # check.yml (CI) and keep-alive.yml (daily heartbeat + deletion sweep)
tests/unit · tests/db · tests/e2e · tests/evals
docs/specs/004-vectores.json  # hash test vectors (spec 004, AC-4)
```

Neither `.secrets/`, nor `amplify.local.json`, nor `.amplify/` enter the repo.
— https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md

## 3. Data model (SQL migrations)

### 3.1 Entities

```mermaid
erDiagram
  profile ||--o{ link : "worker_id"
  profile ||--o{ link : "witness_id"
  link ||--o| invitation : ""
  link ||--o{ consent : "witness consent"
  link ||--o{ payment : ""
  payment ||--|{ payment_version : "versions (1..n)"
  payment_version ||--o{ confirmation : "max. 1 per role"
  profile ||--o{ certificate : "worker_id"
  certificate }o--o{ link : "witnesses included in the content"
```

- **profile** — an Auth account with a display name. The link determines whether a person is a worker or witness (spec 001).
- **link** — the worker–witness relationship. States are `invited`, `active`, and `inactive`.
- **invitation** (`private` schema) — stores the token hash, expiration, and whether the token was used.
- **payment** — stable payment identity, without amounts.
- **payment_version** — amount, currency, date, method, author, and hash. **Never modified.** A correction creates version n+1. Confirmations for version n do not carry over (spec 003, AC-6).
- **confirmation** — an account’s decision (`confirm` / `unrecognized`) on **a specific version**, with the hash shown to that account. There is one per role and version. Creating a version also records the author’s confirmation (spec 002, AC-1 and spec 003, AC-5).
- **certificate** — frozen aggregate content (canonical JSON text), its digest, expiration, and revocation. This is all the verifier sees.
- **consent** (`private` schema) — stores the notice version, consent type, account and server timestamp.
- **quota_usage** (`private` schema) — daily counters that limit abuse and AI spending.
- **letter** (only if the letter is approved, §6): final text, model and tokens. Reading only for the owner.

The payment status (`declared`, `confirmed`, `disputed`, `superseded`) **is not saved**: it is calculated by view `payment_status` (spec 003).

### 3.2 Base schema

```sql
create schema if not exists private;

create table public.profile (
  user_id    text primary key default auth.uid(),
  name     text not null check (char_length(btrim(name)) between 1 and 80),
  locale     text not null default 'en' check (locale in ('en', 'es-CO')),
  time_zone text not null default 'America/Bogota',
  created_at  timestamptz not null default now()
);

create table public.link (
  id             uuid primary key default gen_random_uuid(),
  worker_id text not null references public.profile(user_id),
  witness_id     text references public.profile(user_id),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40 and display_name !~ '[[:digit:]@]'),
  status         text not null default 'invited' check (status in ('invited','active','inactive')),
  created_at      timestamptz not null default now(),
  accepted_at    timestamptz,
  last_seq     bigint not null default 0,
  last_hash    text   not null default 'GENESIS',
  check (witness_id is null or witness_id <> worker_id),
  check ((status = 'invited') = (witness_id is null and accepted_at is null)),
  check ((witness_id is null) = (accepted_at is null))
);
create index on public.link (worker_id);
create index on public.link (witness_id);

create table private.invitation (
  token_hash  text primary key,
  link_id  uuid not null unique references public.link(id) on delete cascade,
  expires_at   timestamptz not null,
  used_at    timestamptz
);

create table public.payment (
  id          uuid primary key default gen_random_uuid(),
  link_id  uuid not null references public.link(id),
  recorded_at timestamptz not null default now(),
  unique (id, link_id)
);

create table public.payment_version (
  id            uuid primary key default gen_random_uuid(),
  payment_id       uuid not null,
  link_id    uuid not null references public.link(id),
  number        int  not null check (number >= 1),
  seq           bigint not null check (seq > 0),
  amount_minor   bigint not null check (amount_minor > 0),
  currency        text not null check (currency in ('PEN','MXN','COP','CLP','ARS','USD')),
  paid_on    date not null,
  method        text not null check (method in ('cash','wallet','transfer','other')),
  origin        text not null default 'manual' check (origin in ('manual','ai_suggested')),
  author_id      text not null,
  created_at     timestamptz not null default now(),
  prev_hash text not null,
  hash          text not null,
  foreign key (payment_id, link_id) references public.payment(id, link_id),
  unique (payment_id, number),
  unique (link_id, seq),
  unique (link_id, prev_hash)
);

create table public.confirmation (
  id           uuid primary key default gen_random_uuid(),
  version_id   uuid not null references public.payment_version(id),
  signer_id  text not null,
  role          text not null check (role in ('worker','witness')),
  decision     text not null check (decision in ('confirm','unrecognized')),
  seen_hash   text not null,
  created_at    timestamptz not null default now(),
  unique (version_id, role)
);

create table public.certificate (
  id              uuid primary key default gen_random_uuid(),
  worker_id  text not null,
  token_hash      text not null unique,
  content       text not null,
  digest          text not null check (digest ~ '^[0-9a-f]{64}$'),
  issued_at      timestamptz not null default now(),
  expires_at       timestamptz not null,
  revoked_at     timestamptz
);

create table private.quota_usage (
  user_id text not null, action text not null, quota_date date not null, used_count int not null default 0,
  primary key (user_id, action, quota_date)
);

create table private.consent (
  id bigint generated always as identity primary key,
  user_id text not null,
  consent_type text not null check (consent_type in ('signup', 'witness_link')),
  notice_version text not null,
  created_at timestamptz not null default now(),
  link_id uuid references public.link(id),
  check ((consent_type = 'witness_link') = (link_id is not null))
);

create index on public.payment (link_id);
create index on public.certificate (worker_id);
create index on private.consent (link_id);
create index on private.invitation (expires_at) where used_at is null;
```

`gen_random_uuid()` and `sha256()` are native to PostgreSQL 13+ and 11+. `pgcrypto` is unnecessary (spec 004 mentions it as an option).

### 3.3 Version hash and per-link chain (spec 004)

A `BEFORE INSERT` trigger on `payment_version` computes the hash in the database. Every write path, including a future function with a bug, must store a hash with the version.

**Canonical serialization.** Use RFC 8785 JSON (JCS) **restricted to string values** with keys in a fixed order, sorted in code. Strings avoid numeric canonicalization and let SQL (`to_json(text)::text` escapes as JSON) and TypeScript (`canonicalize`) produce exactly the same text. The [payment version test vectors](../tests/db/core.test.ts) check both implementations against fixed COP digests.

```text
{"amount_minor":"45000","author_id":"worker","created_at":"2027-01-09T23:00:00.000000Z",
 "currency":"COP","method":"cash","number":"1","paid_on":"2027-01-09",
 "payment_id":"…","prev_hash":"GENESIS","v":"constancia/payment_version/1"}
hash = hex(sha256(utf8(payload)))
```

A null `payment_version.reference` uses the v1 bytes above, including for existing rows.
For a stored ending, insert `"reference":"4821"` (using the actual ending) between
`prev_hash` and `v`, and set `v` to `constancia/payment_version/2`. Only the stored
value selects the format. A correction can switch formats while retaining the previous
hash in the same chain. See [spec 013](specs/013-payment-reference.md) for fixed vectors.

- `created_at` is formatted in UTC with microseconds: `to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`.

**Concurrency (spec 004, AC-8).** The trigger uses `select … from link where id = new.link_id for update`, reads `last_seq` and `last_hash`, assigns `seq = last_seq + 1` and `prev_hash = last_hash`, calculates `hash`, and updates the link. The row lock serializes writes to the same link. `unique (link_id, seq)` and `unique (link_id, prev_hash)` protect that invariant even if the trigger is bypassed.

**Immutability (spec 004, AC-1 and AC-2):**
- `authenticated` and `anon` **have no grant** of `insert/update/delete` on these tables.
- A `BEFORE UPDATE OR DELETE` trigger on `payment`, `payment_version` and `confirmation` always raises an exception. On `certificate`, it raises an exception except for the transition `revoked_at: null → now()`.
- Triggers also run for the table owner, `amplify_admin`. That role can disable them (`alter table … disable trigger`), a **stated limit**. Chain verification and especially the printed digest help detect tampering.

**Verification.** `private.verify_chain(link_id)` recalculates each hash in order. It returns `status` (`intact` or `broken`), `seq` (count checked or first broken sequence), and `invalid_confirmations` (confirmation IDs whose `seen_hash` fails verification).

### 3.4 What the hash contributes

*Unforged* (Builder Center, 02/10/2026) already published a hash-chained ledger with KMS-signed receipts (`docs/product/ideation/r2-originalidad-c.md`). Constancia uses the chain for three specific purposes.

1. **Binds both confirmations to the same bytes.** Each confirmation stores `seen_hash`. Changing the amount changes the hash, so the earlier confirmation no longer applies. This implements the Codex critique’s requirement for "two confirmations tied to an immutable version."
2. **Detects silent edits** below the application layer, for example by a privileged role that disables a trigger. Verification identifies the exact version.
3. **The certificate digest is the external anchor.** The landlord has a printed copy (specs 005 and 006). If someone rewrites the database and recomputes the chain, the content the system serves no longer matches the paper code. Describe it in the README as **evidence of tampering relative to copies already delivered**. Avoid claims that the system is "unchangeable."

Constancia’s distinctive feature is the **protocol**: both parties confirm each version, a history spanning several months becomes a certificate, disclosures are selective, and the verifier page explains what the certificate does not establish.

### 3.5 Certificate content and digest (spec 005)

Issuance without SSR:
1. The client calls `rpc/prepare_certificate(from_date, to_date, link_ids[], validity_days)`. It returns `jsonb` aggregates with each month’s count of confirmed payments and totals by currency, witnesses with display names and registration dates, and counts of reported and disputed payments.
2. The client serializes it with JCS and calculates the SHA-256 with Web Crypto.
3. The client calls `rpc/issue_certificate(…, content text, digest text)`. The function **recalculates the aggregates** and requires `content::jsonb = aggregates` and `encode(sha256(convert_to(content,'UTF8')),'hex') = digest`. It then generates the token (2 × `gen_random_uuid()` in base64url, more than 240 random bits), saves only its hash and returns the token **once**.

The database accepts content only if it matches the aggregates it calculates, preventing inflated totals. It also independently recalculates the digest over the content bytes. The content excludes email addresses, internal IDs, and individual payments (spec 005, AC-9).

## 4. Permissions: Grants, RLS and Functions

Baseline from the guide. Enable RLS on every table, grant nothing by default, use `(select auth.uid())` in policies and `text` owner columns, and use `security_invoker` views. `security definer` functions use `set search_path = ''`, check `auth.uid()`, and return only data the caller is allowed to see.
— https://docs.aws.amazon.com/amplify/latest/userguide/backend-rls.md

**Chosen pattern.** Tables permit only **reads**, governed by RLS. **All writes** go through `security definer` functions in `public` (exposed at `/rest/rpc/<function_name>`), with `execute` granted only to roles that need it. Each invariant, such as no self-witnessing, current version, displayed hash, and quotas, has one implementation and test location. This applies the guide’s "Public counts over private rows" pattern to writes.
— https://docs.aws.amazon.com/amplify/latest/userguide/backend-data-api-rpc.md

Helper (in `private`, to avoid policy recursion): `private.my_links() returns setof uuid` returns the links where `worker_id = auth.uid()` or `witness_id = auth.uid()`.

### 4.1 Read access matrix (RLS)

| Table or view | Worker (authenticated) | Witness (authenticated) | Verifier (`anon`) |
|---|---|---|---|
| `profile` | Own profile and witnesses’ profiles (`user_id`, `name` and `created_at`) | Own profile and linked workers’ profiles (same columns) | None (no grant) |
| `link` | Where `worker_id = uid` | Where `witness_id = uid` | Nothing. |
| `payment`, `payment_version`, `confirmation` | For `link_id in my_links()` | Same (only their links; spec 001 AC-7) | Nothing (spec 006 AC-8) |
| `payment_status` (view, `security_invoker = true`) | Same as above | Same as above | None |
| `certificate` | Yours (`worker_id = uid`) | Nothing. | **Nothing direct**: only `rpc/verify_certificate(token)` |
| `private.*` | Not exposed by Data API | Not exposed | Not exposed |

Example of policy:

```sql
create policy payment_version_select on public.payment_version for select to authenticated
  using (link_id in (select private.my_links()));
grant select on public.payment_version to authenticated;
```

### 4.2 RPCs

The [core RPC contract](api/rpc.md) lists parameter defaults, response shapes and errors. Certificate RPCs are planned for specs 005 and 006.

| `public` function | Grant `execute` to | Checks |
|---|---|---|
| `create_profile(name, data_consent, is_adult, notice_version, locale, time_zone)` | authenticated | One profile per account and explicit consent |
| `my_profile()` / `update_profile(name, locale, time_zone)` | authenticated | The caller’s profile and settings |
| `invite_witness(display_name)` → token | authenticated | Quota: 5 invitations/day, max. 10 non-inactive links |
| `preview_invitation(token)` | authenticated | Live token and a verified account distinct from the worker |
| `accept_invitation(token, notice_version)` | authenticated | Same checks as preview, plus a profile and the notice version accepted by the witness |
| `leave_link(link_id)` | authenticated | Only the witness; link to `inactive` (spec 001 AC-8) |
| `record_payment(link_id, amount_minor, currency, paid_on, method, origin)` | authenticated | Active link; the caller is the worker; date ≤ today in the profile time zone; quota of 60 versions per Bogotá calendar day; insert version 1 and author's confirmation (spec 002) |
| `correct_payment(payment_id, current_hash, amount_minor, currency, paid_on, method, origin)` | authenticated | The caller is one of the parties and the link is active; `current_hash` matches the current version (AC-9); inserts the n+1 version and the confirmation of its author (spec 003 AC-5 and AC-11) |
| `respond_to_version(version_id, seen_hash, decision)` | authenticated | The caller is the **other** party; the version is the current version; `seen_hash = hash` (spec 003 AC-2, 3, 4, 8 and 9) |
| `prepare_certificate(…)` / `issue_certificate(…)` / `revoke_certificate(id)` | authenticated | Only the owner; period ≤ 12 months; at least one confirmed payment (spec 005) |
| `verify_certificate(token)` | **anon**, authenticated | `sha256(token)`; if it does not exist or is malformed, it returns the same generic response; if it is expired or revoked, only the date; if it is valid, `content`, `digest`, dates and `chain_intact` of the links included (spec 006) |
| `heartbeat()` | anon | Returns `now()`. The GitHub Actions keep-alive calls it daily (§7.2) |
| `delete_my_account()` | authenticated | Step 1 of the two-step account deletion: erases application data in one transaction and locks the account (§5.3, ADR-003) |
| `pending_auth_deletions()` | service_role only | Returns up to 20 locked accounts whose auth user still exists; throttled to one effective run per 10 minutes (§5.3) |
| `operator_delete_account(user_id)` | service_role only | The same erasure for an emailed request, run by the operator (§5.3) |

Useful limits. Queries time out after **3 s** as `anon` and **8 s** as `authenticated`. A read returns up to 1,000 rows.
— https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.md

**Automated audit.** `aws amplifygen3 local db lint --schema public,private --fail-on error` in CI, and `aws amplifygen3 db lint --env preview --fail-on error` after deployment. This detects tables without RLS, views without `security_invoker` and functions without `search_path`.
— https://docs.aws.amazon.com/amplify/latest/userguide/backend-local-database.md

## 5. Flows

### 5.1 Witness sign-in by email code from a WhatsApp link

```mermaid
sequenceDiagram
  participant T as Worker
  participant WA as WhatsApp
  participant W as Witness (mobile)
  participant A as /auth (Better Auth)
  participant R as /rest/rpc
  T->>R: invitar_testigo("Sra. Patricia")
  R-->>T: token (once)
  T->>WA: Share https://app/join#i=<token>
  WA->>W: opens the link (in-app browser)
  W->>W: "Marisol is asking you to confirm your payments to her. This is not a contract."
  W->>A: emailOtp.sendVerificationOtp(correo)
  A-->>W: email with a 6-digit code
  W->>A: signIn.emailOtp(email, code) → creates the account and verifies the email
  W->>R: crear_perfil(nombre) · aceptar_invitacion(token)
  Note over T,W: For each payment: T logs it → shares /confirm#p=<payment_id> → W taps "Confirm"
  W->>R: responder_version(version_id, hash_visto, 'confirma')
```

- **Prefer an email code (OTP) to a magic link.** A magic link opens the browser used for email, which is often different from the in-app WhatsApp browser that the witness started in. A code keeps the session in the same tab. Keep the magic link available as an alternative. — https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-passwordless.md
- **Configuration** (`amplify.jsonc`, environments `preview` and `production`):

  ```jsonc
  "backend": { "auth": {
    "appName": "Constancia",
    "emailAndPassword": { "enabled": false },
    "plugins": {
      "emailOtp":  { "enabled": true, "expiresIn": 600, "otpLength": 6 },
      "magicLink": { "enabled": true, "expiresIn": 900 }
    }
  } }
  ```

 **[NOT CONFIRMED]** If local tests can obtain tokens without password. The guide creates local users with password (`local backend user create`). If necessary, the password is activated **only** in the root (local) block and `env.production.backend.auth` it is disabled. — https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth.md
- **Verified email.** The first login by code checks the email address. This answers the open question of spec 001: the Basic plan does send Auth emails, from a shared sender. Emails are sent in Spanish if the template exists or through `X-AmplifyGen3-Locale: es`. — https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-email.md
- **Two taps per payment.** The signed-in witness opens the link, sees "S/ 450 · Sat, Jan 9 · Cash," and taps "Confirm." For multiple pending payments, "Confirm all 4" makes four calls, each with its own `hash_visto`.

**Anti-abuse**

| Risk | Control | Where |
|---|---|---|
| Self-witnessing | `testigo_id <> trabajadora_id`, different and verified email address | `check` + `aceptar_invitacion` |
| Guessing or reusing invitations | Token ≥ 128 bits which is stored only as a hash; single use; expires 7 days | `private.invitacion` |
| Guessing certificate tokens | Token of ≥ 240 bits in the fragment. Identical response for nonexistent and malformed tokens | `ver_constancia` |
| Email bombing | Built-in limits of 5 emails per address per minute, 100 per minute per client, and ~100 per day per account (shared sender) | Auth (quotas in the guide) |
| Write volume | Daily per-user quotas in `private.uso_cuota` (5 invitations, 60 versions, 5 certificates, 3 letters) | Functions |
| Inflated certificate totals | Database recalculates and compares the aggregates (§3.5) | `emitir_constancia` |
| Collusion (false witness) | Cannot be prevented. Limit risk and disclose it with each witness’s display name and registration date, and the "What this does not mean" box (spec 006 AC-2) | Content + UI |
| Bulk accounts | `authenticated` = anyone with an account. No policy relies only on the role; all require belonging to the link | RLS |

The Basic plan **has no firewall rate-limiting rules**. Pro includes them. Enforce the quotas in Postgres.
— https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md ·
https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.md

### 5.2 Verifier

`/v#t=<token>` → HTML from the CDN → `rpc/ver_constancia(token)` as `anon` → the browser calculates the SHA-256 of `contenido` and compares it to `digest` (green or red) → the visitor enters the short code from the printed copy → "Matches the printed copy". States: valid, expired, revoked, not found and **service on pause** (any network error, 5xx or timeout > 8 s; spec 006 AC-10).

### 5.3 Account deletion in two steps (ADR-003, spec 009)

Postgres cannot delete a managed auth user: `auth."user"` is read-only to SQL and migrations. Amplify deletes users only through the CLI or `createServerAdmin().deleteUser` in server code. One transaction therefore cannot cover both the application data and the sign-in account, and deletion runs in two steps.
— https://docs.aws.amazon.com/amplify/latest/userguide/backend-users.html

1. **Database step, one transaction.** After a fresh email code, the `/api/account/delete` route calls `delete_my_account()` as the user. `private.erase_account` erases or anonymizes the application data, writes a deletion record with a random id (no account id) and inserts a tombstone row in `private.erased_account`. The tombstone holds only the auth id and has a foreign key to `auth."user"` with `on delete cascade`. Every RPC passes through `private.require_user()`, which rejects a tombstoned account with `account_deleted`, so the account is locked from this point. If the transaction fails, nothing changed.
2. **Auth step.** The same route calls `deleteUser` on the auth admin API. That removes the user, sessions and sign-in accounts, and the cascade deletes the tombstone. If this call fails (503, throttling, paused backend), the route revokes sessions on a best-effort basis and still returns success, because the data is already gone and the account is locked.
3. **Sweep.** `POST /api/account/finish-deletions` calls `pending_auth_deletions()` with a service-role client and retries `deleteUser` for up to 20 tombstoned ids. It is idempotent, returns only a count, and the database throttle allows one effective run per 10 minutes. The GitHub Actions keep-alive calls it once a day (§7.2), so the worst-case lag of the auth step is about 24 hours. The usual case is immediate.

| Failure point | State left | Recovery |
|---|---|---|
| Wrong or expired code | Unchanged | Retry |
| Database step fails | Unchanged (rolled back) | Retry |
| Database step commits, response lost | Data erased, tombstone present, account locked | Retry returns `already_deleted` and continues to step 2, or the sweep |
| `deleteUser` fails | Data erased, auth row and tombstone remain, account locked | Sweep on the next delete request or the daily run |

Surviving payment chains still verify because they hash author roles, not account ids. The one-person erasure path for emailed requests is `operator_delete_account(user_id)`, restricted to `service_role`, followed by the same sweep.

## 6. Bedrock: what it does and how much it can spend

### 6.1 Proposed use: reference letter from an issued certificate

`POST /api/carta { constancia_id }` (route handler, the only SSR with logic):

1. Read the user token (`Authorization: Bearer`) and create the client **as that user**. RLS allows access only to their own certificate.
2. `rpc/consumir_cuota('carta')`: 3 per user per day, and a global cap of 100 per day (user `*`). If exceeded, return 429 and do not call the model.
3. Use the certificate’s **frozen** `contenido`, which is already shared with third parties, and its short code. Never use individual payments or s.
4. `generateObject` (AI SDK) with a zod schema. The model **does not write figures**: writes text with placeholders (`{{meses}}`, `{{pagos_confirmados}}`, `{{testigos}}`, `{{periodo}}`, `{{codigo}}`...) and the code replaces them with the real values.

   ```ts
   const Carta = z.object({
     asunto: z.string().max(120),
     parrafos: z.array(z.string().max(600)).min(2).max(4),
     cierre: z.string().max(200),
   });
   // Reject text containing digits (/\d/), unknown placeholders, or
   // placeholders for undisclosed data. Retry once, then use the deterministic template.
   ```
5. Use `maxOutputTokens: 700`, `temperature: 0.3`, and a 10-second timeout. Version the prompt in `src/lib/carta/prompt.v1.md` (PDD).
6. Store the result in `public.carta` (`constancia_id`, final text, model, and input and output token counts) to avoid regenerating it and to measure actual cost.
7. **Degraded mode:** if `AI_ENABLED=false`, the quota has run out or the model has failed, a deterministic template with the same markers is used. The function is never left unanswered.

Integration: `aws amplifygen3 integration connect bedrock --name constancia-ia --app constancia
--arn arn:aws:bedrock:us-east-1::foundation-model/amazon.nova-lite-v1:0 --env preview --env production`. Amplify injects `BEDROCK_REGION` and `BEDROCK_MODEL_ID` and grants `bedrock:InvokeModel*` **only on that model**. First invoke the model once manually.
— https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-bedrock.md

**[INFERENCE]** The AI SDK’s `generateObject` with Nova uses *tool use* in the Converse API. Verify this in the first spike. If it fails, use `generateText` + JSON + `zod.parse`.
— https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-object

**Conflict with specs.** Spec 007 proposes a different AI use, reading a Yape screenshot. The architecture supports both options with the same controls (route handler, fixed model, Postgres quota, and budget). Nova Lite accepts images **[NOT CONFIRMED: cost per image]**. We recommend implementing **only one**. ADR-002 records the choice under D4.

### 6.2 Limits and cost

| Control | Value |
|---|---|
| Model | One fixed model: Amazon Nova Lite (Nova Micro as a cheaper alternative, text only) |
| Tokens | ~1 200 input and ≤ 700 output per letter |
| Daily quota | 3 per user and day, 100 per day in total, saved in Postgres |
| Switch | Variable `AI_ENABLED` by environment (`aws amplifygen3 var set`) |
| Budget | AWS Budget monthly with alerts at USD 1 and USD 5 (free) |
| Cost per letter | 1.2 × 0.00006 + 0.7 × 0.00024 ≈ **USD 0.00024** (ADR-001 on-demand prices) |
| Worst case per month | 100/day × 31 = 3,100 letters ≈ **USD 0.75** |

## 7. Reliability during judging (through February 28, 2027)

### 7.1 Basic plan risks (guideline)

| Risk | What's going on? | Source |
|---|---|---|
| 7 days of inactivity | The backend pauses. **A request does not resume it** | https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md |
| 100 BCU-h/month exhausted | Pause; `backend resume` not working until day 1 (UTC) | idem + pricing.md |
| 5 vCPU-h/month exhausted (SSR + buildings) | Pause the SSR and lock the builds | https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md |
| 1 M requests or 100 GB CDN | The site is no longer served | idem |
| Each pushed Git branch creates its own backend branch (max. 10 per account) and a build | Consumes compute and branch capacity | https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.md |
| Auth email | ~100 per day per account with shared sender | https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-email.md |

### 7.2 Mitigation

1. **Daily heartbeat (keep-alive), as built.** The scheduled GitHub Actions workflow `.github/workflows/keep-alive.yml` runs at 12:17 UTC every day (and on manual dispatch). It has two steps:
   - `POST <backend>/rest/rpc/heartbeat` as `anon` with the publishable key, both read from repository variables. The job requires a 2xx response containing a JSON timestamp.
   - Even after heartbeat failure, call `POST <app>/api/account/finish-deletions`, which finishes pending auth-user deletions (§5.3).

   The workflow has `contents: read` permission only and holds no AWS credentials. The repository defines no Lambda, EventBridge Scheduler, SAM template or CloudWatch alarm for it. This replaces the Lambda canary of the 2026-12-07 proposal, which was not built.

   **[NOT CONFIRMED]** Whether an `anon` request counts as "used" for the seven-day timer. It has not been checked against `Last used` in `aws amplifygen3 app get`, and a real pause and resume has not been exercised. A failing run appears in the GitHub Actions history; no AWS-side alert is defined in the repository.
2. **Redundancy.** There is none today. GitHub disables scheduled workflows after 60 days without repository activity (public repositories; not re-checked for private ones). January 15 to February 28 is 44 days. **[INFERENCE]** The Monday manual check below covers this gap.
3. **BCU budget.** The heartbeat wakes the backend for about 5–6 min each day, at most ≈ 3 BCU-h/month. The rest depends on traffic. **[NOT CONFIRMED]** The minimum capacity of an awake backend. At 1 BCU, each isolated visit costs ≤ ~8 minutes. We expect 10–60 BCU-h/month during judging. To stay below 100, develop against the **local** backend (no BCU usage), reserve `preview` for predeployment tests, and avoid Git branches with backends.
4. **Measured deployments.** Keep automatic Git branch deployments disconnected. Use `aws amplifygen3 deploy` for preview and `--env production` with human confirmation, as required by the skill. **Freeze `production` on January 15**, except for critical fixes. Measure vCPU-h per build at first deployment.
5. **Manual check** every Monday through February 28 (5 min):
   ```bash
   aws amplifygen3 app get --app constancia          # estado READY, BCU-hours this month, Last used
   aws amplifygen3 db lint --env production --level error
   # if paused (and not because BCU quota is exhausted):
   aws amplifygen3 backend resume --app constancia
   ```
   The guard also looks at the plan usage page (https://console.aws.amazon.com/amplifygen3/plan/usage).
6. **Alarms** (candidates; none is defined in the repository, and all would fit within 10 free CloudWatch alarms):
   - `Backend5xxErrors > 0` for 5 minutes (official example);
   - `BackendThrottledCount > 0`;
   - a peak of `AuthFailureCount`. — https://docs.aws.amazon.com/amplify/latest/userguide/monitoring-with-cloudwatch.md
7. **Logs:** log access sampling and 14-day retention to avoid 5 GB. — https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md

### 7.3 User experience in degraded mode

| Failed | Landing `/` | Verifier `/v` | Private area | Letter |
|---|---|---|---|---|
| Backend paused or slow to wake | Normal (static) | "The service is paused. Try again in a few minutes." (spec 006 AC-10) | Maintenance banner. Reads and writes unavailable | Unavailable |
| SSR paused (vCPU exhausted) | Normal **[INFERENCE]** | Normal (does not use SSR) | Normal (client + Data API) | Not available (the UI hides it if `/api/letter` gives 5xx) |
| Bedrock fails or hits the cap | Normal | Normal | Normal | Deterministic template |
| CDN quota exhausted | Down (no mitigation in Basic) | Down | Down | Down |

Option for improvement (decision D3 of ADR-002): **sign certificate content with Ed25519** (key as Amplify secret, `aws amplifygen3 var set CERT_SIGNING_KEY --secret`) and include content and signature in the QR fragment. This lets the verifier can show "valid signature; live record not available" even if the backend is paused, and a third party can verify independently of our database. Spec 004 leaves it out; it is not in the base plan.
— https://docs.aws.amazon.com/amplify/latest/userguide/environment-variables.md

## 8. Test strategy

Use a test pyramid from fast tests to slow tests. Run database tests **against the local Amplify backend** (Docker), where `auth.uid()`, roles `anon` and `authenticated`, and the Data API are available. The guide calls for testing policies through the Data API because `amplify_admin` bypasses RLS.
— https://docs.aws.amazon.com/amplify/latest/userguide/backend-local-database.md

| Layer | Coverage | Tool | Requires |
|---|---|---|---|
| Unit | JCS + SHA-256 against `004-vectores.json`, zod schemas, a pure function mirroring certificate aggregates, short code, letter validation (digits or placeholders), and derived states | Vitest | None |
| DB (SQL) | Immutability triggers (also as `amplify_admin`), SQL hashes matching the vectors, a linear chain with concurrent inserts, and `verificar_cadena` after breaking a row (disable the trigger in the test database) | Vitest + `aws amplifygen3 local db query --output json` | Local backend |
| DB (RLS / RPC) | Every security AC: users A, B, and anonymous through the SDK and Data API. T cannot witness for herself, W1 cannot see T2, and `anon` can only see `ver_constancia` | Vitest + SDK, `hpk_v1.local` key, users created with `local backend user create` | Local backend |
| Security lint | Activated RLS, views `security_invoker`, `search_path` fixed | `aws amplifygen3 local db lint --schema public,private --fail-on error` | Local backend |
| Types | `db.types.ts` matches migrations | `local gen-types` + `git diff --exit-code` | Local backend |
| E2E | Full flow in two browser contexts: invite → Mailpit code → accept → register → "Does not match" → correct → confirm → emit → `/v` green → paper code; 360 px viewport; fallen backend → pause message (network locked with Playwright) | Playwright | `aws amplifygen3 local run` |
| Evals IA | Letter: 10 synthetic records, without invented digits and with valid markers | Vitest (`tests/evals`), with a real model and on demand | Credentials of AWS |
| Post-deploy smoke test | `/`, green demo at `/v`, `rpc/heartbeat`, remote `db lint` | Node script | Preview or production URL |

### 8.1 Proposed scripts (`package.json`)

```jsonc
{
  "scripts": {
    "dev": "aws amplifygen3 local run",
    "lint": "eslint . --max-warnings 0",
    "typecheck": "tsc --noEmit",
    "test:unit": "vitest run --project unit",
    "db:reset": "aws amplifygen3 local reset --yes --seed",
    "db:lint": "aws amplifygen3 local db lint --schema public,private --fail-on error",
    "db:types": "aws amplifygen3 local gen-types --output-file src/lib/db.types.ts",
    "test:db": "vitest run --project db",
    "test:e2e": "playwright test",
    "test:evals": "vitest run --project evals",
    "smoke": "node scripts/smoke.mjs",
    "check": "npm run lint && npm run typecheck && npm run test:unit",
    "check:full": "npm run check && npm run db:lint && npm run test:db && npm run test:e2e"
  }
}
```

- `npm run check` does not need Docker: it is the gate of **all** delivery (AGENTS.md, rule 5).
- `npm run check:full` is mandatory when a delivery touches `migrations/`, SQL functions, `src/app/api/` or auth flows. Before you have to have the local backend running (`npm run dev`). Tests `db` fail with a clear message if they do not find it (read `local.endpoint` of `amplify.local.json`).
- **CI** (GitHub Actions, `ubuntu-latest` with Docker). Install Node 22 and the latest AWS CLI. Run `npm ci` and `npm run check`, start the local backend in the background, and run `npm run check:full`. `local` commands require no AWS credentials. **[NOT CONFIRMED]** Whether `local run` can start only the backend without the development server. If it cannot, reuse that server for E2E.

## 9. Estimated monthly costs

Assumptions for judging month: ~5,000 page views, ~300 sessions that reach the backend, ~300 letters, < 50 MB of data, and one daily heartbeat. Prices as of 2026-12-07.

| Service | Estimated use | Free limit | Cost/month |
|---|---|---|---|
| Amplify Basic: CDN | < 50,000 requests, < 2 GB | 1 M requests, 100 GB | USD 0 |
| Amplify Basic: SSR + builds computation | Only `/api/letter` + ~15 builds **[NOT CONFIRMED: vCPU per build]** | 5 vCPU-h, 400 GB-h | USD 0 (no overage possible) |
| Amplify Basic: backend (Postgres, Auth, Data API) | 10–60 BCU-h (includes ~3 BCU-h for the heartbeat) | 100 BCU-h per backend | USD 0 |
| Amplify Basic: Database storage | < 0.1 GB | 2 GB-month per account, 1 GiB per branch | USD 0 |
| Auth mail (shared sender) | < 30/day | ~100/day per account | USD 0 |
| Amazon Bedrock, Nova Lite | 300 letters → 0.36 M tokens input and 0.2 M output | No free tier | **$0.07** (letter worst case at the 100-per-day application cap: $0.75) |
| Amazon Bedrock, Nova Lite, screenshot reading (spec 007) | Not estimated. Output is capped at 128 tokens; input is the image, whose token count has not been measured. Each call logs its token counts. Calls draw on the same 100-per-day global cap as letters, plus 10 per user per day | No free tier | Not estimated. The USD 0.07 and USD 0.75 figures above cover letters only |
| AWS Lambda, EventBridge Scheduler, SNS | Not used. The keep-alive is the GitHub Actions workflow in §7.2 | n/a | USD 0 |
| CloudWatch: logs and metrics | Default Amplify metrics. No custom alarm is defined | 5 GB, 10 alarms | USD 0 |
| AWS Budgets | 2 budgets with alerts | Monitoring and notifications are free | USD 0 |
| GitHub Actions | CI + one short daily run | Free Actions allowance of the repository's plan (not measured) | USD 0 |
| **Total (letters; screenshot reading not included)** | | | **$0.07/month estimated; letter worst case ≈ USD 0.75** |

Sources: https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md ·
https://aws.amazon.com/cloudwatch/pricing/ · https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/ ·
prices for Bedrock in ADR-001.

**For the article:** "Letters cost an estimated 7 cents a month at 300 letters. Hosting, database, sign-in and API fit within Amplify’s free plan, which cannot charge overage fees. Bedrock is the only metered line, at about 0.02 cents per letter. Screenshot reading is also metered and its cost has not been measured."

Scaling **[INFERENCE]**. Above 100 BCU-h per month (several hundred daily active users), the next step is Pro (USD 20/month, 300 BCU-h, firewall rate limits, and seven-day point-in-time recovery).
