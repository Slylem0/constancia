# Constancia

Constancia is a payment history confirmed by both parties for people paid by recurring clients without pay slips. Our pilot scenario is a paid caregiver in Bogotá who records payments from several households. Each client confirms a payment from their own account; the worker can then share a limited record with someone reviewing a rental application. The promise is **payments confirmed by both parties**, not verified income: Constancia does not check legal identity, prove that money changed hands, or guarantee that a landlord will accept the record.

Work in progress — hackathon build, Dec 2026.

## Try it

Open the judge demo certificate: `<DEMO_CERTIFICATE_URL>`. It shows a synthetic
payment history with the Demo data banner. No sign-in is required.

After deploy, generate the link with the team's dedicated demo inboxes:

```bash
node scripts/seed-demo.mjs production https://constancia.amplify.app \
  "$DEMO_WORKER_EMAIL" "$DEMO_WITNESS_ALBA_EMAIL" "$DEMO_WITNESS_LUZ_EMAIL"
```

See the [demo runbook](docs/ops/demo.md) for setup and verification.

## How it works

1. The worker records who paid, the amount, date and payment method. A declaration alone is not counted as confirmed.
2. The client opens an invitation, signs in with an email code and confirms or disputes the payment. A correction is a new version that needs both parties' confirmation again.
3. The worker chooses a period and shares an expiring, revocable constancia by link or QR (`/v#t=<token>`).
4. The verifier opens a static page and sees aggregates, such as the period and counts of confirmed payments and distinct clients, plus a document fingerprint. They do not see client names or individual payments. The page explains the limits of the evidence.

This is a planned flow, not a claim that these features are already available. Constancia is not a care-management app and does not collect patient information. The interface is planned in English and Spanish (es-CO).

## Why Amplify Gen 3

The new AWS Amplify (Gen 3) brings managed PostgreSQL with row-level security (RLS), managed Better Auth with email OTP, and a PostgREST-compatible Data API into one backend. The design puts write invariants in PostgreSQL functions exposed as RPCs; authenticated workers and clients read only the rows their relationships allow. The verifier is a static Next.js page served by the CDN, with the share token in the URL fragment and an anonymous, narrowly scoped Data API call for aggregates. Static delivery does not depend on SSR, although live verification still needs the backend. The Basic plan costs USD 0 for Amplify usage within its quotas; Bedrock inference for the planned reference letter is billed separately. See [ADR-001](docs/decisions/ADR-001-plataforma-amplify.md) and [ADR-002](docs/decisions/ADR-002-arquitectura-constancia.md) for the trade-offs and limits.

```mermaid
flowchart LR
    Worker[Worker browser] --> CDN[Amplify CDN / Next.js]
    Client[Client browser] --> CDN
    Verifier[Verifier browser] --> CDN
    Worker --> Auth[Managed Better Auth / email OTP]
    Client --> Auth
    Worker --> API[Amplify Data API]
    Client --> API
    Verifier -->|anonymous certificate RPC| API
    API --> DB[(Managed PostgreSQL: RLS, RPCs, versions)]
    Worker -->|planned reference-letter request| Route[Next.js SSR route]
    Route --> Bedrock[Amazon Bedrock]
```

## Local development

Requires Node.js >= 22.12, npm >= 10 and an AWS CLI with the `aws amplifygen3` subcommand. For the local backend, run Docker or Finch. The full check also needs the Playwright browser installed. No AWS credentials or Bedrock call are needed for the basic checks; the optional Bedrock probe is metered and is not part of them.

```bash
npm install
npm run dev
```

`npm run dev` starts the Amplify local backend and the Next.js dev server through `scripts/dev.mjs`. In another terminal:

```bash
npm run check       # ESLint, TypeScript and unit tests; no Docker needed
npm run check:full  # check + local DB lint, DB tests and Playwright E2E
```

Keep the local backend running for `check:full`. Local auth tests use Mailpit for email codes. The [Gen 3 spike](docs/decisions/spike-gen3-results.md) records what has been exercised so far, including a disposable preview deployment and a local passwordless/RLS test; the Bedrock invocation and static delivery during an actual SSR pause were not tested.

## Status and links

Built so far: email-code sign-in, witness invitations, payment registration, witness confirmation and corrections with an append-only hash-chained history, and shareable certificates with a static verifier, bilingual (en/es-CO), deployed on Amplify Gen 3. Not built yet: the AI reference letter, screenshot reading, account-deletion flow and pilot metrics. The pilot runs on demo data; no real-user results are claimed, and the [desk research](docs/product/research/2026-12-07-constancia-validation.md) is not a field interview.

- Live app: <https://constancia.amplify.app>
- Demo video: `<VIDEO_URL>`
- Article: `<ARTICLE_URL>`
