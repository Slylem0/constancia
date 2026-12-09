import { setTimeout as delay } from 'node:timers/promises'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { findLetter, readLetterCertificate } from '../../../lib/api/letter'
import { callBedrock } from '../../../lib/letter/bedrock'
import { generateLetter } from '../../../lib/letter/generate'
import { certificateStatus, purposes, type Letter, type LetterAction, type LetterInput } from '../../../lib/letter/types'
import type { Certificate } from '../../../lib/verifier/certificate'

export const runtime = 'nodejs'
export const maxDuration = 25

function validInput(value: unknown): value is LetterInput {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 3) return false
  const { constancia_id, language, purpose } = value as Partial<LetterInput>
  return typeof constancia_id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(constancia_id) &&
    (language === 'en' || language === 'es-CO') && !!purpose && purposes.includes(purpose)
}

function respond(status: number, data: unknown = null) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } })
}

export async function POST(request: Request) {
  const start = Date.now()
  const deadline = start + 23_000
  const input: unknown = await request.json().catch(() => null)
  const action = request.headers.get('x-letter-action') ?? 'open'
  if (!validInput(input) || !['open', 'standard', 'regenerate'].includes(action)) return respond(400)
  const { constancia_id } = input
  const bearer = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!bearer) return respond(401)
  const endpoint = process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL ?? process.env.AMPLIFY_BACKEND_URL
  const key = process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  if (!endpoint || !key) return respond(503)
  try {
    const user = createClient(endpoint, key, { webTokenProvider: async () => bearer,
      auth: { sessionStore: 'memory', crossTabSync: false }, db: { retry: false } })
    const snapshot = await readLetterCertificate(user, constancia_id)
    if (!snapshot) return respond(404)
    if (certificateStatus(snapshot) !== 'active' || !snapshot.content) return respond(409)
    function savedResponse(previous: Letter) {
      console.info({ constancia_id, origin: previous.origin, model_id: previous.model_id,
        prompt_version: previous.prompt_version, input_tokens: 0, output_tokens: 0,
        latency_ms: Date.now() - start, rejection_rules: [] })
      return respond(200, { ...previous, notice: previous.notice === 'quota' ? null : previous.notice })
    }
    if (action === 'open') {
      const previous = await findLetter(user, input)
      if (previous) return savedResponse(previous)
    }
    const admin = createClient(endpoint, { awsCredentialsProvider: fromNodeProviderChain(), db: { retry: false } })
    const enabled = process.env.AI_ENABLED === 'true'
    let openQuota = false
    if (enabled && action === 'open') {
      const { data, error } = await admin.rpc('reserve_letter_open', {
        certificate_id: constancia_id, worker: snapshot.worker_id,
        letter_language: input.language, letter_purpose: input.purpose,
      })
      if (error) throw error
      if (data === 'pending' || data === 'stored') {
        do {
          const previous = await findLetter(user, input)
          if (previous) return savedResponse(previous)
          if (data === 'stored') break
          const current = await readLetterCertificate(user, constancia_id)
          if (!current) return respond(404)
          if (certificateStatus(current) !== 'active') return respond(409)
          await delay(400, undefined, { signal: request.signal })
        } while (Date.now() < deadline)
        return respond(503)
      }
      openQuota = data === 'allowed'
    }
    const draft = await generateLetter(input, JSON.parse(snapshot.content) as Certificate, snapshot.digest,
      action as LetterAction, {
        enabled,
        model: callBedrock,
        async quota() {
          if (action === 'open') return openQuota
          const { data, error } = await admin.rpc('consume_letter_quota', {
            certificate_id: constancia_id, worker: snapshot.worker_id,
          })
          if (error) throw error
          return data === true
        },
        log: event => console.info(event),
      })
    const { data, error } = await admin.rpc('store_letter', { worker: snapshot.worker_id,
      replace_existing: action !== 'open', draft })
    if (error) throw error
    return respond(200, data)
  } catch (cause) {
    const code = (cause as { code?: string } | null)?.code
    const status = code === 'PT404' ? 404 : code === 'PT409' ? 409 : code === 'PT429' ? 429 : 503
    console.info({ constancia_id, status, error_code: status === 503 ? 'unexpected' : code,
      origin: null, model_id: null, prompt_version: null, input_tokens: 0, output_tokens: 0,
      latency_ms: Date.now() - start, rejection_rules: [] })
    return respond(status)
  }
}
