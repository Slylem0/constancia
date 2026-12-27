import { createHash } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { encode } from '../../../lib/proof/check'
import { issuerKeys } from '../../../lib/proof/issuer-keys'
import { issuePaper, signer } from '../../../lib/proof/server'
import type { Certificate } from '../../../lib/verifier/certificate'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 15

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
const maxBody = 1024 // bytes

function respond(status: number, data: unknown = null) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } })
}

/** Constant words only: no key, certificate, person or upstream message ever reaches the log. */
function refuse(status: number, reason: string) {
  console.info({ route: 'proof', status, reason })
  return respond(status)
}

/** Content-Length can be missing or wrong, so count bytes and stop at the limit. */
async function readBody(request: Request) {
  const reader = request.body?.getReader()
  const decoder = new TextDecoder()
  let text = ''
  for (let size = 0; reader;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBody) {
      await reader.cancel()
      throw Error('Too large')
    }
    text += decoder.decode(value, { stream: true })
  }
  return text + decoder.decode()
}

async function certificateId(request: Request) {
  let input: unknown
  try { input = JSON.parse(await readBody(request)) } catch { return }
  if (!input || typeof input !== 'object' || Object.keys(input).sort().join() !== 'certificate_id,consent') return
  const { certificate_id, consent } = input as Record<string, unknown>
  if (consent === true && typeof certificate_id === 'string' && uuid.test(certificate_id)) return certificate_id
}

export async function GET() {
  return respond(200, { enabled: typeof signer(issuerKeys) === 'object' })
}

export async function POST(request: Request) {
  const pin = signer(issuerKeys)
  if (typeof pin === 'string') return refuse(503, pin)
  const bearer = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!bearer) return respond(401)
  const certificate_id = await certificateId(request)
  if (!certificate_id) return respond(400)
  const endpoint = process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL ?? process.env.AMPLIFY_BACKEND_URL
  const key = process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  if (!endpoint || !key) return refuse(503, 'no_backend')

  let stored: { content?: unknown; digest?: unknown; expires_at?: unknown } | null
  try {
    const user = createClient(endpoint, key, { webTokenProvider: async () => bearer,
      auth: { sessionStore: 'memory', crossTabSync: false }, db: { retry: false } })
    const { data, error, status } = await user.rpc('export_certificate', { certificate_id })
    if (error) {
      if (error.code === 'PT404') return respond(404)
      if (error.code === 'PT409') return respond(409)
      if (error.code === 'PT429') return refuse(429, 'limit')
      if (error.code === '42501' || status === 401 || status === 403) return respond(401)
      return refuse(503, 'backend')
    }
    stored = data
  } catch {
    return refuse(503, 'backend')
  }

  // Trust nothing about the row until its own bytes reproduce the digest fixed at issuance.
  const { content: text, digest, expires_at } = stored ?? {}
  if (typeof text !== 'string' || typeof expires_at !== 'string'
    || createHash('sha256').update(text).digest('hex') !== digest) return refuse(503, 'digest')
  let content: Certificate
  try {
    content = JSON.parse(text)
    if (encode(content) !== text) return refuse(503, 'digest')
  } catch {
    return refuse(503, 'digest')
  }
  const expiry = Date.parse(expires_at)
  if (!(expiry > Date.now())) return respond(409)
  if (expiry > pin.until) return refuse(503, 'pin_ends_first')
  if (content.demo) return respond(422)
  try {
    return respond(200, issuePaper(content, new Date(expiry).toISOString(), pin.kid))
  } catch {
    return refuse(422, 'unsupported')
  }
}
