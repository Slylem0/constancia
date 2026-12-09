# Public demo certificate

Judge link: `<DEMO_CERTIFICATE_URL>`

After the production migration is deployed, export `DEMO_WORKER_EMAIL`,
`DEMO_WITNESS_ALBA_EMAIL` and `DEMO_WITNESS_LUZ_EMAIL` as three dedicated,
team-controlled demo inboxes. Run this from the repository with the team's Amplify CLI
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
longer active. Keep team inbox access private and share the certificate URL with judges.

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
