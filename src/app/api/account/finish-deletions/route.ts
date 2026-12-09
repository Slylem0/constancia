import { accountDeletionBackend } from '../../../../lib/server/account-deletion'

export const runtime = 'nodejs'

export async function POST() {
  try {
    return Response.json({ count: await accountDeletionBackend().finishDeletions() })
  } catch {
    return Response.json({ error: 'sweep_unavailable' }, { status: 503 })
  }
}
