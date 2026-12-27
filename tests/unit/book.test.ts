import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Api, PaymentValues, WitnessLink } from '../../src/lib/api'
import * as book from '../../src/lib/offline/book'

const values: PaymentValues = { date: '2026-12-08', amount_minor: 7134500, currency: 'COP', method: 'cash' }
const draft = (key: string) => ({ key, link: 'link', values })
let saved: Map<string, unknown>

// One object store with ordered, atomic transactions, as IndexedDB promises them.
function database() {
  let tail = Promise.resolve()
  const db = {
    close() {},
    transaction() {
      const tx: Record<string, unknown> & { oncomplete?: () => void; onabort?: () => void; error: null } = { error: null }
      const jobs: (() => void)[] = []
      let copy: Map<string, unknown>
      let aborted = false
      const ask = (work: () => unknown) => {
        const request: { result?: unknown; onsuccess?: () => void } = {}
        jobs.push(() => {
          request.result = work()
          request.onsuccess?.()
        })
        return request
      }
      tx.abort = () => {
        aborted = true
      }
      tx.objectStore = () => ({
        get: (key: unknown) => ask(() => structuredClone(copy.get(JSON.stringify(key)))),
        getAllKeys: () => ask(() => [...copy.keys()].map((key) => JSON.parse(key))),
        put: (value: unknown, key: unknown) => ask(() => void copy.set(JSON.stringify(key), structuredClone(value))),
        delete: (key: unknown) => ask(() => void copy.delete(JSON.stringify(key))),
      })
      tail = tail.then(async () => {
        copy = new Map(saved)
        for (;;) {
          await new Promise((resolve) => setImmediate(resolve))
          const job = jobs.shift()
          if (!job || aborted) break
          job()
        }
        if (aborted) return tx.onabort?.()
        saved = copy
        tx.oncomplete?.()
      })
      return tx
    },
  }
  return {
    open() {
      const request: { result?: unknown; onsuccess?: () => void } = {}
      queueMicrotask(() => {
        request.result = db
        request.onsuccess?.()
      })
      return request
    },
  }
}

function locks() {
  let tail: Promise<unknown> = Promise.resolve()
  return {
    request: <T>(_: string, action: () => Promise<T>) => {
      const next = tail.then(action)
      tail = next.catch(() => undefined)
      return next
    },
  }
}

const server = (record: Api['record'], id = 'ana') =>
  ({ session: async () => ({ id }), record: vi.fn(record) }) as unknown as Api
const drafts = async () => (await book.current())?.drafts
const stored = (owner = 'ana') => saved.has(JSON.stringify(['book', owner]))

beforeEach(async () => {
  saved = new Map()
  vi.stubGlobal('indexedDB', database())
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('navigator', { onLine: true, locks: locks() })
  await book.selectAccount('ana')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test.each(['record', 'session'] as const)('019 AC-5 a %s call with no answer lets go of the drafts', async (stuck) => {
  await book.enqueue('ana', draft('d1'))
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const api = server(() => new Promise(() => {}))
  if (stuck === 'session') api.session = () => new Promise(() => {})
  const sending = book.send('ana', api)
  await vi.waitFor(() => expect(vi.getTimerCount()).toBeGreaterThan(0))
  if (stuck === 'record') await vi.waitFor(() => expect(api.record).toHaveBeenCalled())
  await vi.advanceTimersByTimeAsync(10_000)
  expect((await sending).size).toBe(0)
  vi.useRealTimers()
  // Without a session answer nothing left the phone, so the draft is still only waiting.
  expect((await drafts())!.map((row) => row.issue)).toEqual([stuck === 'record' ? 'out.unknown' : undefined])
  await book.discard('ana')
  expect(await drafts()).toEqual([])
})

test('019 AC-1 a draft saved when other tabs cannot be told is still saved, not an error', async () => {
  vi.stubGlobal('BroadcastChannel', undefined)
  await book.enqueue('ana', draft('d1'))
  expect(await drafts()).toHaveLength(1)
})

test('019 AC-4 deletion erases only that person, in this phone', async () => {
  await book.enqueue('ana', draft('d1'))
  await book.selectAccount('luz')
  await book.erase('ana')
  expect(stored()).toBe(false)
  expect((await book.current())?.owner).toBe('luz')
})

test('019 AC-4 signing out forgets client names, but never a waiting draft', async () => {
  const links = [{ id: 'link', worker_id: 'ana', status: 'active', display_name: 'Margaret Collins' }] as WitnessLink[]
  await book.remember('ana', links)
  await book.release('ana')
  expect([...saved.values()]).toEqual([])
  await book.selectAccount('ana')
  await book.remember('ana', links)
  await book.enqueue('ana', draft('d1'))
  await book.release('ana')
  expect(await book.current()).toBeUndefined()
  expect(JSON.stringify([...saved])).not.toContain('Margaret Collins')
  await book.selectAccount('ana')
  expect(await drafts()).toHaveLength(1)
})

test.each([true, false])('019 AC-5 without Web Locks a draft added while another is sent survives, delivered %s', async (ok) => {
  vi.stubGlobal('navigator', { onLine: true })
  await book.enqueue('ana', draft('d1'))
  const api = server(async (_link, _values, key) => {
    if (key === 'd1') await book.enqueue('ana', draft('d2'))
    if (ok) return 'id-' + key
    throw Error('offline')
  })
  await book.send('ana', api)
  expect((await drafts())!.map((row) => [row.key, row.issue])).toEqual(ok ? [] : [['d1', 'out.unknown'], ['d2', undefined]])
  expect(api.record).toHaveBeenCalledTimes(ok ? 2 : 1)
})

test('019 AC-5 without Web Locks an edit made while sending is kept and never lost', async () => {
  vi.stubGlobal('navigator', { onLine: true })
  await book.enqueue('ana', draft('d1'))
  const edited = { ...draft('d1'), values: { ...values, amount_minor: 100 } }
  let calls = 0
  const api = server(async () => {
    if (calls++) throw Error('out.mismatch')
    await book.enqueue('ana', edited, 'd1')
    return 'id'
  })
  await book.send('ana', api)
  expect(await drafts()).toEqual([{ ...edited, issue: 'out.mismatch' }])
})

test('019 AC-4 an account erased while sending does not come back', async () => {
  vi.stubGlobal('navigator', { onLine: true })
  await book.enqueue('ana', draft('d1'))
  const api = server(async () => {
    await book.erase('ana')
    throw Error('offline')
  })
  await expect(book.send('ana', api)).rejects.toThrow('out.session')
  expect(stored()).toBe(false)
})

test.each([
  ['referenceNotAllowed', 'referenceNotAllowed'],
  ['invalidAmount', 'invalidAmount'],
  ['paymentLimit', 'paymentLimit'],
  ['offline', 'out.unknown'],
  ['requestFailed', 'out.unknown'],
])('019 AC-5 %s is kept as %s', async (message, issue) => {
  await book.enqueue('ana', draft('d1'))
  await book.send('ana', server(async () => { throw Error(message) }))
  expect((await drafts())![0].issue).toBe(issue)
})

test.each([undefined, 'luz'])('019 AC-4 a session found gone keeps drafts for 30 days, never names, next account %s', async (next) => {
  const links = [{ id: 'link', worker_id: 'ana', status: 'active', display_name: 'Margaret Collins' }] as WitnessLink[]
  await book.remember('ana', links)
  await book.enqueue('ana', draft('d1'))
  await book.selectAccount(next)
  expect(stored()).toBe(true)
  expect(JSON.stringify([...saved])).not.toContain('Margaret Collins')
  const day = 24 * 60 * 60 * 1000
  const now = Date.now()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now + 29 * day)
  await book.selectAccount(next)
  expect(stored()).toBe(true)
  clock.mockReturnValue(now + 31 * day)
  await book.selectAccount(next)
  expect(stored()).toBe(false)
  clock.mockRestore()
})

test('019 AC-4 signing in again keeps the drafts, however long they waited', async () => {
  await book.enqueue('ana', draft('d1'))
  await book.release('ana')
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 90 * 24 * 60 * 60 * 1000)
  await book.selectAccount('ana')
  await book.selectAccount('ana')
  expect(await drafts()).toHaveLength(1)
  clock.mockRestore()
})
