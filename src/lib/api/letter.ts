import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { BackendConfig } from './index'
import type { Letter, LetterAction, LetterCertificate, LetterInput } from '../letter/types'

type Client = ReturnType<typeof createClient>
let browserClient: Client | undefined

/** The client cannot cancel a sign-out: it sends it again after a busy database, and a late end clears whatever
 *  session exists by then. So here it is sent once and answered in full, or fails, within a limit shorter than
 *  the one in `signing-out.ts`, which keeps other tabs waiting meanwhile and tries again later. */
export async function limitSignOut(input: RequestInfo | URL, init?: RequestInit) {
  const url = input instanceof Request ? input.url : String(input)
  if (!new URL(url).pathname.endsWith('/sign-out')) return fetch(input, init)
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), 6_000)
  try {
    const response = await fetch(input, { ...init, signal: stop.signal })
    if (response.status >= 500) throw new TypeError('sign-out was not completed')
    await response.clone().arrayBuffer()
    return response
  } finally {
    clearTimeout(timer)
  }
}

export function connectLetterClient(config: BackendConfig, locale: 'en' | 'es-CO'): Client {
  const client = createClient(config.url, config.key, {
    auth: { locale: locale === 'es-CO' ? 'es' : 'en' },
    ...typeof window !== 'undefined' && { global: { fetch: limitSignOut } },
  })
  if (typeof window !== 'undefined') browserClient = client
  return client
}

export async function readLetterCertificate(client: Client, id: string) {
  const { data, error } = await client.from('certificate')
    .select('worker_id,content,digest,expires_at,revoked_at,withdrawn_at')
    .eq('id', id).maybeSingle().overrideTypes<LetterCertificate, { merge: false }>()
  if (error) throw error
  return data
}

export async function findLetter(client: Client, input: LetterInput) {
  const { data, error } = await client.rpc('find_letter', { certificate_id: input.constancia_id,
    letter_language: input.language, letter_purpose: input.purpose })
  if (error) throw error
  return data as Letter | null
}

export function letterClient() {
  if (!browserClient) throw new Error('accessDenied')
  return browserClient
}

export async function requestLetter(input: LetterInput, action: LetterAction) {
  const { data } = await letterClient().auth.getSession()
  const token = data?.session?.access_token
  if (!token) throw new Error('accessDenied')
  try {
    const response = await fetch('/api/letter', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(25_000),
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'x-letter-action': action },
      body: JSON.stringify(input),
    })
    if (response.status >= 500) return null
    if (response.status === 409) throw new Error('letter.inactive')
    if (response.status === 429) throw new Error('letter.rowLimit')
    if (response.status === 404) throw new Error('letter.notFound')
    if (!response.ok) throw new Error('requestFailed')
    return await response.json() as Letter
  } catch (error) {
    if (error instanceof TypeError || error instanceof DOMException) return null
    throw error
  }
}
