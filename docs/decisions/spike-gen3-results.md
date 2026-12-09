# Amplify Gen 3 platform spike

The temporary `constancia-spike` app is in `us-east-1`, environment `preview`.
It uses the account's existing Amplify plan, with the backend capped at 1 BCU.
Basic is the default account plan. The CLI does not report the subscription
tier, and no plan settings were changed.
[AWS Amplify pricing and spend limits](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html)

Deployment `o3bwchmn6t` succeeded on 2026-12-08 at 03:12 UTC. The [preview](https://preview-ap3o--constancia-spike.amplify.app) returned HTTP 200 with the expected headings at `/` and `/v`. The site remains deployed.

The deployment includes the scaffold and a spike-only
`public.spike_probe()` RPC. The function returns the constant `1`, has no side
effects and grants execution to `anon`. Its migration lives only in the
disposable deployment checkout.

| ADR-002 risk | Result | Evidence |
| --- | --- | --- |
| Anonymous RPC counts as use | Confirmed for this Data API RPC | After 5½ minutes without data traffic, the anonymous call returned HTTP 200 and `1` in 2.486 seconds at 03:18 UTC. Branch `LastUsedAt` advanced from 03:15 to 03:20 UTC in the next sample. |
| Next.js build vCPU-hours | Metered usage unavailable from the CLI | The build step ran for 16.875 seconds of wall time, from 03:11:54.330 to 03:12:11.205 UTC. The build log shows Next.js 16.5.1 and adapter 1.1.0. The account usage dashboard is the source for metered vCPU-hours. |
| Idle and minimum awake backend capacity | Sleep behavior documented; awake minimum unmeasured | The environment applied `MaxBackendCapacityUnits: 1`. AWS documents zero compute while asleep after five minutes of inactivity. The branch counter read `0.0` BCU-hours before and after the call, during the documented reporting lag. The branch API exposes the aggregate counter and no instantaneous awake capacity. |
| Static files while SSR is paused | Documented behavior, live pause untested | The adapter manifest rewrites GET and HEAD to `/index.html` and `/v.html` under its static output. The deployed verifier returned HTTP 200 on a CloudFront cache miss with `cache-control: public, max-age=3600`. AWS documents separate delivery and compute quotas. Exhausting compute would pause SSR and block builds across the account. |
| Passwordless token in local tests | Confirmed | Mailpit OTP sign-in yields an access JWT. The DB test uses it to verify owner-only reads and an authenticated-only RPC through the Data API. |
| Nova Lite with `generateObject` | Uninvoked | Bedrock inference is metered separately. The model catalog lists Nova Lite as on-demand in `us-east-1`. The SDK imports were verified locally. The command below is opt-in. |

[AWS backend capacity](https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.html) ·
[AWS Amplify caching](https://docs.aws.amazon.com/amplify/latest/userguide/caching.html) ·
[AWS branch usage fields](https://docs.aws.amazon.com/sdkfornet/v4/apidocs/items/AmplifyGen3/TBranchDatabaseUsage.html)

## Cloud measurements

Read deployment timestamps and backend counters through the CLI. For a build
charge, take before and after snapshots of **Compute duration** on the
[Amplify usage page](https://console.aws.amazon.com/amplifygen3/plan/usage), with other
builds and SSR activity excluded. Build wall time is a different measurement.
Branch `LastUsedAt` is sampled over a window of a few minutes. Monthly
BCU-hours lag actual use by about an hour, so a short run can verify the
configured maximum and activity timestamp while the meter is still stale.

```bash
export PATH="$HOME/.local/bin:$PATH"
aws amplifygen3 deployment get --app constancia-spike -e preview --id o3bwchmn6t --region us-east-1 --query Steps.Build
aws amplifygen3 app get --app constancia-spike --region us-east-1 --query Backend.DatabaseUsage
aws amplifygen3 branch get --app constancia-spike -e preview --name source-upload --region us-east-1
```

The probe used the deployed backend's publishable key and the SDK without a
user session. The frontend smoke checks use the CDN host and do not contact
the backend. To repeat, leave the branch without data traffic for five minutes
and use this command from the repository root.

```bash
(
  set -e
  probe_info=$(aws amplifygen3 backend info --app constancia-spike -e preview --region us-east-1 --output json)
  AMPLIFY_BACKEND_URL=$(jq -er .BackendUrl <<< "$probe_info")
  AMPLIFY_BACKEND_PUBLISHABLE_KEY=$(jq -er .PublishableKey <<< "$probe_info")
  export AMPLIFY_BACKEND_URL AMPLIFY_BACKEND_PUBLISHABLE_KEY
  node --input-type=module <<'JS'
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'

const { data, error, status } = await createClientFromEnv().rpc('spike_probe')
console.log({ data, error, status })
if (error || data !== 1) process.exitCode = 1
JS
)
```

## Optional metered Nova Lite probe

This invokes Nova Lite once with a small structured-output task using the
current AWS CLI credential chain. Run only after approving the Bedrock charge
and confirming model access. Use a temporary directory to keep dependencies
outside the scaffold. AI SDK 6 exposes `generateObject`. The current AI SDK
documents `generateText` with `Output.object` for new integrations.
[Bedrock pricing](https://aws.amazon.com/bedrock/pricing/) ·
[AI SDK structured output](https://ai-sdk.dev/docs/reference/ai-sdk-core/output)

```bash
cd "$(mktemp -d /tmp/constancia-nova.XXXXXXXX)"
npm install ai@6.0.343 @ai-sdk/amazon-bedrock@4.0.222 @aws-sdk/credential-providers zod@4
PATH="$HOME/.local/bin:$PATH" node --input-type=module <<'JS'
import { generateObject } from 'ai'
import { createAmazonBedrock } from '@ai-sdk/amazon-bedrock'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { z } from 'zod'

const bedrock = createAmazonBedrock({
  region: 'us-east-1',
  credentialProvider: fromNodeProviderChain(),
})

const result = await generateObject({
  model: bedrock('amazon.nova-lite-v1:0'),
  mode: 'tool',
  schema: z.object({ message: z.string() }),
  prompt: 'Return the word ready in the message field.',
  maxOutputTokens: 128,
  maxRetries: 0,
})
console.log(result.object, result.usage)
JS
```
