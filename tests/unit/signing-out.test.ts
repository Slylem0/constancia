import { createClient } from '@aws-amplifygen3/backend-client-js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { limitSignOut } from '../../src/lib/api/letter'

const flag = 'constancia.signing-out'
let storage: Map<string, string>
// Each import is another tab: its own memory, the same storage and locks.
const tab = async () => {
  vi.resetModules()
  return await import('../../src/lib/signing-out')
}

beforeEach(() => {
  storage = new Map()
  let tail: Promise<unknown> = Promise.resolve()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  })
  vi.stubGlobal('navigator', {
    locks: {
      request: (_: string, __: object, action: () => Promise<void>) => {
        const next = tail.then(action)
        tail = next.catch(() => undefined)
        return next
      },
    },
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('019 AC-4 a slow sign-out in one tab cannot end a session started in another', async () => {
  const [one, two] = [await tab(), await tab()]
  let session: string | undefined = 'old'
  let answer = () => {}
  one.markSignOut()
  const first = one.finishSignOut(() => new Promise<void>((resolve) => {
    answer = () => { session = undefined; resolve() }
  }))
  const second = vi.fn(async () => { session = undefined })
  const signIn = two.finishSignOut(second).then(() => { session = 'new' })
  await new Promise((resolve) => setTimeout(resolve))
  expect(session).toBe('old')
  answer()
  await Promise.all([first, signIn])
  expect(session).toBe('new')
  expect(second).not.toHaveBeenCalled()
})

test('019 AC-4 a sign-out without an answer says so and can be tried again', async () => {
  vi.useFakeTimers()
  const { markSignOut, finishSignOut, signOutPending } = await tab()
  markSignOut()
  const stuck = expect(finishSignOut(() => new Promise(() => {}))).rejects.toThrow('out.stuck')
  await vi.advanceTimersByTimeAsync(7_000)
  await stuck
  expect(signOutPending()).toBe(true)
  await finishSignOut(async () => undefined)
  expect(storage.has(flag)).toBe(false)
})

test('019 AC-4 a refused sign-out stays pending', async () => {
  const { markSignOut, finishSignOut, signOutPending } = await tab()
  markSignOut()
  await expect(finishSignOut(async () => { throw new Error('requestFailed') })).rejects.toThrow('out.stuck')
  expect(signOutPending()).toBe(true)
})

test('019 AC-4 the client never sends a refused sign-out again by itself', async () => {
  const sent = vi.fn(async () => Response.json({ code: 'DATABASE_UNAVAILABLE', message: 'busy' },
    { status: 503, headers: { 'retry-after': '1' } }))
  vi.stubGlobal('fetch', sent)
  const client = createClient('http://localhost:9', 'hpk_v1.local', { auth: { crossTabSync: false }, global: { fetch: limitSignOut } })
  const { error } = await client.auth.signOut()
  expect(error).not.toBeNull()
  await new Promise((resolve) => setTimeout(resolve, 1_300))
  expect(sent).toHaveBeenCalledTimes(1)
})

test('019 AC-4 a sign-out answer that stalls halfway is given up', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', async (_: string, init: RequestInit) => new Response(new ReadableStream({
    start: (body) => init.signal!.addEventListener('abort', () => body.error(new Error('aborted'))),
  })))
  const stuck = expect(limitSignOut('http://localhost:9/auth/sign-out')).rejects.toThrow()
  await vi.advanceTimersByTimeAsync(6_000)
  await stuck
})

test('019 AC-4 a tab that waited for another does not send a sign-out it has no time to finish', async () => {
  vi.useFakeTimers()
  const [one, two] = [await tab(), await tab()]
  one.markSignOut()
  const first = expect(one.finishSignOut(() => new Promise((_, reject) => { setTimeout(() => reject(new Error('aborted')), 6_000) })))
    .rejects.toThrow('out.stuck')
  const late = vi.fn(async () => undefined)
  const second = expect(two.finishSignOut(late)).rejects.toThrow('out.stuck')
  await vi.advanceTimersByTimeAsync(7_000)
  await Promise.all([first, second])
  expect(late).not.toHaveBeenCalled()
  expect(two.signOutPending()).toBe(true)
})
