import { accountDeletionBackend } from '../../../../lib/server/account-deletion'

export const runtime = 'nodejs'

const failure = (error: string, status: number) => Response.json({ error }, { status })

export async function POST(request: Request) {
  const bearer = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!bearer) return failure('sign_in_required', 401)
  const body: unknown = await request.json().catch(() => null)
  const code = body && typeof body === 'object' && 'code' in body ? body.code : null
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return failure('invalid_code', 400)

  let backend: ReturnType<typeof accountDeletionBackend>
  let revokeFreshSession: (() => Promise<unknown>) | undefined
  let userId: string
  let receipt: { deletion_id: string; deleted_at: string }
  try {
    backend = accountDeletionBackend()
    const identity = await backend.caller(bearer).rpc('account_deletion_identity')
    if (identity.error?.message === 'account_deleted') {
      await backend.finishDeletions().catch(() => undefined)
      return failure('account_deleted', 409)
    }
    if (identity.error || !identity.data) {
      return identity.status >= 500 || identity.status === 0
        ? failure('deletion_failed', 503) : failure('sign_in_required', 401)
    }
    const { id, email } = identity.data as { id: string; email: string }
    userId = id

    const attempt = await backend.reserveAttempt(userId)
    if (!attempt) return failure('otp_attempt_limit', 429)
    const verified = await backend.verifyCode(email, code)
    const session = verified.data?.session
    if (session) revokeFreshSession = verified.revokeSession
    if (verified.error && ((verified.error.status ?? 0) >= 500 || verified.error.status === 0)) {
      await backend.releaseAttempt(attempt)
      return failure('deletion_failed', 503)
    }
    if (verified.error || session?.user.id !== userId) return failure('invalid_code', 400)
    await backend.releaseAttempt(attempt)

    const proof = await backend.authorize(userId)
    const result = await backend.caller(session.access_token, proof).rpc('delete_my_account')
    if (result.error || !result.data) {
      // A gateway failure can lose the response to a committed transaction.
      const state = await backend.caller(bearer).rpc('account_deletion_identity')
      if (state.error?.message === 'account_deleted') {
        await backend.finishDeletions().catch(() => undefined)
        return failure('account_deleted', 409)
      }
      return failure('deletion_failed', 500)
    }
    receipt = result.data as typeof receipt
    if (!receipt.deletion_id) return failure('account_deleted', 409)
    revokeFreshSession = undefined
  } catch {
    return failure('deletion_failed', 500)
  } finally {
    await revokeFreshSession?.().catch(() => undefined)
  }

  if (!await backend.removeAuthUser(userId).catch(() => false)) {
    console.warn('auth_delete_deferred', receipt.deletion_id)
  }
  await backend.finishDeletions().catch(() => undefined)
  return Response.json(receipt)
}
