import { createClient } from '@aws-amplifygen3/backend-client-js'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { isAiEnabled, modelTimeout } from '../../../lib/letter/model-config'
import { withinDeadline } from '../../../lib/screenshot/deadline'
import { maxUploadBytes } from '../../../lib/screenshot/limits'
import { parseModelProposal, readWithBedrock } from '../../../lib/screenshot/model'
import { prepareImage, readUpload, uploadLength } from '../../../lib/screenshot/upload'

export const runtime = 'nodejs'
export const maxDuration = 10

function respond(status: number, data: unknown = null) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } })
}

export function GET() {
  return respond(200, { enabled: isAiEnabled() })
}

export async function POST(request: Request) {
  const start = performance.now()
  const deadline = AbortSignal.timeout(modelTimeout - 250)
  const signal = AbortSignal.any([request.signal, deadline])
  let inputTokens = 0
  let outputTokens = 0
  let schemaFailure: 'schema' | 'invalid_json' | null = null

  async function read() {
    const bearer = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
    if (!bearer) return respond(401)
    if (!isAiEnabled()) return respond(503)
    const length = uploadLength(request)
    if (length > maxUploadBytes) return respond(413)
    if (!length) return respond(411)
    const link = request.headers.get('x-payment-link') ?? ''
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(link)) return respond(400)
    const endpoint = process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL ?? process.env.AMPLIFY_BACKEND_URL
    const key = process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
    if (!endpoint || !key) return respond(503)

    const user = createClient(endpoint, key, { webTokenProvider: async () => bearer,
      auth: { sessionStore: 'memory', crossTabSync: false }, db: { retry: false } })
    const profile = await user.rpc('my_profile').abortSignal(signal)
    if (profile.error) {
      if ([401, 403].includes(profile.status) || profile.error.code === '42501') return respond(401)
      return respond(503)
    }
    const worker = profile.data?.[0]?.user_id
    if (!worker) return respond(403)
    const bytes = await readUpload(request, signal)
    if (!bytes) return respond(415)

    const admin = createClient(endpoint, { awsCredentialsProvider: fromNodeProviderChain(), db: { retry: false } })
    signal.throwIfAborted()
    const quota = await admin.rpc('consume_screenshot_quota', { link_id: link, worker }).abortSignal(signal)
    if (quota.error) return respond(quota.error.code === '42501' ? 403 : 503)
    if (quota.data !== true) return respond(429)
    signal.throwIfAborted()
    const image = await prepareImage(bytes)
    if (!image) return respond(415)
    signal.throwIfAborted()

    const output = await readWithBedrock(image, signal)
    signal.throwIfAborted()
    inputTokens = output.inputTokens
    outputTokens = output.outputTokens
    const result = parseModelProposal(output.text)
    if (result.proposal) return respond(200, result.proposal)
    schemaFailure = result.reason
    return respond(502)
  }

  const response = await withinDeadline(read(), signal).catch(() => respond(deadline.aborted ? 504 : 503))
  console.info({ status: response.status, latency_ms: Math.round(performance.now() - start),
    input_tokens: inputTokens, output_tokens: outputTokens, schema_failure: schemaFailure })
  return response
}
