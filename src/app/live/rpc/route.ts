import { z } from 'zod'

const input = z.strictObject({
  action: z.enum(['create', 'reverse', 'join', 'read', 'record', 'correct', 'confirm']),
  token: z.union([z.uuid(), z.string().regex(/^[A-F0-9]{12}$/)]).optional(),
  value: z.literal([1, 2, 45000, 50000]).optional(),
})

// Content-Length can be missing or wrong. Count the bytes and stop at the limit.
async function readBody(request: Request) {
  const reader = request.body?.getReader()
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > 256) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value, { stream: true })
  }
  return JSON.parse(text)
}

// The phone cannot reach the computer's localhost. Forward only this anonymous RPC,
// never the visitor's account cookies, headers or choice of destination.
export async function POST(request: Request) {
  const origin = process.env.AMPLIFY_BACKEND_URL ?? process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL
  const apikey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY
  if (!origin || !apikey) return new Response(null, { status: 503 })
  if (request.headers.get('content-type') !== 'application/json') return new Response(null, { status: 400 })
  const parsed = input.safeParse(await readBody(request).catch(() => null))
  if (!parsed.success) return new Response(null, { status: 400 })
  try {
    const result = await fetch(new URL('/rest/rpc/live_room', origin), {
      method: 'POST', headers: { apikey, 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed.data), signal: AbortSignal.timeout(6000), redirect: 'error',
    })
    return Response.json(await result.json(), { status: result.status, headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return new Response(null, { status: 503 })
  }
}
