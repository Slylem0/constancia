# ADR-004 — Amplify Gen 3 platform features

**Status** — Preview blocked at preflight, 2026-12-10.

Keep Constancia on Amplify Gen 3 Basic under ADR-001. The approved sequence
stopped at step 1 because Amplify requires an app-level identity provider and
the operational brief prohibits auth changes. The team provider is included
in Basic and grants website access through IAM Identity Center. Before enabling
the gate, have the app owner authorize provider setup and verify that the
eligible Identity Center users match the intended pilot team. The gate covers
website traffic. Backend data remains governed by the application's sign-in
and RLS. The preview has no active deployment or URL. See the
[CLI preflight evidence](../ops/evidence/2026-12-10-gen3.md).

| Feature | Decision and cost |
|---|---|
| Preview deploy and access control | Pending provider setup. Team access is included in Basic at USD 0/month. Builds consume the account's shared 5 vCPU-hour monthly allowance. No deploy or seed was run. |
| Access and firewall logs | No delivery settings were changed. Basic supports firewall request logs. CloudWatch bills log ingestion, archive storage and Logs Insights separately above the shared 5 GB free allowance. AWS's US East pricing example lists USD 0.50/GB for standard ingestion and USD 0.03/GB-month for archive storage. The CLI enables seven-day retention for these CloudWatch log groups. |
| GitHub PR deployments | Pending. If the connector is unauthorized, installation requires AWS Console and GitHub sign-in. Connecting through `app edit --git` also sets production branch tracking and can enable production deploys on push, so it requires a separate approved change. |
| Gradual deployment | Operator procedure documented. Requires at least Pro (USD 20/month). |
| Production metrics | Pending. The preflight record contains no measured production values. |

A gated preview supports pilot privacy (impact) and exercises a separate Gen 3
environment, migrations and the hosting identity gate (technical execution).
The evidence file gives judges verifiable status (communication). The
demonstration would show how Constancia pairs its co-confirmed payment
workflow with an isolated, team-gated test environment using native Gen 3
features (originality).

Sources: [Amplify plans and costs](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html),
[CloudWatch pricing](https://aws.amazon.com/cloudwatch/pricing/), and
[gradual deployment](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-your-app-gradual-deployments.html).

## Update 2026-12-16
Pablo approved and completed the GitHub App installation for `Slylem0/constancia`. `app edit --git` now tracks
`main` for production (deploy on push) and every other branch for `preview` (deploy on push and on pull requests;
fork pull requests stay disabled so untrusted code never builds with the environment role). Access and firewall
logs are on for both environments at 100 % sampling to CloudWatch, 7-day retention, expected cost USD 0.
