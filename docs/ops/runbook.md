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
