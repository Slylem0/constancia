# Constancia

A payment history for people paid in cash, where every payment is confirmed by both the worker and the person who paid. **If anyone changes the amount, the earlier confirmations stop counting. The payment counts again only after both confirm the new version.**

## Try the rule in one minute

[Open the guided demo](https://constancia.amplify.app/demo). It runs in your browser with made-up people, needs no account and saves nothing.

The English demo uses fictional dollars at a fixed scale of USD 1 per COP 1,000. Spanish uses pesos. Real payments and the public sample certificate keep their recorded currencies.

1. As Emily Carter, record a USD 100 cash payment from Margaret Collins on December 5 and ask her to confirm it.
2. Pick up Margaret's phone and choose **Try a correction** (the Doesn't match path). In this tour she paid USD 90, so her amount becomes version 2.
3. Back on Emily's phone, December has no confirmed payment. Version 1 no longer counts and version 2 is waiting for Emily.
4. Emily confirms version 2. December now counts USD 90, once.
5. Press **Try confirming the old amount**. The demo simulates the server's answer: USD 100 is rejected because version 1 was replaced, and December stays at USD 90. The screen links to the database test that enforces this rule.

### Then let Postgres refuse it, on two phones

The demo above simulates the server. [The two-phone trial](https://constancia.amplify.app/live) does not. Open it, create a room and scan the code with a second phone.

1. Emily records USD 45. Margaret changes it to USD 50 from the other phone.
2. Emily tries to confirm her first copy. Postgres refuses it with `PT409 payment_changed`, and her phone shows the refusal and its time.
3. Emily confirms USD 50. It counts once.

The names and amounts are invented, a room lasts 30 minutes, and nothing in it becomes a payment record. With one screen, choose **Play both roles here** ([spec 014](docs/specs/014-live-duo.md), [database test](tests/db/live.test.ts)).

The database tests [verify that Postgres rejects confirmations of old versions](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/tests/db/core.test.ts#L232) and [check version hashes against independent test vectors](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/tests/db/core.test.ts#L14).

Two other dates appear, and neither is one you change:

- **June 15 is saved history.** Margaret corrected it from USD 110 to USD 100 and Emily confirmed it again the next day. You read it in the tour to see the rule applied in the past.
- **The certificate covers June–November 2026.** The [sample certificate](https://constancia.amplify.app/v#t=lotlMMu0S5WooUsLU7eWr9tAidm8ck4NpnxdF5jMBdQ) shows 20 confirmed payments, COP 2,000,000, over those six months. December is outside that period, so nothing you do in the demo changes it.

**At a glance** · category `#social-good`

- **Problem:** 54.5% of employed people in Colombia were in informal work in July–September 2026 ([DANE](https://www.dane.gov.co/files/operaciones/GEIH/bol-GEIHEISS-jul-sep2026.pdf#page=4)). A caregiver paid in cash by several households has no pay slips to show a landlord.
- **Solution:** the worker records a payment, the client (the person who paid) confirms, disputes or corrects it from their own account. Only the version both confirm counts, and the worker issues an expiring certificate that anyone can open from a QR link without an account. It is supporting evidence. It does not prove income or identity.
- **Try each step:** [say a payment](https://constancia.amplify.app/say), [change the amount on two phones](https://constancia.amplify.app/live), [answer a landlord's request](https://constancia.amplify.app/ask) and [check a certificate offline](https://constancia.amplify.app/check). All four use invented data.
- **Amplify Gen 3:** Basic plan hosting, managed Postgres with row-level security, writes only through SQL functions (RPCs), a static `/v` verifier with the token in the URL fragment, passwordless sign-in ([options](src/components/account.tsx)), and Amazon Bedrock Nova Lite for two uses (reference-letter wording and screenshot reading).
- **[Estimated monthly cost](#operating-cost)** is USD 0 for Amplify Basic within quotas, USD 0 for CloudWatch Logs within the shared allowance and about USD 0.07 for 300 Bedrock letters. Screenshot costs and actual spend are unmeasured.
- **Demo and evaluations:** the tour shows the standard letter text. The 96 live Nova Lite samples belong to a separate prompt v3 evaluation. Neither measures real use.
- **AWS Agent Toolkit:** [installation and a dated `aws-amplify` skill use](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/hackathon/agent-toolkit-proof.md#skill-use-tied-to-an-implemented-decision-excerpt-2026-12-09), consulted before we connected Bedrock in production.
- **Links:** [live app](https://constancia.amplify.app) · [guided demo](https://constancia.amplify.app/demo) · [demo certificate (synthetic data, no sign-in)](https://constancia.amplify.app/v#t=lotlMMu0S5WooUsLU7eWr9tAidm8ck4NpnxdF5jMBdQ) · video `<VIDEO_URL>` · article `<ARTICLE_URL>`

## Why Amplify Gen 3

The app needed hosting, a Postgres database with its schema changes, sign-in and one Bedrock model in a single AWS account, deployable by one person, with a USD 0 floor and no secrets to manage. We did not build Constancia on Vercel and Supabase. The right-hand column is what those products' own documentation says the same job would take, as of December 2026. The two stacks match on some rows, and the table says so.

| What we needed | What Gen 3 gave us | On Vercel + Supabase (or a similar split stack) |
|---|---|---|
| App, database and schema shipped together | `aws amplifygen3 deploy` uploads the Next.js app and applies pending SQL migrations in one run. On December 10, production and `preview` each reported 24 migrations applied and 0 pending ([evidence](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/ops/evidence/2026-12-10-gen3.md)). | Two deploys: Vercel for the app and Supabase for the schema. Supabase can deploy migrations from GitHub on any plan ([branching docs](https://supabase.com/docs/guides/deployment/branching)). Keeping the two in step is the team's job. |
| A test environment with its own database | `preview` ([URL](https://preview-mzdt--constancia.amplify.app)) is a separate environment with its own backend branch and the same 24 migrations. | A second Supabase project (Free allows 2 active projects) or Supabase Branching, which the [pricing FAQ](https://supabase.com/pricing) lists for Pro and above. |
| Sign-in without writing an auth service | Managed email codes and magic links on both environments, plus Google on production, set in [`amplify.jsonc`](amplify.jsonc). | Supabase Auth is included in every project (50,000 monthly active users on Free). Comparable. |
| Per-user data isolation | Postgres row-level security and grants in migrations, with writes through SQL functions. | The same Postgres feature, and [Supabase documents it well](https://supabase.com/docs/guides/database/postgres/row-level-security). No difference. |
| A Bedrock call with no key to leak | The [production integration `constancia_ai`](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/ops/evidence/2026-12-10-gen3.md#environments-migrations-integration-and-budget) pins `amazon.nova-lite-v1:0`. Amplify injects `BEDROCK_REGION` and `BEDROCK_MODEL_ID`, and the deployment's IAM role may invoke only that model. The repository and the environment variables hold no AWS key. | The app runs outside AWS, so it needs an AWS identity. Either long-lived access keys stored as environment variables, or an IAM OIDC provider and role that you create and scope yourself ([Vercel's guide](https://vercel.com/docs/oidc/aws), all plans). Or another vendor's API key. |
| Know the bill and the failure mode at the limit | Basic is USD 0. Overage is off by default, so the service stops at its allowance instead of charging. Pro is USD 20 a month for the account, and the price does not change with team size ([Amplify pricing](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html)). | Vercel Hobby is free and can be paused above its limits. Pro is USD 20 per developer seat a month ([Vercel](https://vercel.com/docs/plans/hobby)). Supabase Free pauses a project after 1 week of inactivity, and Pro starts at USD 25 a month ([Supabase](https://supabase.com/pricing)). One developer on both paid tiers is from USD 45 a month before usage. |
| See what production is doing | Metrics land in our own CloudWatch under `AWS/AmplifyGen3`. We read 7 days with the AWS CLI: 658 site requests, 0 5xx, p99 time to first byte 1,113 ms. That covers about 1.5 days of real traffic ([evidence](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/ops/evidence/2026-12-10-gen3.md)). | Vercel Hobby keeps 1 hour of runtime logs and Pro keeps 1 day. Supabase Pro keeps 7 days of logs. Log drains need Vercel Pro, and cost USD 60 per drain on Supabase Pro. |

What Gen 3 cost us: a Basic backend pauses after inactivity, so we run a daily heartbeat. SQL migrations cannot modify the managed auth user table, so account deletion needs a second, server-side step ([ADR-003](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/decisions/ADR-003-account-deletion.md)). The product is new, and we have no long-run reliability record for it.

**Deployment (as of 2026-12-20).** Each push to `main` on GitHub triggers a production deployment on Amplify. Pushes to all other branches and pull requests from the same repository deploy to `preview`. Builds for pull requests from forks are disabled to protect the environment role. Both environments send 100% of access and firewall logs to CloudWatch with seven-day retention ([ADR-004, December 16 update](docs/decisions/ADR-004-gen3-platform-features.md#update-2026-12-16)).

We left team access control (requires IAM Identity Center), gradual rollout (Pro, USD 20 a month) and S3 log delivery off ([ADR-004](docs/decisions/ADR-004-gen3-platform-features.md)).

## Problem

In Colombia, 54.5% of employed people were in informal work in July–September 2026, nationally ([DANE, GEIH bulletin, p. 4](https://www.dane.gov.co/files/operaciones/GEIH/bol-GEIHEISS-jul-sep2026.pdf#page=4)). An [UGPP analysis of the October 2024 GEIH](https://www.ugpp.gov.co/wp-content/uploads/2026/02/Caracterizacion-Sociodemografica-del-Trabajo-Domestico-en-Colombia-Segun-la-Gran-Encuesta-Integrada-de-Hogares-GEIH-octubre-2024.pdf) estimates 739,181 domestic workers, 94.8% women, and reports that 86.8% worked under verbal agreements. These are national figures for different populations and periods. They are not a count of caregivers who have been denied housing.

Our pilot scenario is a caregiver paid by several households who needs to explain her payment history to a landlord without pay slips. [Desk research](docs/product/research/2026-12-07-constancia-validation.md) found rental operators requesting bank statements, pay slips or a co-debtor, and one listing letters from regular clients as possible supporting material. It did **not** establish that a landlord will accept Constancia. That question needs a real pilot, and this build has not run one.

## Solution

The worker records a payment and shares a request with the client. The client signs in with their own account and confirms, disputes or proposes a correction. Only the current version confirmed by both parties counts. A correction starts a new version and needs the other party's confirmation again. The worker chooses a period and clients, then issues an expiring, revocable certificate with monthly aggregates, a QR link and a digest. A verifier can inspect the certificate without signing in. A reference letter can be drafted from that certificate, and the worker reviews it before sharing. The worker can also upload a payment screenshot and get the form pre-filled for review. Constancia does not verify legal identity, the movement of money or a rental decision.

A landlord can start the exchange with a request that names a period and a deadline. The worker can choose fewer dates, leave people out or decline, and only the worker can send the result ([spec 018](docs/specs/018-ask-for-it.md)). When there is no signal, the installed app keeps a new payment as a draft on the phone. A draft is not recorded or confirmed until the worker sends it ([spec 019](docs/specs/019-no-signal.md)).

For digital payments, the worker can add the last 4 characters of the transaction reference, and the payer confirms them with the amount. If the worker includes references in the certificate, a landlord can ask the worker to show the matching movement in the worker's app or statement.

## Try it

- Live app: <https://constancia.amplify.app>
- Guided demo of both sides of a payment (local simulation, no sign-in): <https://constancia.amplify.app/demo>
- Follow one payment through its life. These are working trials with invented people and amounts:
  1. Say it: <https://constancia.amplify.app/say>. One sentence becomes four details that the worker checks.
  2. Confirm it on two phones: <https://constancia.amplify.app/live>. Postgres refuses the old amount.
  3. Answer a landlord's request: <https://constancia.amplify.app/ask>. The worker decides what to share.
  4. Check the certificate without a connection: <https://constancia.amplify.app/check>. Open it once while connected, then change any figure and the signature stops matching.
- Judge demo certificate (synthetic data, no sign-in): <https://constancia.amplify.app/v#t=lotlMMu0S5WooUsLU7eWr9tAidm8ck4NpnxdF5jMBdQ>
- Demo video: `<VIDEO_URL>`
- Article: `<ARTICLE_URL>`

The demo certificate was seeded with the [demo runbook](docs/ops/demo.md), is labelled "Demo data", is kept separate from real accounts and is valid until March 21, 2027.

### For developers: check a certificate without our site

[The format guide](https://constancia.amplify.app/format) and the [certificate format](docs/format/certificate-v1.md) describe the signed file. [`tools/verify/verify.mjs`](tools/verify/verify.mjs) checks it with Node.js 22 or later and no connection. The repository includes [71 test cases](tools/verify/vectors/cases.json) for anyone writing another checker.

**Only sample certificates are signed today.** Signing is off for real certificates because there is no production key. An offline check also cannot tell whether a certificate was revoked.

## How it uses AWS Amplify Gen 3

- Amplify Basic hosts the Next.js app and a managed PostgreSQL backend. SQL migrations define the tables, row-level security (RLS), grants, functions and hash-chain checks. [Architecture](docs/architecture.md)
- The production sign-in screen defaults to a [six-digit email code](src/components/split-field.tsx). Users can also request an email link or choose Google in a supported browser. The [sign-in form](src/components/account.tsx) offers no password option.
- The Amplify Data API exposes narrowly granted reads under RLS. Application data writes go through PostgreSQL RPCs, not direct table writes. The public verifier calls only the anonymous certificate RPC. The two-phone trial has its own anonymous RPC, limited to ten rooms at a time. A room closes after 30 minutes.
- The verifier is a static `/v` page served by the CDN. The token sits in the URL fragment, so the page request does not carry it. Next.js server routes handle letter generation, screenshot reading and the two-step account deletion.
- Both Bedrock uses go through Amplify Gen 3's first-party Bedrock integration, pinned to one Nova Lite model ARN with a scoped invocation policy. Each has a per-user daily limit, they share a global cap of 100 calls a day, and a switch (`AI_ENABLED`) turns both off.
  - **Reference letter.** The model writes the wording and code inserts every number. Prompt v3 passed the live eval against Nova Lite with 96/96 letters clean on the first try and 0 unsafe responses accepted. A deterministic template letter covers quota, errors and timeouts.
  - **Screenshot reading (spec 007).** The model reads the amount, date, currency and method from a Nequi, Daviplata or Bancolombia screenshot and the form is pre-filled for the worker to review. Nothing is saved until she submits, and the image is not stored. Prompt v2 scored 10/10 on amount, date, currency and method in a live run over our 10 synthetic screenshots. Prompt v1 had scored 0/10 (the model wrapped its JSON in Markdown fences), then 3/10 on amounts (its own conversion to cents was off by 10x or 100x), before prompt v2 and the code-side conversion (commit `1bf33ae`).
- Payment versions with a reference use the v2 hash format, which includes the reference. Versions without one keep the original format, preserving existing confirmations.
- [HTML routes](next.config.ts) use `Cache-Control: no-cache`. Hashed Next.js assets keep immutable caching.
- A scheduled GitHub Actions workflow ([`keep-alive.yml`](.github/workflows/keep-alive.yml)) calls the Data API `heartbeat` function daily to avoid the Basic backend's inactivity pause, then finishes pending auth deletions. It is **not** a Lambda/EventBridge deployment, and a real pause and resume has not been exercised.

Architecture and trade-offs: [architecture](docs/architecture.md), [ADR-001](docs/decisions/ADR-001-plataforma-amplify.md), [ADR-002](docs/decisions/ADR-002-arquitectura-constancia.md), [ADR-003](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/decisions/ADR-003-account-deletion.md).

## Operating cost

Estimate for approximately 300 reference letters per month and demo-scale traffic. **This is not a measured bill.** Actual Bedrock spend has not yet been read from Cost Explorer ([architecture cost assumptions](docs/architecture.md#9-estimated-monthly-costs), [ADR-002](docs/decisions/ADR-002-arquitectura-constancia.md#consequences)).

| Service | Estimated monthly cost | Condition |
|---|---:|---|
| Amplify Gen 3 Basic (hosting, Postgres, auth, Data API, SSR) | USD 0 | Within Basic quotas. The service pauses at its limits instead of charging Amplify overage. |
| Amazon Bedrock Nova Lite, use 1: reference letters | ≈ USD 0.07 | About 300 model-generated letters, at ADR-001 list prices. The 100-call/day global cap bounds the letter spend at ≈ USD 0.75 a month. |
| Amazon Bedrock Nova Lite, use 2: screenshot reading | Not estimated | Output is capped at 128 tokens. Input is the image, and its token count has not been measured. Each call logs its token counts. The calls count against the same 100-per-day cap and a 10-per-user daily limit, so the USD 0.75 letter ceiling does not cover them. |
| GitHub Actions (CI and daily heartbeat) | USD 0 | One short run a day plus CI, inside the free Actions allowance. Not measured. |

We estimate USD 0 a month for CloudWatch Logs if total account usage stays within the shared 5 GB free allowance. Ingestion, archive storage and Logs Insights can incur separate charges above that allowance ([ADR-004](docs/decisions/ADR-004-gen3-platform-features.md)).

An [AWS Budget](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/ops/evidence/2026-12-10-gen3.md#environments-migrations-integration-and-budget) sends alerts at USD 1 and USD 5 of actual monthly spend. The call cap is an application limit, not an AWS billing hard stop. See [AWS Amplify pricing](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md) and [Bedrock pricing](https://aws.amazon.com/bedrock/pricing/) for service terms.

## How Constancia differs

Two-party payment confirmation is not new, and neither is a hash-chained ledger. The table compares what the vendors say about themselves in our [desk research](docs/product/research/2026-12-07-constancia-validation.md) (La Jefa, Meu Acerto) and in the [Unforged article](https://builder.aws.com/content/3JztvFTHp1kaXp1h1nDiCkKltr4/a-payment-screenshot-is-a-picture-here-is-how-i-made-the-banks-signed-email-the-judge) and our [PRD comparison](docs/product/prd.md) (Unforged). We did not use or audit the other products. "Not established" means our sources do not say.

| | Constancia | [Unforged](https://builder.aws.com/content/3JztvFTHp1kaXp1h1nDiCkKltr4/a-payment-screenshot-is-a-picture-here-is-how-i-made-the-banks-signed-email-the-judge) | [La Jefa](https://lajefa.app) (Panama) | [Meu Acerto](https://meuacerto.app) (Brazil, beta) |
|---|---|---|---|---|
| Who confirms | Two accounts confirm each payment version | No second party. The bank's DKIM-signed email is the evidence, and a KMS-signed receipt is issued | Employer records, worker acknowledges digitally | The other party confirms days, advances and settlements via WhatsApp |
| Versioned history | Yes. A correction is a new version and needs both confirmations again. A dispute stays visible | No version or dispute history (our reading of its article) | Not established | Not established |
| Shareable without an account | Yes. A QR link opens aggregates only, and it expires or can be revoked | Receipts verify in a browser per its article. Whether an account is needed is not established | Both parties get a PDF or history. Third-party verification is not established | Not established |
| Cash payments | Yes, by two-party confirmation | No. It needs a bank email | Not established | Not established |
| What it does not claim | Not proof of income, identity, bank settlement or landlord acceptance | That a bank-originated credit existed. Other limits are not established | Not established | Not established. Its published claims are not an independent audit |

**[How a correction works](docs/specs/003-confirmation-and-correction.md)**

A correction is a new version, written by the person who corrects it, and it counts as their confirmation. Confirmations of the old version stop counting, because each one is bound to the hash of the version the person saw. The other party must confirm the new version before the payment counts. The original entry stays in the history, and a confirmation sent from an old screen is rejected by the server.

The two-phone trial shows the server's refusal live. The demo shows the rule twice with made-up data. December 5 is the interactive case: Margaret chooses Try a correction (Doesn't match), the payment counts zero while version 2 waits, and USD 90 counts once after Emily confirms. June 15 is saved history: USD 110 corrected to USD 100 and confirmed again the next day.

## Trust and privacy

Payment versions are hash-chained per worker–client link. Confirmations bind to a version's hash. The printed certificate digest lets a recipient compare a previously received copy with what the service now returns. A privileged database operator could rewrite and recompute a chain, and two people could collude. Neither the chain nor the certificate proves bank settlement. The verifier shows frozen aggregates and states those limits. The sharing token sits in `/v#t=<token>` (a URL fragment). The browser sends it only to the certificate RPC and not in the initial page request. Anyone with the link can view an active certificate until it expires or is revoked.

Users can download their data, see their data rights and request deletion. Deletion ([ADR-003](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/decisions/ADR-003-account-deletion.md)) takes two steps because Postgres cannot delete a managed auth user. First, one database transaction erases the application data and locks the account. Then the server deletes the Amplify auth user. If the second step fails, a daily sweep retries it and the account stays locked meanwhile. A worker's deletion removes her whole payment history. A client's deletion removes their identity while past confirmations remain under an anonymous former-client role, and affected certificates are withdrawn and their content purged. Surviving chains still verify because they hash roles, not account IDs. Paper copies already handed out cannot be recalled.

## Status (December 27, 2026)

Live on <https://constancia.amplify.app>, deployed from `main`:

- **Landing** ([spec 011](docs/specs/011-public-landing.md), revision 7). The hero states the rule: "If anyone changes the amount, both of you confirm again. Until then, it doesn't count." The footer links the MIT source.
- **Guided demo** ([spec 012](docs/specs/012-judge-demo.md), AC-12 added December 22). The Doesn't match path from [Try the rule in one minute](#try-the-rule-in-one-minute), in English and Spanish, with an end-to-end test that runs it by keyboard ([judge-demo.spec.ts](tests/e2e/judge-demo.spec.ts)). The original Confirm path is still there. AC-7 is deferred so the certificate keeps actual account creation dates and the matching new-account warnings.
- **Two-phone trial, sentence entry, landlord request and offline check** ([014](docs/specs/014-live-duo.md), [016](docs/specs/016-say-it.md), [018](docs/specs/018-ask-for-it.md), [015](docs/specs/015-offline-proof.md)). The landing links them in order. Each page offers the next step and a way home. Real certificates are not signed.
- **Verifier** ([spec 006](docs/specs/006-verifier-view.md), revision 7). Confirmed totals by currency sit above the monthly table (AC-18). A network failure and a paused backend get different messages, and every error offers a way forward: retry where retrying can help, otherwise the QR or full link and the home page.
- **Browser policies** ([ADR-005](docs/decisions/ADR-005-security-headers.md)). Security headers block framing and sensor access. Inline scripts stay allowed so the verifier can remain a static page, and the ADR records that trade-off. Icons, a branded 404 and error pages, `robots.txt` and a sitemap are live.
- **License.** [MIT](LICENSE).

[Availability evidence](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/ops/evidence/availability.md) records a successful live certificate check on December 20 and 11 failed scheduled keep-alive runs. A manual run succeeded on December 21 after the endpoint was fixed. We have not yet recorded a week of scheduled successes. [Branch deployments and logging](#why-amplify-gen-3) were enabled on December 16.

The [feature specifications](docs/specs/) cover 001–013: accounts, payments, correction, integrity, certificates, verifier, assisted screenshot reading (007), reference letter with template fallback (008), data rights and two-step deletion (009, revision 7), pilot instrumentation with isolated demo accounts (010), the public landing (011), the guided demo (012) and [digital payment references (013)](docs/specs/013-payment-reference.md).

Specifications 014–023 cover the two-phone trial (014), offline certificate check (015), saying a payment (016), the app organized around the month (017), a landlord's request (018), drafts without signal (019), the open certificate format (020), reading aloud (021), help and status pages (022) and [the path that joins them (023)](docs/specs/023-one-story.md).

What was measured:

- **Letters.** The live evaluation with prompt v2 passed 2 of 96 letters on the first try and accepted 1 unsafe letter. We kept AI off, rewrote the prompt and the request shape, and closed a validator gap. Prompt v3 passed 96/96 with 0 unsafe ([v2 live](tests/evals/letter/results/live-2026-12-09.prompt.v2.amazon.nova-lite-v1-0.json), [v3 live](tests/evals/letter/results/live-2026-12-09.prompt.v3.amazon.nova-lite-v1-0.json)).
- **Screenshots.** Live run over 10 synthetic screenshots: prompt v1 0/10, then 3/10 amounts. Prompt v2 with code converting the amount to minor units: 10/10 on amount, date, currency and method. The result is recorded in commit `1bf33ae`, and no results file is committed.
- **Sentences.** On 40 reserved synthetic sentences, the parser read 39 amounts exactly, left 1 empty and got 0 wrong ([results](docs/specs/016-say-it.md#round-two-measurements)). A later review read those sentences, so a new blind test needs new ones. This measures typed text, not speech recognition.
- **First-user walkthrough.** A simulated walkthrough at 360 px in es-CO against a mocked backend found 16 issues and fixed 13 ([report](docs/product/research/walkthrough-2026-12-10.md)). It involved no real people.

Dictation, reading aloud, printed QR codes and reconnecting after lost signal have been tested in automated browsers, not on physical phones. The pilot uses demo data only. No real user, caregiver or landlord has tested Constancia yet, there are no measured real-user outcomes, and landlord acceptance has not been tested.

## How it was built

We installed the AWS Agent Toolkit and used its `aws-amplify` skill during the build. The [toolkit proof](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/hackathon/agent-toolkit-proof.md#skill-use-tied-to-an-implemented-decision-excerpt-2026-12-09) includes a timestamped session excerpt from December 9: the skill was consulted, its Bedrock integration reference was read, and two minutes later the `constancia_ai` integration was connected to production.

An agent team worked from approved feature specs and acceptance criteria, with tests before implementation and role-based database checks. We checked the early idea against comparable projects, including [Unforged](https://builder.aws.com/content/3JztvFTHp1kaXp1h1nDiCkKltr4/a-payment-screenshot-is-a-picture-here-is-how-i-made-the-banks-signed-email-the-judge), which already chains signed payment receipts. Constancia's focus is the two-party, version-specific confirmation of recurring payments and a limited history the worker can share. The [build log](content/build-log.md) records the decisions and open questions.

## Run locally

Requires Node.js >= 22.12, npm >= 10 and an AWS CLI with the `aws amplifygen3` subcommand. For the local backend, run Docker or Finch. The full check also needs the Playwright browser installed. No AWS credentials or Bedrock call are needed for the basic checks. The optional Bedrock probe is metered and is not part of them.

```bash
npm install
npm run dev
```

`npm run dev` starts the Amplify local backend and the Next.js dev server through `scripts/dev.mjs`. In another terminal:

```bash
npm run check       # ESLint, TypeScript, unit and offline eval tests; no Docker needed
npm run check:full  # check + local DB lint, DB tests and Playwright E2E
```

Keep the local backend running for `check:full`. Local auth tests use Mailpit for email codes. The [Gen 3 spike](docs/decisions/spike-gen3-results.md) records the local passwordless and RLS tests.

## License

[MIT](LICENSE).
