#social-good
<!-- Draft for the AWS Amplify Your Ideas submission. Facts as of 2026-12-27, written for the release that adds /live, /say, /ask and /check. Not yet published on builder.aws.com. -->

# A changed amount should not keep its old confirmation

[Open the guided demo](https://constancia.amplify.app/demo), choose **Try a correction** on December 5 and watch USD 90 count once, then press **Try confirming the old amount** and see USD 100 rejected while December stays at USD 90. It takes about a minute, needs no account and saves nothing.

You play both people. As Emily Carter, a caregiver, you record a cash payment of USD 100 from Margaret Collins and ask her to confirm it. On Margaret's phone you choose Try a correction (the app's Doesn't match), because in this tour she paid USD 90. Her amount becomes version 2 and counts as her confirmation. Version 1 stops counting. Back on Emily's phone, December shows no confirmed payment while version 2 waits. When Emily confirms it, December counts USD 90, once.

That is the rule Constancia is built on: **if anyone changes the amount, earlier confirmations stop counting, and the payment counts again only after both people confirm the new version.** Each confirmation records the version and a hash of the details the person saw. The original entry stays in the history. A confirmation sent from an old screen is rejected by the server ([spec 003](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/specs/003-confirmation-and-correction.md)).

## Watch the database refuse it

The guided demo simulates the server so it can run anywhere. [The two-phone trial](https://constancia.amplify.app/live) uses the real database. Create a room, scan the code with a second phone and give each person a role. Emily records USD 45. Margaret changes it to USD 50. Emily then tries to confirm the copy still open on her phone.

Postgres refuses it. The error is `PT409 payment_changed`, and her phone shows it with the time. She then confirms USD 50 and it counts once. If you have one screen, you can play both roles there. A room lasts 30 minutes and none of it becomes a payment record.

The database tests [verify that Postgres rejects confirmations of old versions](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/tests/db/core.test.ts#L232) and [check version hashes against independent test vectors](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/tests/db/core.test.ts#L14).

Two other dates appear in the demo. June 15 is saved history: USD 110 corrected to USD 100 and confirmed again the next day. You read it and do not change it. The public [sample certificate](https://constancia.amplify.app/v#t=lotlMMu0S5WooUsLU7eWr9tAidm8ck4NpnxdF5jMBdQ) covers June–November 2026, six months with 20 confirmed payments totaling COP 2,000,000. December is outside that period, so it does not appear there. All names and data are made up.

Category: `#social-good` · [Live app](https://constancia.amplify.app) · [Code](https://github.com/Slylem0/constancia) · Video: `<VIDEO_URL>`

## Summary of what we built

Constancia is a bilingual (English and Spanish es-CO) web app for people paid by recurring clients who have no pay slips. The worker records a payment. The person who paid signs into a separate account and confirms it, disputes it or corrects it. The worker then issues an expiring, revocable certificate with monthly totals of payments both parties confirmed. A landlord opens it from a QR link without an account and can compare a 16-character code on the paper copy with the live record.

You can follow one payment through its life, with invented data at every step:

- [Say it](https://constancia.amplify.app/say). "Margaret paid me 45 dollars in cash today" becomes a person, an amount, a method and a date. The worker checks each one.
- [Confirm it on two phones](https://constancia.amplify.app/live), as above.
- [Answer a landlord](https://constancia.amplify.app/ask). The landlord asks for a period. The worker can choose fewer dates, leave people out or decline. Only the worker sends the result.
- [Check the certificate without a connection](https://constancia.amplify.app/check). Open the page once while connected. After that it checks the signature offline, and changing one figure makes it stop matching.

That last step has a limit today: **only sample certificates are signed.** Signing is off for real ones until a production key exists. An offline check also cannot know that a certificate was revoked. Developers can read [the format](https://github.com/Slylem0/constancia/blob/main/docs/format/certificate-v1.md) and run our [standalone checker](https://github.com/Slylem0/constancia/blob/main/tools/verify/verify.mjs) against 71 test cases.

For digital payments, the worker can add the last 4 characters of the transaction reference, and the payer confirms them with the amount. If the worker includes references in the certificate, a landlord can ask the worker to show the matching movement in the worker's app or statement.

Amazon Bedrock Nova Lite has two jobs. It drafts the wording of a reference letter from an issued certificate, and it reads a Nequi, Daviplata or Bancolombia screenshot to pre-fill the payment form. The worker reviews both. A fixed template writes the letter whenever the model is off, over quota or fails.

It runs on the AWS Amplify Gen 3 Basic plan: Next.js, managed PostgreSQL with row-level security (RLS), passwordless sign-in and the Data API. Reads are limited by relationship, and every data write goes through a SQL function. The verifier is a static page, and its token sits after the `#` in the URL, so the page request does not carry it ([architecture](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/architecture.md)).

## Why it matters and what problem it solves

DANE reports that 54.5% of employed people in Colombia were in informal work in July–September 2026 ([GEIH bulletin](https://www.dane.gov.co/files/operaciones/GEIH/bol-GEIHEISS-jul-sep2026.pdf#page=4)). [UGPP's analysis of October 2024 survey data](https://www.ugpp.gov.co/wp-content/uploads/2026/02/Caracterizacion-Sociodemografica-del-Trabajo-Domestico-en-Colombia-Segun-la-Gran-Encuesta-Integrada-de-Hogares-GEIH-octubre-2024.pdf) estimates 739,181 domestic workers, 94.8% women, 86.8% under verbal agreements. A caregiver paid in cash by several households can work steadily for years and still have nothing a rental agency recognizes. Our [desk research](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/product/research/2026-12-07-constancia-validation.md) found agencies asking for bank statements, pay slips or a co-debtor, and one Medellín operator listing letters from steady clients as possible support. No source says a landlord would accept Constancia, and we have not tested that.

Two-party confirmation exists already. [Meu Acerto](https://meuacerto.app) has the other party confirm over WhatsApp, [La Jefa](https://lajefa.app) has the worker acknowledge an employer's record, and [Chamba](https://somoschamba.app/guias/registrar-un-pago) separates registered from confirmed payments. [Unforged](https://builder.aws.com/content/3JztvFTHp1kaXp1h1nDiCkKltr4/a-payment-screenshot-is-a-picture-here-is-how-i-made-the-banks-signed-email-the-judge) chains signed receipts built from a bank's DKIM-signed email, which cash payments never produce. From what these vendors publish, we found none that binds each confirmation to one version and voids it when the amount changes. We did not test their products.

Constancia does not move money, verify identity or certify income. Two people could agree on a false payment, and the verifier says so.

## An "aha" moment during the build

The rule above started as a data-model question: what does a confirmation point to? If it points to a payment, a later edit silently inherits it. Pointing it to a version hash made the rule a property of the database instead of a sentence in the UI. The same question came back at account deletion. A chain that hashes account IDs cannot forget a departing client, so the history now chains author *roles* instead of people ([migration](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/migrations/20261209034101_role_based_payment_history.sql)).

The second aha came from the letter: **AI writes the words, and code inserts every number.** The model never sees names, dates or totals. It writes prose with placeholders such as `{{confirmed_payments}}`, a validator rejects any digit or number word, and code fills in the values from the frozen certificate. The first live results were poor. With prompt v2, Nova Lite passed 2 of 96 letters on the first try and one unsafe letter got through. We switched AI off, added one example per language, pre-filled the start of the JSON and validated the raw text. Prompt v3 passed 96 of 96 with none unsafe ([v2](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/tests/evals/letter/results/live-2026-12-09.prompt.v2.amazon.nova-lite-v1-0.json), [v3](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/tests/evals/letter/results/live-2026-12-09.prompt.v3.amazon.nova-lite-v1-0.json)). Screenshot reading taught the same thing: the model's own conversion to cents was off by 10x or 100x, so now it copies the printed amount and code converts it, which scored 10/10 on our 10 synthetic screenshots.

### One result from deploying on Amplify Gen 3

One command, `aws amplifygen3 deploy`, ships the Next.js app and applies pending SQL migrations together. On December 10, production and preview each [reported 24 migrations applied and none pending](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/ops/evidence/2026-12-10-gen3.md). The Bedrock integration pins one model, `amazon.nova-lite-v1:0`, and the deployment role may invoke only that model, so the repository holds no AWS key. The [toolkit proof](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/hackathon/agent-toolkit-proof.md#skill-use-tied-to-an-implemented-decision-excerpt-2026-12-09) shows the `aws-amplify` skill being consulted on December 9, two minutes before that integration was connected.

## A community tip or resource that helped

Read the [Amplify Gen 3 RLS guide](https://docs.aws.amazon.com/amplify/latest/userguide/backend-rls.md) before writing any table. Its pattern, restricting rows for readers and putting business rules in narrowly granted SQL functions, is what lets a "both must confirm" rule live in Postgres. The [passwordless auth guide](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-passwordless.md) fit clients who open an invitation inside WhatsApp, where typing a six-digit code is easier than following a link into another browser. The [user-deletion guide](https://docs.aws.amazon.com/amplify/latest/userguide/backend-users.html) told us migrations cannot touch the managed auth table, which is why deletion takes two steps ([ADR-003](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/decisions/ADR-003-account-deletion.md)).

## What we learned and what we would do differently

Specs with acceptance criteria forced the hard questions early: a correction cannot inherit a confirmation, a verifier without an account must never receive payment rows, and deletion cannot keep a linkable ledger by calling it anonymous. Each answer lives in SQL or the verifier.

We also learned to prefer an empty field to a wrong one. When the sentence reader is unsure, it leaves the detail for the worker. On 40 reserved synthetic sentences it read 39 amounts exactly, left one empty and got none wrong ([results](https://github.com/Slylem0/constancia/blob/main/docs/specs/016-say-it.md#round-two-measurements)). That measures typed text, not speech.

Two things went wrong. The [Basic backend pauses after inactivity](https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md), and our daily heartbeat called the wrong path: [eleven scheduled runs failed](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/ops/evidence/availability.md) before a manual run succeeded on December 21. We have not yet watched a real pause and resume. Dictation, reading aloud and lost signal have been tested in automated browsers, not on physical phones. And no real caregiver, client or landlord has used Constancia. A simulated walkthrough at 360 px found 16 issues and we fixed 13, but it involved no people. If we started again, we would put the demo in front of a worker, a paying household and a rental reviewer in the first week, and bring a Colombian labor and privacy lawyer into discovery. Any pilot result goes into this article with its sample size, including a no.

## What it costs to operate the app

The estimate for demo-scale traffic and about 300 AI letters a month is **USD 0 for Amplify Gen 3 Basic** (hosting, Postgres, auth, Data API, SSR) within its quotas, and **about USD 0.07 for Bedrock Nova Lite letters** ([ADR-001](https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/docs/decisions/ADR-001-plataforma-amplify.md), [Amplify pricing](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md)). CloudWatch Logs should stay at USD 0 within the shared 5 GB allowance, and GitHub Actions within its free minutes. Screenshot reading is not estimated, because we have not measured its image tokens. A cap of 100 model calls a day bounds letter spend near USD 0.75 a month, and AWS Budget alerts fire at USD 1 and USD 5. These are estimates, not a bill. Basic pauses at its quotas instead of charging overage, which protects the bill and could take the demo offline.
