# Production operations

Live URL: https://constancia.amplify.app

The app uses Amplify Gen 3 Basic in `us-east-1`. Its backend capacity ceiling is one BCU. Only use demo data in this environment.

## Deploy the current worktree

```bash
export PATH="$HOME/.local/bin:$PATH"
npm ci
aws amplifygen3 deploy --app constancia --env production --region us-east-1 --logs
```

The source upload applies pending files in `migrations/`. Confirm the deployment reports backend `READY` and the expected migration list. Smoke-test the routes with `npm run smoke -- https://constancia.amplify.app`, then check `/join` and `/confirm` with curl.

## Roll back

List production deployments and choose the last known-good ID. Roll back with the CLI, then verify the URL and backend readiness.

```bash
aws amplifygen3 deployment list --app constancia --env production --region us-east-1
aws amplifygen3 rollback --app constancia --env production --deployment <DEPLOYMENT_ID> --region us-east-1
```

## Resume an inactive backend

```bash
aws amplifygen3 backend resume --app constancia --env production --region us-east-1
aws amplifygen3 app get --app constancia --region us-east-1
```

Wait for backend status `READY`. A Basic backend paused after inactivity resumes within its existing allowance. If the allowance is exhausted, wait for its monthly reset.

## Check usage and cost

```bash
aws amplifygen3 app get --app constancia --region us-east-1 --query Backend.DatabaseUsage
aws amplifygen3 branch list --app constancia --env production --region us-east-1
```

Review the Amplify Gen 3 plan usage page for metered build compute and backend BCU-hours. Keep Basic selected, backend maximum at one BCU, and paid add-ons disabled. The configured plan includes free-tier allowances. Track actual use in the account dashboard.

## Keep-alive workflow

Set these GitHub repository variables under Settings → Secrets and variables → Actions → Variables. Both are public configuration values.

- `AMPLIFY_BACKEND_URL`: production backend endpoint from `aws amplifygen3 backend info --app constancia --env production --region us-east-1`.
- `AMPLIFY_BACKEND_PUBLISHABLE_KEY`: production publishable key from the same command.

The daily workflow calls only anonymous `heartbeat()`. That call also runs the idempotent expired-invitation purge.
