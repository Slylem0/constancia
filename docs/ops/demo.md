# Public demo certificate

Judge link: <https://constancia.amplify.app/v#t=007qWIreR-yJStdoSeWe2lkOngqXaEzUocBRqaHUQBQ>

After the production migration is deployed, export `DEMO_WORKER_EMAIL`,
`DEMO_WITNESS_ALBA_EMAIL` and `DEMO_WITNESS_LUZ_EMAIL` as three dedicated,
team-controlled demo inboxes. Each address must end its local part with
`+constancia-demo` (for example, `worker+constancia-demo@example.test`).
An address already associated with an account in the saved demo fixture is also accepted.
The script checks all addresses before creating any sign-in users, and the database
enforces the same rule before creating demo profiles. Run this from the repository with the team's Amplify CLI
credentials and copy the printed URL to this page and the README.

```bash
node scripts/seed-demo.mjs production https://constancia.amplify.app \
  "$DEMO_WORKER_EMAIL" "$DEMO_WITNESS_ALBA_EMAIL" "$DEMO_WITNESS_LUZ_EMAIL"
```

The script creates missing verified sign-in users and initializes demo profiles, two
witness links and synthetic COP payments. The fixture includes a disputed payment and
a corrected, confirmed payment. Existing real profiles cause the operation to fail.
Use the same addresses in the same order on reruns. The seed reuses the fixture and its
active certificate. It issues a fresh 90-day certificate if the previous one is no
longer active. Keep team inbox access private and share the certificate URL with judges. The public demo certificate token is intentionally
stored in plaintext in the private seed table so reruns can print the same judge URL.

Open the URL in a signed-out browser. Check the Demo data banner, confirmation totals,
two witnesses and the paper code. The seed uses the same ledger, hash chain and
verification paths as the app on Amplify Basic, with no additional services or cost.
The marked fixture separates the demo of both-party confirmation from participant
history and gives judges a direct path to verify it.

## Check cache headers locally

Start a production build with `npm run build` and `npm run start`. With the
default port, check the judge route and a hashed asset from its HTML:

```bash
curl -I http://localhost:3000/v
asset=$(curl -fsS http://localhost:3000/v | grep -oE '/_next/static/[^" ]+\.js' | sed -n '1p')
curl -I "http://localhost:3000$asset"
```

The HTML should return `Cache-Control: no-cache`; Next.js serves the hashed asset
with `Cache-Control: public, max-age=31536000, immutable`.

## Run the real browser journey locally

Install dependencies with `npm ci` and Chromium with `npx playwright install chromium`.
In a dedicated worktree, create the gitignored `amplify.local.json` with a
`project.name` unique to that checkout. Start the Gen 3 stack and its own Next.js
dev server with the isolated ports below. Mailpit SMTP uses the next free port
assigned by Amplify.

```bash
env -u AI_ENABLED -u AMPLIFY_BACKEND_URL -u AMPLIFY_BACKEND_PUBLISHABLE_KEY \
  -u NEXT_PUBLIC_AMPLIFY_BACKEND_URL -u NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY \
  PORT=3400 aws amplifygen3 local run --port 3401 --db-port 5832 --gui-port 54723 --mail-port 8425
```

If the CLI's bundled libffi breaks Node, put an npm wrapper that runs
`env -u LD_LIBRARY_PATH /absolute/path/to/npm "$@"` on `PATH` before starting
Amplify. Keep `AI_ENABLED` unset in both the shell and local Next.js env files.

Once the dev server is ready, run `npm run test:e2e:real` in a second terminal.
If you used different ports, set `REAL_E2E_URL` and `REAL_E2E_MAILPIT_URL` to the
dev-server and Mailpit URLs reported by Amplify. Each run creates fresh synthetic
accounts in local Postgres and reads their email codes from that stack's Mailpit
API. The Chromium journey uses a 360 px Spanish worker, an English desktop
payer, and a separate signed-out verifier. It exercises the same co-confirmation
and certificate checks shown in the demo and uses no Bedrock calls.

Stop the frontend with Ctrl+C and run `aws amplifygen3 local stop` from that
worktree when finished. The mocked suite still runs with `npx playwright test`.
