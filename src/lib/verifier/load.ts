import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { Certificate } from './certificate'
import { canonicalize, fingerprint } from './integrity'

export type Verification =
  | { status: 'loading' | 'not_found' | 'paused' | 'network' | 'mismatch' }
  | { status: 'expired' | 'revoked' | 'withdrawn'; date: string }
  | { status: 'active'; certificate: Certificate; digest: string }

export async function loadCertificate(
  endpoint: string, key: string, token: string, signal: AbortSignal,
): Promise<Verification> {
  if (!endpoint || !key) return { status: 'paused' }
  // The RPC client can return a rejected fetch as an error result instead of throwing.
  let failure: Verification = { status: 'paused' }
  try {
    const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(8_000)])
    const client = createClient(endpoint, key, {
      auth: { authMode: 'token', sessionStore: 'memory', crossTabSync: false },
      db: { retry: false },
      global: { fetch: (input, init) => fetch(input, {
        ...init, credentials: 'omit', cache: 'no-store', signal: requestSignal,
      }).catch(error => {
        failure = { status: 'network' }
        throw error
      }) },
    })
    const { data, error } = await client.rpc('verify_certificate', { token }).abortSignal(requestSignal)
    if (error || !data) return failure
    if (data.status === 'not_found') return { status: 'not_found' }
    if (data.status === 'expired' || data.status === 'revoked' || data.status === 'withdrawn') {
      return { status: data.status, date: data.date }
    }
    if (data.status !== 'active') return { status: 'paused' }

    if (!data.chain_intact) return { status: 'mismatch' }
    let certificate: Certificate
    let canonical: string
    try {
      certificate = JSON.parse(data.content)
      canonical = canonicalize(certificate)
    } catch {
      return { status: 'mismatch' }
    }
    if (await fingerprint(canonical) !== data.digest) return { status: 'mismatch' }
    return { status: 'active', certificate, digest: data.digest }
  } catch {
    return failure
  }
}
