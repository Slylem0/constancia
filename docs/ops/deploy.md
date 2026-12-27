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

If a deployment fails with `the edge would not serve`, a generated route rule is too long.
`scripts/split-routes.mjs` runs after the adapter and shortens the known case. Rehearse a release that adds
pages with `aws amplifygen3 deploy --app constancia -e preview --region us-east-1 --logs`, then run the smoke test
on the preview URL. The preview has its own database.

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

Set these GitHub repository variables under Settings → Secrets and variables → Actions → Variables. All three are public configuration values.

- `AMPLIFY_BACKEND_URL`: production backend endpoint from `aws amplifygen3 backend info --app constancia --env production --region us-east-1`.
- `AMPLIFY_BACKEND_PUBLISHABLE_KEY`: production publishable key from the same command.
- `CONSTANCIA_APP_URL`: production site origin (`https://constancia.amplify.app`).

At 12:17 UTC daily, the five-minute job posts anonymously to `/rest/rpc/heartbeat`
on the backend. This purges expired invitations and must return a 2xx JSON timestamp.
Even if that fails, the job posts to `/api/account/finish-deletions` on the app to
retry pending account deletions. Both requests allow 20 seconds per attempt and two
retries for transient failures. A successful sweep cannot mask a failed heartbeat.

## Gradual rollout on Pro or Pro Plus

Basic serves production updates immediately. If the account moves to Pro or
Pro Plus, an authorized operator can choose one preset for future production
deployments. Set `canary-10pct-15m` to send 10% of viewers to the candidate for
15 minutes before moving to 100%, or use `linear-10pct-3m` to add 10 percentage
points every three minutes.

```bash
aws amplifygen3 env edit --rollout canary-10pct-15m --env production --app constancia --region us-east-1
aws amplifygen3 env get --env production --app constancia --region us-east-1
```

After approval for a production release, use the normal deploy command above.
Keep the schema compatible with both releases because both can serve traffic
after pending migrations apply. Use the returned deployment ID to inspect the
split and get the candidate URL.

```bash
aws amplifygen3 deployment get --id "$deployment_id" --env production --app constancia --region us-east-1
npm run smoke -- "$candidate_url"
```

Smoke-test the candidate URL directly and observe production errors and latency
throughout the rollout. The schedule advances automatically. If checks fail,
the authorized release operator can abort the in-progress rollout to return
traffic to the stable deployment. Database migrations require their own recovery
procedure.

```bash
aws amplifygen3 deployment abort --env production --app constancia --region us-east-1
```

[AWS Amplify gradual deployment guide](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-your-app-gradual-deployments.html)
