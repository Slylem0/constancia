# ADR-001: Platform — the new AWS Amplify (Gen 3) on Basic

- Status: Accepted (Pablo, 2026-12-07)
- Date: 2026-12-07

> Checked 2026-12-07 against primary sources. Each statement carries its URL.
> **[NOT CONFIRMED]** has no primary-source confirmation and must be checked before building. What is marked **[INFERENCE]** is our reasoning, not a quote.

## Context

`AGENTS.md` assumes **Amplify Gen 2** (Cognito/AppSync/DynamoDB/Lambda, `amplify/` in TypeScript). The researcher noted that the hackathon calls for "the new AWS Amplify." The two generations do not share a backend, so we need to choose our platform before writing specs.

### 1. The new Amplify

- **Name.** In the documentation it is "AWS Amplify (Amplify Gen 3)"; in marketing, "the new AWS Amplify". It was announced on **30 Nov 2026** with the title "Reintroducing AWS Amplify". — https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html · https://aws.amazon.com/about-aws/whats-new/2026/11/reintroducing-aws-amplify-for-web-apps/ According to the FAQ, it is "the next generation of Amplify rather than a separate product". — https://aws.amazon.com/amplify/faqs/
- **Components.** Hosting (CDN, SSR, middleware) and **one backend per app** with three components behind a single endpoint: **managed PostgreSQL**, **Auth on managed Better Auth**, and a **PostgREST-compatible Data API**. SQL migrations define tables and Postgres RLS defines permissions. Each environment (`preview`, `production`) stores its data on a separate branch. — https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html
- **Native integrations.** Three services have first-party integrations: **Amazon S3, Aurora DSQL, and Amazon Bedrock**. Amplify exposes them through environment variables and scopes permissions per session without credentials. Other services use custom integrations. — https://docs.aws.amazon.com/amplify/latest/userguide/integrations.md · https://docs.aws.amazon.com/amplify/latest/userguide/integrations-first-party.md
- **No Lambda or AI Kit functions.** The FAQ says that Gen 2 must be chosen "if you need real-time GraphQL subscriptions, DynamoDB, Lambda functions, or full CDK control" — https://aws.amazon.com/amplify/faqs/. The description of the official skill `aws-amplify` (catalog v3, consulted with `aws agent-toolkit search-skills --search-query amplify`) also classifies the "AI Kit" as Gen 2. **[INFERENCE]** In Gen 3 the server logic (e.g. calling Bedrock) lives on the paths or server actions of the SSR framework, which use the compute quota.
- **Language and framework.** Detects the framework and brings SSR for Next.js, Nuxt, Astro and SvelteKit, among others. — https://aws.amazon.com/about-aws/whats-new/2026/11/reintroducing-aws-amplify-for-web-apps/ · https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html The configuration lives in `amplify.jsonc` and `migrations/`. There is no CDK, CloudFormation or IAM JSON. Keep `.secrets/` and `amplify.local.json` out of the repo. — https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md
- **CLI.** It is an AWS CLI v2 subcommand and requires Node 22.12+ and npm 10+. — https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md
  ```bash
  aws amplifygen3 create --name my-app            # creates the app and writes amplify.jsonc
  aws amplifygen3 local backend add               # or: aws amplifygen3 local init --type fullstack
  aws amplifygen3 local migration create --description "create notes"
  aws amplifygen3 local run                       # backend local en Docker o Finch
  aws amplifygen3 deploy                          # deploys to the preview environment
  aws amplifygen3 deploy --env production
  aws amplifygen3 integration connect bedrock --name my-ai --app my-app --arn <modelo> --env preview --env production
  ```
  It deploys from GitHub/GitLab or from the local machine. — https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html
- **Regions.** It is available in nine regions, including us-east-1, us-east-2 and us-west-2. — https://aws.amazon.com/about-aws/whats-new/2026/11/reintroducing-aws-amplify-for-web-apps/
- **Our environment.** The local version, `aws-cli/2.37.9`, **does not have**  `amplifygen3` and returns "Found invalid choice 'amplifygen3'". We need to update the CLI. **[NOT CONFIRMED]** We could not confirm the earliest CLI version with `amplifygen3`. The docs say "latest".

### 2. Gen 2 support and hackathon eligibility

- **Gen 2 is still supported.** "Amplify Gen 2 and Amplify Hosting continue to be supported, and your existing apps keep running." AWS recommends the new Amplify for new projects. Gen 1 reaches end of life May 1, 2027. — https://aws.amazon.com/amplify/faqs/ · https://docs.amplify.aws/
- **Gen 2 uses different billing.** The Amplify Hosting guide, which covers Gen 2, says it "only charges you for what you use" — https://docs.aws.amazon.com/amplify/hosting/userguide/welcome.html. The USD 0 Basic plan belongs to the new Amplify. **[INFERENCE]** A new Gen 2 account uses the general AWS credit model (Free plan with USD 100 + 100 for six months, https://aws.amazon.com/free/) instead of a dedicated Amplify free tier.
- **Hackathon requirements.** The page says "Build it as a web app with **the new AWS Amplify**" and links to the launch announcement. It requires "A web app deployed on AWS Amplify, **built on the Amplify free tier**". — https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas
- **[NOT CONFIRMED]** If Gen 2 is disqualified. Today the Rules and Terms appear as "coming soon" / "coming Dec 7 at official launch" (same URL). The wording clearly points to the new Amplify and Basic plan. The Rules must be reread when published.

### 3. Free plan (Basic): limits and what happens when they are exhausted

Sources: https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md and https://aws.amazon.com/amplify/pricing

| Concept (monthly, unless stated) | Basic (USD 0) |
|---|---|
| Compute SSR + **builds** (shared) | 5 vCPU-hours · 400 GB-hours |
| CDN | 1 M requests · 100 GB transfer |
| Backend compute | 100 BCU-hours **per backend** (max. 1 BCU; sleeps after 5 min without traffic and does not charge while sleeping) |
| Database storage | 2 GB-months per account · 1 GiB cap per branch |
| Apps / environments per app / backends / branches | 25 / 2 / 2 / 10 |
| Firewall | DDoS and basic managed rules. **No rate limiting** (is Pro) |
| Overage | **Not available in Basic**: "The Basic plan never charges you for Amplify usage" (https://aws.amazon.com/amplify/faqs/) |

What happens when you exhaust each quota (pricing.md and https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md):
- **Compute:** the SSR is paused, the builds are blocked and apps cannot be created until the reset (day 1, UTC).
- **CDN or transfer:** "Your website stops serving" up to reset or a plan upgrade.
- **BCU-hours:** the backend pauses and stops serving the API. Run `aws amplifygen3 backend resume` to resume it manually. On Basic, this works only after the monthly reset.
- **1 GiB per branch:** pause that the reset does not lift. Delete data or the branch.
- **Critical risk: inactivity.** "On the free plan, none of the backend's branches has been used for **7 days**" results in a pause, and "**a request doesn't resume it**" (backend-capacity.md). The pricing guide confirms: "On the Basic plan, Amplify pauses backends after 7 days of inactivity". Weeks may pass without guaranteed use between submission (January 15) and the winner announcement (week of February 22). A paused backend renders the app unresponsive and disqualifies the entry.
- **[NOT CONFIRMED]** What counts as "used": if a request to the Data API or a login resets the counter (`aws amplifygen3 app get` shows "Last used").Test this in the first week.
- **[NOT CONFIRMED]** How much vCPU time a build uses. The 5 vCPU-hours include the builds, so many deploys can exhaust the compute. Measure it with `aws amplifygen3 app get` after the first deployments.

### 4. AI in the new Amplify

- Bedrock is connected as a first-party integration, with `aws amplifygen3 integration connect bedrock`. Amplify injects `BEDROCK_REGION` and `BEDROCK_MODEL_ID` and grants `bedrock:InvokeModel*`  **only on the fixed model**. First, the model must be invoked once by hand to enable it in the account. The official example uses the AI SDK (`@ai-sdk/amazon-bedrock`) with `fromNodeProviderChain()`. — https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-bedrock.md
- **It is charged separately.** "Amazon Bedrock usage is billed separately from your Amplify plan" (https://aws.amazon.com/amplify/faqs/), and the plan does not cover connected resources such as S3 or Bedrock (https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md).
- **Bedrock has no inference free tier.**  **[NOT CONFIRMED]** That the credits of the AWS Free plan (up to USD 200 / 6 months) cover Bedrock. The page says that Bedrock is "Available on both plans", but does not say whether credits cover it. — https://aws.amazon.com/free/
- On-demand prices in us-east-1 by 1K tokens, from the public price API (https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.json, accessed on 2026-12-07; pricing page: https://aws.amazon.com/bedrock/pricing/):

  | Model | Input / 1K | Output / 1K |
  |---|---|---|
  | Amazon Nova Micro | USD 0.000035 | USD 0.00014 |
  | Amazon Nova Lite | USD 0.00006 | USD 0.00024 |
  | Amazon Nova 2 Lite | USD 0.00033 | USD 0.00275 |
  | Claude 3 Haiku | USD 0.00025 | (not extracted) |

### 5. Amplify skill in the AWS Agent Toolkit

- **What is the Toolkit.** The AWS layer for code agents (Claude Code, Codex, Kiro...): the AWS MCP server, skills, plugins and rule files. **It has no additional cost.** — https://docs.aws.amazon.com/agent-toolkit/latest/userguide/what-is-agent-toolkit.html
- **The skill.** It is called `aws-amplify` (v3 in the catalogue, category `aws-core`). It teaches the agent the CLI `amplifygen3` and requires the agent to ask for confirmation before deploying `production`, deleting or deactivating the access control. — https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md
- **Installation.** Requires AWS CLI ≥ 2.35.0. — https://docs.aws.amazon.com/agent-toolkit/latest/userguide/aws-cli.md
  ```bash
  aws agent-toolkit add-skill --skill-name aws-amplify --agent claude-code
  aws agent-toolkit add-skill --skill-name aws-amplify --agent codex
  # restart the agent
  aws agent-toolkit list-installed-skills          # nombre, agente y ruta de cada skill
  ```
  The valid values of `--agent` come from `aws agent-toolkit add-skill help` locally: `claude-code`, `codex`, `kiro`, `cursor`, `universal`... Alternatives include the plugin `aws-core` in Claude Code (`/plugin install aws-core@claude-plugins-official`) or `codex plugin marketplace add aws/agent-toolkit-for-aws`. — https://aws.amazon.com/products/developer-tools/agent-toolkit-for-aws/
- **Local state today.**  `list-installed-skills` shows 125 entries (e.g. `aws-auth` and `amazon-bedrock` for Claude Code) but **none `aws-amplify`**. It is not yet installed.
- **Submission evidence.**  **[NOT CONFIRMED]** The page only says "Proof that The Amplify skill was installed in the AWS Agent Toolkit" and does not set the format. **[INFERENCE]** We will use the documented path (`aws agent-toolkit add-skill`), because `list-installed-skills` lists only what was installed with those commands. We will save its output and capture, and show it in the README and the video.

## Options

1. **New Amplify (Gen 3), Basic plan**
   - In favor: it is what the call names ("the new AWS Amplify", "Amplify free tier") and is what the skill `aws-amplify` teaches first. It costs USD 0 without overage possible, is the product that AWS wants to show (criterion "technical execution in Amplify") and the Postgres + RLS + migrations model is simple and testable.
   - Against: the product is a week old and has a small community. It does not have Lambda, AI Kit, real time or rate limiting in Basic. The backend is **paused at 7 days without use** and when exhausting BCU-hours, without resuming with traffic. The compute (5 vCPU-h) is shared with the builds.
2. **Amplify Gen 2 (assuming `AGENTS.md`).**
   - In favor: it is mature, familiar to the team and agents, and offers AI Kit, Lambda, DynamoDB and Cognito.
   - Against this: the call asks for the new one and the Rules are not published, so there is a risk of disqualification or low score in "Amplify execution". Nor does it have a clear "Amplify free tier" in new accounts: it is pay-as-you-go billing with credits.
3. **Hybrid:** frontend in the new Amplify and backend Gen 2. The FAQ supports it as a migration step.
   - Against this: it doubles the complexity and does not clarify the requirement of the free tier. We discard it.

## Decision

We propose **option 1: new AWS Amplify (Gen 3) on the Basic plan in us-east-1**. This is what is literally requested by the call and the mandatory skill. Risks of availability are mitigated as follows:

1. **Keep the site available during a backend pause.** The home page and demo must load from CDN even if the backend is paused and show a degraded state, not an error.
2. **Keep-alive.** An automated daily ping to the Data API so that the backend never reaches 7 days without use. First you have to confirm what counts as "used". **[INFERENCE]** If we use a GitHub Actions cron, GitHub disables the programmed workflows after 60 days without activity in the repo. From 15 Jan to 22 Feb is about 38 days, so fine, but we write it down. The alternative is EventBridge Scheduler in the account.
3. **Manual monitoring.** Someone on the team checks weekly `aws amplifygen3 app get` until 28 Feb and knows how to execute `aws amplifygen3 backend resume`. We activate alerts of 50/80/100 % of the plan.
4. **Limit builds in `production`.** Iterate in `preview` and measure vCPU usage per build.
5. **Bounded AI use.** If a spec requires AI, use Bedrock with **one fixed model** (Nova Micro or Nova Lite), a per-request token limit, per-user daily quotas in Postgres, and an **AWS Budget** with alerts at USD 1 and USD 5. Include AI only if a spec needs it.

This decision **conflicts with `AGENTS.md`** ("Amplify Gen 2", "Cognito/AppSync/DynamoDB"). The ADR leaves that document as it was. The orchestrator must update it if this decision is accepted.

## Consequences

**Benefits.** Amplify stays at USD 0 without overage fees, meets the hackathon’s platform requirement, and supports preview URLs per environment and rollback.

**Tradeoffs.** We give up Lambda, AI Kit, DynamoDB, Cognito, and our experience with Gen 2. We have to learn a week-old product and monitor availability through February.

**Estimated monthly cost** (assumed: demo and pilot traffic of about 5,000 page views/month and about 2,000 AI calls/month with 1,500 input tokens and 500 output tokens each, less than 100 MB of data):

| Service | Estimated use | Free limit | Cost/month |
|---|---|---|---|
| Amplify Basic (hosting, SSR, Postgres, Auth, Data API) | < 50,000 CDN requests, < 1 GB, ~10–20 BCU-h (plus ~3 BCU-h keep-alive) | 1 M requests, 100 GB, 100 BCU-h, 5 vCPU-h | **USD 0** (no overage possible) |
| Bedrock, Nova Micro | 3 M tokens input, 1 M output | No free tier [NOT CONFIRMED if credit is covered] | $0.25 |
| Bedrock, Nova Lite (alternative) | Same | Same | $0.42 |
| Bedrock, Nova 2 Lite (alternative) | Same | Same | $3.74 |
| CloudWatch Logs | < 1 GB | 5 GB/month | USD 0 |
| S3 (only if a spec asks) | < 1 GB | Not included in the plan | ~USD 0.03 [NOT CONFIRMED, price unverified] |
| AWS Budgets (2 budgets) | — | **[NOT CONFIRMED]** whether it is still free | USD 0 |
| **Total** | | | **USD 0 without AI · < USD 1 with Nova Micro or Lite** |

**Pending before moving to "accepted":**
- [ ] Reread the hackathon Rules and Terms when published. Is Gen 2 allowed? What format is required for skill installation evidence?
- [ ] Update the AWS CLI and install `aws-amplify` with `--agent claude-code` and `--agent codex`. Save the `list-installed-skills` output as evidence.
- [ ] Test in a disposable app what resets the 7-day counter and how many vCPU-h a build consumes.
- [ ] Confirm whether the AWS Free plan credits cover Bedrock, or whether the account needs the Paid plan.
- [ ] Update `AGENTS.md` (Gen 2 → new Amplify) if this ADR is accepted.
