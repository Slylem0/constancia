import { createHash, randomUUID } from 'node:crypto'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server'
import { createClient } from '@aws-amplifygen3/backend-client-js'

export function accountDeletionBackend() {
  const url = process.env.AMPLIFY_BACKEND_URL
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('Account deletion backend unavailable')
  const origin = new URL(url).origin
  const admin = createServerAdmin({ baseUrl: `${origin}/auth` })
  const service = createClient(origin, { awsCredentialsProvider: fromNodeProviderChain() })
  const caller = (token: string, proof?: string) => createClient(origin, key, {
    webTokenProvider: () => token,
    db: { retry: false },
    global: proof ? { headers: { 'x-constancia-deletion-proof': proof } } : undefined,
  })

  async function removeAuthUser(userId: string) {
    const { error } = await admin.deleteUser({ userId })
    if (!error || error.code === 'USER_NOT_FOUND' || error.status === 404) return true
    await admin.revokeUserSessions({ userId })
    return false
  }

  async function finishDeletions() {
    const { data, error } = await service.rpc('pending_auth_deletions')
    if (error) throw new Error('Auth deletion sweep unavailable')
    const ids = data as string[]
    const results = await Promise.allSettled(ids.map(removeAuthUser))
    return results.filter(result => result.status === 'fulfilled' && result.value).length
  }

  const verifyCode = async (email: string, code: string) => {
    const verifier = createClient(origin, key, {
      auth: { authMode: 'token', sessionStore: 'memory', crossTabSync: false },
      global: { headers: { origin } },
    })
    return verifier.auth.signIn.emailOtp({ email, otp: code })
  }

  async function authorize(userId: string) {
    const proof = randomUUID()
    const { error } = await service.rpc('authorize_account_deletion', {
      user_id: userId, code_digest: createHash('sha256').update(proof).digest('hex'),
    })
    if (error) throw new Error('Account deletion authorization unavailable')
    return proof
  }

  return { caller, verifyCode, authorize, removeAuthUser, finishDeletions }
}
