# ADR-002: Constancia architecture on the new Amplify (Gen 3) Basic plan

- Status: Accepted (Pablo, 2026-12-07)
- Date: 2026-12-07

> It depends on ADR-001 (platform), which is not yet accepted. Detailed design is in `docs/architecture.md`; this ADR collects **what is decided and why**. Gen 3 capabilities are cited from the official guide, consulted on 2026-12-07.
> **[NOT CONFIRMED]** = is not in a primary source. **[INFERENCE]** = our reasoning.

## Context

We chose **Constancia**, a record of cash payments confirmed by a worker and an employer acting as witness. A third party can check the resulting QR certificate without an account (`docs/product/ideation/r1-pm.md`). Settle the architecture before approving draft specs 001–007. Two critiques shape the design.

- **Codex (`r3-codex.md`).** A green QR result conflates integrity, identity, and acceptance. A hash chain without an external anchor can be recalculated, and two accounts can collude. Bind both confirmations to one **immutable version**, create a new version for corrections and require both confirmations again, and include a digest in the certificate already delivered.
- **Originality (`r2-originalidad-c.md`).** *Unforged* already demonstrated a hash-chained ledger with KMS-signed receipts on Builder Center. A hash chain alone cannot be our technical "wow."

ADR-001 sets the constraints: Basic costs USD 0 with no overage, the backend pauses after seven days of inactivity, monthly quotas are 100 BCU-h and 5 vCPU-h (shared with builds), firewall rate limits are unavailable, and AWS bills Bedrock separately.

Gen 3 capabilities supported by this ADR (primary sources):

| Capability | Source |
|---|---|
| Backend = Postgres 17 + Auth (managed Better Auth) + Data API compatible with PostgREST; tables and RLS in SQL migrations; SDK `@aws-amplifygen3/backend-client-js` | https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.md |
| Roles `anon` and `authenticated`; `auth.uid()` (`text`), `auth.email()`, `auth.jwt()`; functions in `/rest/rpc/<nombre>`; only the `public` schema is exposed. GraphQL and real-time subscriptions are unavailable | https://docs.aws.amazon.com/amplify/latest/userguide/backend-data-api.md |
| Patterns of RLS, `security definer` with `search_path = ''`, views `security_invoker`, `db lint` | https://docs.aws.amazon.com/amplify/latest/userguide/backend-rls.md |
| Sign-in with a magic link and email code (`plugins.magicLink`, `plugins.emailOtp`) | https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-passwordless.md |
| Shared sender: ~100 Auth emails per day per account and region; templates in Spanish | https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-email.md |
| Quotas: 5 emails per address per minute; query timeout of 3 s for `anon` and 8 s for `authenticated`; 500 requests/min per branch | https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.md |
| Local backend in Docker, `local db lint`, `local gen-types`, Mailpit, key `hpk_v1.local`; RLS is tested by Data API | https://docs.aws.amazon.com/amplify/latest/userguide/backend-local-database.md |
| Next.js adapter (15.5.15+, recommended 16.2+), ISR and middleware | https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.md |
| Bedrock: fixed model, `BEDROCK_MODEL_ID`, permissions only on that model, example with the AI SDK | https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-bedrock.md |
| Lambda scheduled through EventBridge Scheduler to call the backend | https://docs.aws.amazon.com/amplify/latest/userguide/backend-lambda-schedule.md |
| Pause (7 days or BCU exhausted), `backend resume`, `Last used` | https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md |
| Metrics `AWS/AmplifyGen3` (`Backend5xxErrors`, `BackendThrottledCount`...) and alarms | https://docs.aws.amazon.com/amplify/latest/userguide/monitoring-with-cloudwatch.md |
| Basic plan, pause behavior for each quota, and separate Bedrock and CloudWatch billing | https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md |

## Options

### A. Frontend
1. **Next.js (App Router) with a static verifier.** Amplify Gen 3’s server auth and backend documentation targets Next.js, and agents know it best. The bundle is heavier.
2. **Astro.** Its static-first approach suits the verifier. The private area is highly interactive and the SDK has fewer examples for Astro.
3. **SvelteKit.** Lightweight, with a smaller training corpus and fewer official examples.

### B. Verification
1. **SSR by token** (`/c/<token>`). A clean link with Open Graph metadata. Consumes vCPU-h shared with builds, fails if SSR pauses, and puts the token in access logs.
2. **Static page + token in fragment** (`/v#t=<token>`) + `anon` RPC + SHA-256 in the browser. The CDN serves the page even if SSR or the backend pauses (spec 006 AC-10). The token stays out of logs and the landlord’s browser computes the hash. The link has a `#` and no rich preview.

### C. Writes and integrity
1. **Direct inserts through the Data API with policies `with check`** — against: the invariants (current version, displayed hash, other party, quotas) are divided among policies difficult to read.
2. **Next.js route handlers with `service_role`.** Uses SSR compute, requires full-access IAM, and makes integrity depend on application code.
3. **Postgres `security definer` functions (RPC) with immutability and hash triggers.** Each invariant lives in one place in the database, with no SSR usage. Meets AC-2 in spec 004 (the database rejects UPDATE and DELETE). This adds SQL to review, mitigated with `db lint` and Data API tests.

### D. Witness access
1. Password — adds friction and can be forgotten.
2. Magic link — on mobile, email links can open in a different browser from WhatsApp’s in-app browser.
3. **Six-digit email code (OTP)**, with a magic link as an alternative. The session stays in the same tab.
4. Passkeys — well supported, but difficult to explain to an employer in 10 seconds. Defer them.

## Decision

1. **Frontend.** Next.js ≥ 16.2 (App Router, strict TypeScript) on Amplify Gen 3, us-east-1. Serve the landing page, `/v` (verifier), and `/unirse` statically. The private area uses client components with the SDK. Use SSR in **one route handler**, `/api/carta` (Bedrock). (A1 + B2)
2. **Data:** Postgres with tables `perfil`, `vinculo`, `private.invitacion`, `pago`, `version_pago`, `confirmacion`, `constancia` and `private.uso_cuota`, plus view `estado_pago` (`security_invoker`). Derive states at read time. Full schema in `docs/architecture.md` §3.
3. **Writes.** Only through `security definer` functions in `public` (RPC), with `execute` granted by role. Tables permit reads through RLS. (C3)
4. **Hash.** A `BEFORE INSERT` trigger on `version_pago` computes SHA-256 over RFC 8785 JSON **with all values as strings**, with identical text in SQL and TypeScript. Chain hashes by link, starting with `GENESIS`. Serialize chain updates by locking the link row and enforcing `unique (vinculo_id, seq)` and `unique (vinculo_id, hash_anterior)`. `sha256()` and `gen_random_uuid()` are native, so `pgcrypto` is unnecessary.
5. **Certificate.** Store frozen aggregates as JCS text. The database **recalculates the aggregates and digest** before accepting them, preventing inflated totals. Use a token of ≥ 240 bits and retain only its hash. The verifier (`anon`) can only call `ver_constancia(token)`.
6. **Hash guarantees and messaging.** The hash binds both confirmations to the same bytes and detects silent edits. The **printed digest in the landlord’s hands** is the external anchor. Avoid claims of being "immutable" or using "blockchain." Cite *Unforged* and describe our distinguishing features: confirmation by both parties for each version and selective disclosure.
7. **Auth.** Passwordless only in `production` (`emailOtp` first, `magicLink` as an alternative) using the shared sender. The worker shares the invitation link via WhatsApp (spec 001). Enforce abuse quotas in Postgres because Basic lacks firewall rate limits. (D3)
8. **AI.** Use one Bedrock function with **Amazon Nova Lite** fixed in the integration. The proposal is a **reference letter** from frozen certificate content. The model writes text with placeholders and the code inserts the figures, rejecting any digit in model output. Apply a quota of three per user per day and 100 per day overall, an `AI_ENABLED` switch, a deterministic fallback template, and AWS Budget alerts at USD 1 and 5. (See pending decision D4. Spec 007 proposes reading screenshots.)
9. **Reliability.** EventBridge Scheduler → Lambda sends a daily heartbeat (official pattern), calls `rpc/latido` as `anon`, and runs a canary against the demo certificate with an email alert. Back up with GitHub Actions cron every three days. Check manually each Monday through February 28. Deploy via CLI, with automatic Git branch deployments disabled, and freeze `production` on January 15. Develop against the local backend to conserve BCU-h.
10. **Tests.** `npm run check` (lint, typecheck, unit tests, no Docker) gates every delivery. `npm run check:full` (also `db lint`, RLS and RPC tests through the local Data API, and Playwright E2E) is required when changing migrations, SQL functions, auth, or `src/app/api/`. See command details in `docs/architecture.md` §8.

## Consequences

**Benefits**
- Reviewable SQL migrations enforce integrity, demonstrating technical execution on Amplify Gen 3.
- The verifier works when SSR is paused and gives a clear status when the backend pauses.
- Minimal SSR usage leaves compute for builds.
- Least privilege: the verifier and the heartbeat use `anon`; no one uses `service_role` in production; Bedrock can only invoke a model; there are no secrets in the repo, because they are not necessary (the published key is not secret).
- The specs 001–006 have a direct path to tests: each security AC is tested as user A, user B or anonymous against the local Data API.

**Costs and open work**
- More SQL (functions, triggers, and policies) increases the risk of subtle errors. Mitigate this with `db lint --fail-on error` and role-based tests.
- A link with `#` in the URL and no rich preview in WhatsApp.
- The heartbeat Lambda runs outside Amplify (SAM template), following Amplify’s documented pattern with minimal additional infrastructure.
- Collusion between two accounts: there is no technical solution. It is stated in the verifier view.
- `amplify_admin` can disable triggers. It is a stated limit; it is covered by the printed digest.

**Estimated monthly cost** (detail in `docs/architecture.md` §9):

| Service | Estimated use | Free limit | Cost/month |
|---|---|---|---|
| Amplify Basic (CDN, SSR, Postgres, Auth, Data API) | < 50 k requests, 10–60 BCU-h, < 0.1 GB | 1 M requests, 100 BCU-h, 5 vCPU-h, 2 GB-month | USD 0 |
| Bedrock, Nova Lite | ~300 letters | No free tier | $0.07 (cap ≈ $0.75) |
| Lambda + EventBridge Scheduler | ~30 invocations | 1 M and 14 M | USD 0 |
| CloudWatch (logs and 4 alarms), Budgets | < 1 GB | 5 GB, 10 alarms, Free Budgets | USD 0 |
| SNS (alarm emails) | < 20 | [NOT CONFIRMED] | < USD 0.01 |
| **Total** | | | **$0.07; worst case < USD 1** |

### Decisions requiring Pablo’s approval

| # | Question | Recommendation |
|---|---|---|
| D1 | Next.js with the static **verifier** and token in `#`, instead of SSR (the SSR page that requested the brief) | Approve |
| D2 | Writes only through `security definer` RPCs, hash in a trigger, and JCS with string values | Approve |
| D3 | Sign certificate content with Ed25519 (key as an Amplify secret) to verify without a backend connection? Spec 004 excludes it | **No** for the MVP. Reconsider January 1 if 001–006 are green |
| D4 | One Bedrock use: **reference letter** (architect’s brief) or **screenshot reading** (spec 007) | Letter. Leaves the integrity flow alone, uses only text, costs less, and needs no image evaluation set |
| D5 | Passwordless auth only in `production` (code + magic link) | Approve |
| D6 | Shared sender (~100 emails/day) instead of custom SMTP (SES requires a domain and leaving the sandbox, adding cost and paperwork) | Shared sender |
| D7 | Deployment by CLI (without automated deployments per Git branch) and freezing of `production` on 15 Jan | Approve |
| D8 | Keep-alive with Lambda + Scheduler in the account and GitHub cron backup | Approve |
| D9 | Divide the gate into `check` (without Docker) and `check:full` (required for DB, auth, or API changes) | Approve |

### Pending before moving to "accepted"
- [ ] ADR-001 accepted; updated `AGENTS.md`, which still says Gen 2 (the orchestrator does).
- [ ] One-day spike in a disposable app (Basic supports 2 backends). Measure Next.js build vCPU-h, check whether an `anon` call updates `Last used`, measure the minimum capacity of an awake backend, verify `generateObject` with Nova Lite, and test whether local tests can obtain tokens without a password.
- [ ] Check that static files are still served with the paused SSR.
- [ ] PM to update specs: resolve the email question in spec 001 (Basic has a sender), remove `pgcrypto` as a requirement in spec 004, add `zona_horaria` to `perfil` in spec 002 AC-3, and use `/v#t=<token>` for links in specs 006 and 005.
- [ ] Resolve D1 - D9.
