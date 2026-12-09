# Constancia

Constancia records payments acknowledged by both the person paid and the person who paid. It is supporting evidence, not proof of income or identity.

## Problem

In Colombia, 54.5% of employed people were in informal work in July–September 2026, nationally ([DANE, GEIH bulletin, p. 4](https://www.dane.gov.co/files/operaciones/GEIH/bol-GEIHEISS-jul-sep2026.pdf#page=4)). An [UGPP analysis of the October 2024 GEIH](https://www.ugpp.gov.co/wp-content/uploads/2026/02/Caracterizacion-Sociodemografica-del-Trabajo-Domestico-en-Colombia-Segun-la-Gran-Encuesta-Integrada-de-Hogares-GEIH-octubre-2024.pdf) estimates 739,181 domestic workers, 94.8% women, and reports that 86.8% worked under verbal agreements. These are national figures for different populations and periods; they are not a count of caregivers who have been denied housing.

Our pilot scenario is a caregiver paid by several households who needs to explain her payment history to a landlord without pay slips. [Desk research](docs/product/research/2026-12-07-constancia-validation.md) found rental operators requesting bank statements, pay slips or a co-debtor, and one listing letters from regular clients as possible supporting material. It did **not** establish that a landlord will accept Constancia. That is a question for a real pilot, not a result of this build.

## Solution

The worker records a payment and shares a request with the payer. The payer signs in with their own account and confirms, disputes or proposes a correction. Only the current version confirmed by both parties counts; a correction starts a new version and requires the other party's confirmation again. The worker chooses a period and witnesses, then issues an expiring, revocable certificate with monthly aggregates, a QR link and a digest. A verifier can inspect the certificate without signing in or seeing individual payments. A reference letter can be drafted from that certificate; the worker reviews it before sharing. Constancia does not verify legal identity, the movement of money or a rental decision.

## Try it

- Live app: <https://constancia.amplify.app>
- Judge demo certificate (synthetic data, no sign-in): <https://constancia.amplify.app/v#t=007qWIreR-yJStdoSeWe2lkOngqXaEzUocBRqaHUQBQ>
- Demo video: `<VIDEO_URL>`
- Article: `<ARTICLE_URL>`

The demo certificate was seeded with the [demo runbook](docs/ops/demo.md) and is valid until March 9, 2027. The demo certificate is explicitly labelled “Demo data” and is kept separate from real accounts.

## How it uses AWS Amplify Gen 3

- Amplify Basic hosts the Next.js app and a managed PostgreSQL backend. SQL migrations define the tables, row-level security (RLS), grants, functions and hash-chain checks. Amplify's managed auth supports email one-time codes and Google sign-in in production.
- The Amplify Data API exposes narrowly granted reads under RLS. Application data writes go through PostgreSQL RPCs rather than direct table writes; auth operations use managed auth APIs. The public verifier calls only the anonymous certificate RPC.
- The verifier is a static `/v` page served by the CDN; the token is in the URL fragment, not the HTML request. Next.js server routes handle letter generation and the two-step account deletion. The letter route is wired to Amazon Bedrock Nova Lite through Amplify Gen 3's first-party Bedrock integration, pinned to one model ARN with a scoped invocation policy. AI generation is on in production with prompt v3, which passed the live eval against Nova Lite with 96/96 letters clean on the first try and 0 unsafe responses accepted; a deterministic template letter covers quota, errors and timeouts.
- HTML routes use `Cache-Control: no-cache`; hashed Next.js assets keep immutable caching. A scheduled GitHub Actions heartbeat calls the Data API daily to avoid the Basic backend's inactivity pause and finishes pending auth deletions. It is **not** a Lambda/EventBridge deployment.

Architecture and trade-offs: [ADR-001](docs/decisions/ADR-001-plataforma-amplify.md), [ADR-002](docs/decisions/ADR-002-arquitectura-constancia.md), [ADR-003](docs/decisions/ADR-003-account-deletion.md). Some older architecture prose still describes the originally proposed Lambda keep-alive; the workflow above is what is built.

## Operating cost

Estimate for approximately 300 reference letters per month and demo-scale traffic, **not a measured bill** ([architecture cost assumptions](docs/architecture.md#9-estimated-monthly-cost), [ADR-002](docs/decisions/ADR-002-arquitectura-constancia.md#consequences)):

| Service | Estimated monthly cost | Condition |
|---|---:|---|
| Amplify Gen 3 Basic (hosting, Postgres, auth, Data API, SSR) | USD 0 | Within Basic quotas; the service pauses at limits rather than charging Amplify overage. |
| Amazon Bedrock Nova Lite | ≈ USD 0.07 | About 300 model-generated letters. A 100-call/day global quota caps the estimated monthly model spend below USD 1 (≈ USD 0.75 at the letter estimate). |
| GitHub Actions (public-repo CI and daily heartbeat) | USD 0 | Public repository allowance. |

An AWS Budget sends alerts at USD 1 and USD 5 of actual monthly spend. The quota is an application limit, not an AWS billing hard stop. Screenshot reading (spec 007) is not included in this estimate. See [AWS Amplify pricing](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md) and [Bedrock pricing](https://aws.amazon.com/bedrock/pricing/) for service terms.

## Trust and privacy

Payment versions are hash-chained per worker–witness link; confirmations bind to a version's hash. The printed certificate digest lets a recipient compare a previously received copy with what the service now returns. A privileged database operator could rewrite and recompute a chain, and two people could collude; neither the chain nor the certificate proves bank settlement. The verifier sees frozen aggregates and states those limits. The sharing token sits in `/v#t=<token>` (a URL fragment); the browser sends it only to the certificate RPC, not in the initial page request. Anyone with the link can view an active certificate until it expires or is revoked.

Users can download their data, see their data rights and request deletion. Deletion first erases application data in a database transaction and locks the account, then the server deletes the Amplify auth user. If the second step fails, a daily sweep retries it; the account stays locked meanwhile. A worker's deletion removes her whole payment history. A witness's deletion removes her identity while past confirmations remain under an anonymous former-witness role; affected certificates are withdrawn and their content purged. Surviving chains still verify because they hash roles, not account IDs. Paper copies already handed out cannot be recalled.

## Status

As of December 9, 2026 on `main`: specs 001–006 (accounts, payments, correction, integrity, certificates, verifier), 008 (reference letter with template fallback), 009 (data rights and two-step deletion), 010 (pilot instrumentation and isolated demo accounts) and 011 (public landing) have implementation and tests. Spec 007 (AI screenshot reading) is in progress and **not built**. The Bedrock Nova Lite integration is connected in production (pinned model, scoped invocation policy, AWS Budget alerts at USD 1 and 5), and AI generation is **on**. The first live eval with prompt v2 passed only 2/96 letters on the first try, so we kept AI off, rewrote the prompt and the request shape, and closed a validator gap; prompt v3 passed 96/96 with 0 unsafe responses ([v2 live](tests/evals/letter/results/live-2026-12-09.prompt.v2.amazon.nova-lite-v1-0.json), [v3 live](tests/evals/letter/results/live-2026-12-09.prompt.v3.amazon.nova-lite-v1-0.json)). Spec 011 (public landing with a sample certificate) is live. The production app is live with the judge demo certificate above. The pilot uses demo data only; there are no measured real-user outcomes or landlord acceptance claims.

## How it was built

An agent team worked from approved feature specs and acceptance criteria, with tests before implementation and role-based database checks. We checked the early idea against comparable projects including [Unforged](https://builder.aws.com/content/3JztvFTHp1kaXp1h1nDiCkKltr4/a-payment-screenshot-is-a-picture-here-is-how-i-made-the-banks-signed-email-the-judge), which already chains signed payment receipts. Constancia's focus is the two-party, version-specific confirmation of recurring payments and a limited history the worker can share. The [build log](content/build-log.md) records the decisions and open questions.

## Run locally

Requires Node.js >= 22.12, npm >= 10 and an AWS CLI with the `aws amplifygen3` subcommand. For the local backend, run Docker or Finch. The full check also needs the Playwright browser installed. No AWS credentials or Bedrock call are needed for the basic checks; the optional Bedrock probe is metered and is not part of them.

```bash
npm install
npm run dev
```

`npm run dev` starts the Amplify local backend and the Next.js dev server through `scripts/dev.mjs`. In another terminal:

```bash
npm run check       # ESLint, TypeScript, unit and offline eval tests; no Docker needed
npm run check:full  # check + local DB lint, DB tests and Playwright E2E
```

Keep the local backend running for `check:full`. Local auth tests use Mailpit for email codes. The [Gen 3 spike](docs/decisions/spike-gen3-results.md) records the local passwordless/RLS tests; the live Bedrock invocation and static delivery during an actual SSR pause have not been demonstrated.