import { accountDeletionBackend } from '../../../../lib/server/account-deletion'

export const runtime = 'nodejs'

export async function POST() {
  try {
    await accountDeletionBackend().finishDeletions()
    return new Response(null, { status: 204 })
  } catch {
    return new Response(null, { status: 503 })
  }
}
