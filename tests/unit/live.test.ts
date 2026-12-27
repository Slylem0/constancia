import { expect, test, vi } from 'vitest'
import { shouldPoll } from '../../src/lib/live/poll'

test('AC-6 poll only visible unfinished rooms', () => {
  expect(shouldPoll(false, 0)).toBe(true)
  expect(shouldPoll(true, 0)).toBe(false)
  expect(shouldPoll(false, 45000)).toBe(false)
})

test('AC-6/7/9 only the waiting copy polls and delays increase', async () => {
  const { waitDelay, retryDelay, waiting } = await import('../../src/lib/live/poll')
  expect([0, 15000, 60000].map(waitDelay)).toEqual([1500, 3000, 6000])
  expect([0, 1, 2, 8].map(retryDelay)).toEqual([1000, 2000, 4000, 16000])
  for (const [amount, original, workerWaits] of [[null,null,false],[45000,45000,true],[50000,45000,false]] as const) {
    for (const worker of [true,false]) {
      expect(waiting({ worker, amount, original, joined: true, total: 0 })).toBe(worker === workerWaits)
    }
  }
})

test('AC-6 the proxy stops reading an oversized body without a declared length', async () => {
  const { POST } = await import('../../src/app/live/rpc/route')
  vi.stubEnv('AMPLIFY_BACKEND_URL', 'http://localhost:1')
  vi.stubEnv('AMPLIFY_BACKEND_PUBLISHABLE_KEY', 'test')
  const forward = vi.fn(async () => Response.json({ total: 0 }))
  vi.stubGlobal('fetch', forward)
  const call = (body: BodyInit) => POST(new Request('http://localhost/live/rpc', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body, duplex: 'half',
  } as RequestInit))
  try {
    let pulled = 0
    const padding = new TextEncoder().encode(' '.repeat(1024))
    const endless = new ReadableStream({
      pull(controller) {
        if (++pulled > 100) controller.close()
        else controller.enqueue(padding)
      },
    })
    expect((await call(endless)).status).toBe(400)
    expect(pulled).toBeLessThan(5)
    expect((await call('{"action":')).status).toBe(400)
    expect(forward).not.toHaveBeenCalled()
    expect((await call('{"action":"create"}')).status).toBe(200)
    expect(forward).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  }
})
