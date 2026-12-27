# Constancia engineering runbook

## Local development

Use Node.js 22.12 or newer and npm 10 or newer. For full checks, run Docker
and put AWS CLI v2.43.4 or newer on your PATH. The local commands do not
require AWS account credentials.

```bash
export PATH="$HOME/.local/bin:$PATH" # If the newer AWS CLI is installed here
npm ci
npm run check
npx playwright install chromium
npm run dev
```

Leave `npm run dev` running and use another terminal for full checks.

```bash
npm run check:full
aws amplifygen3 local status
```

`npm run dev` starts the backend, Mailpit and Next.js. The CLI logs the URLs
and applies pending migrations. On Arch, if a system Node build reports
`LIBFFI_CALL_PLAN_8.4` when invoked by the AWS CLI, use an official Node 22
binary, or start this stack with
`LD_PRELOAD=/usr/lib/libffi.so.8 npm run dev` on a host with that system library.

The full check lints `public` and `private`, signs a unique local user in by
email OTP, checks row access and RPC grants through the Data API, and launches
a separate production build for desktop and mobile Playwright and axe checks.
The DB test cleans up its own user and SQL fixtures. Mail is available in the
Mailpit URL reported by `local status`.

- `npm run db:types` regenerates the schema types after a migration.
- `aws amplifygen3 local stop` stops the stack and preserves local data.
- `npm run db:reset` deletes local app data and auth users, reapplies migrations
  and runs the seed file. Confirm before running it.
- `npm run test:evals` is reserved for a future approved AI spec.

The GitHub Actions workflow runs both checks for pushes and pull requests.
The full job downloads AWS CLI v2, boots an isolated Docker backend and runs
without AWS secrets. Configure both jobs as required checks in the branch
ruleset for the merge gate.

## Deploy a fresh Basic preview

Confirm Basic in the Amplify console under **Amplify plan → Manage plan**.
Set a fresh app name in a disposable copy of the checkout when testing a new
app. Creation uses the account's existing plan and deploys use its allowance.

```bash
npm ci
npm run build
aws amplifygen3 app list --region us-east-1
aws amplifygen3 create --name constancia-spike --region us-east-1
aws amplifygen3 deploy -e preview --region us-east-1 --logs
npm run smoke -- "$PREVIEW_URL"
```

Set `PREVIEW_URL` to the CLI's `Visit:` URL. If the named app already exists,
skip creation and deploy only after confirming it is the intended app.
Record the deployment ID and smoke results.

```bash
aws amplifygen3 app get --app constancia-spike --region us-east-1
aws amplifygen3 deployment get --app constancia-spike -e preview --region us-east-1
```

Use the deployment's build log for failures and the Amplify console for
account-wide compute headroom. The backend has its own BCU allowance and can
pause after seven days of inactivity. If the team wants to reopen a backend
paused for inactivity, run
`aws amplifygen3 backend resume --app constancia-spike --region us-east-1`
and poll `app get` for `READY`. An exhausted allowance needs its monthly reset
before a Basic backend can resume.

## Judging window (Jan 16–Feb 12, 2027)

Record a baseline Jan 3, repeat Jan 15 and complete this checklist weekly through Feb 12.
Record UTC time, readings, remaining allowance and owner for each action. Keep account
identifiers and notification addresses private.

- [ ] In GitHub Actions, verify the last successful **scheduled** keep-alive is under
  36 hours old. Inspect both steps and compare backend Last used with the run time.
  Configure a missing-success alert at 36 hours and test delivery to the on-call owner.
  Anonymous traffic may not reset inactivity.
- [ ] Open the live sample from the deployed site in a private window and verify the
  certificate renders. Check the independent 30-minute static site monitor and existing
  backend error metrics. Avoid frequent database probes.
- [ ] In Amplify Basic usage, record consumption and projected month-end headroom for
  backend (100 BCU-hours), builds plus server compute (5 vCPU-hours or 400 GB-hours),
  CDN (1M requests or 100 GB), database (2 GB-month per account and 1 GiB per branch)
  and shared auth email (about 100/day). Confirm one BCU maximum and paid overage off.
  Apply the following actions to each meter.
  - At 50%, review the daily trend and remove unnecessary traffic and preview builds.
  - At 80%, notify Pablo and check daily. **Freeze builds** when either shared compute
    meter reaches 80%. Defer releases until reset. Limit optional work on affected services.
  - At 100%, stop affected work, report the outage and verify the reset or restored
    capacity before resuming. Check static delivery before suggesting the demo.
    CDN exhaustion can affect the demo too. Never enable paid overage as recovery.
- [ ] Verify 14-day retention on each CloudWatch log group and review ingestion against
  the 5 GB monthly planning allowance. Review model usage including screenshot tokens.
  Confirm USD 1 and USD 5 actual-spend budget recipients and delivery. Alerts cannot cap
  spending. Disable AI for zero incremental spend and use manual entry and standard letters.

### Recovery

In Actions, select **Keep production backend awake** and choose **Enable workflow**
if disabled. Verify the default branch schedule and all three [variables](deploy.md#keep-alive-workflow).
Inspect failed step logs and confirm both steps on the next scheduled run.
For an inactivity pause, follow [Resume an inactive backend](deploy.md#resume-an-inactive-backend),
wait for READY and repeat the live sample check. A heartbeat cannot resume a paused backend.
For depleted BCU-hours, wait until the first day of the next UTC month before resuming.

### Daily app limits

At midnight in Bogotá (America/Bogota), each user's allowances reset for five
certificates, ten screenshot reads, three AI letters and twenty new letter rows.
Existing links and saved letters remain usable. At midnight UTC, the shared pool
of 100 model slots for screenshots and letters resets.

## Public changes and status

After publication, check the deployed revision against `git log origin/main --format='%h %as %s'`.
Prepend the date and a unique key to `src/app/changes/page.tsx`, with the commit ID in a comment.
Add matching `front.<key>` and `front.<key>Body` strings in both catalogs. Describe what a person
can do or which defect was fixed. Leave unpublished branches out. Run
`node scripts/letter-evals --record-mock`, check both languages and run the front-door tests.

The status page shares one check per server process for five minutes, including failures.
It shows the seven most recent scheduled runs separately from the historical incident.
See [availability evidence](evidence/availability.md) before updating that account.
