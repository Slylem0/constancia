import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearDestination, consumeDestination, purgeDestinations, startSignIn } from '../../src/lib/sign-in-destination'

const join = '/join#i=' + 'af'.repeat(32)
const confirm = '/confirm#p=109b51a3-78db-4aa2-823c-e6eade3cf092'
const origin = 'https://app.test'
const owner = 'owner@example.test'
const prefix = 'constancia.signInDestination.'

function storage() {
  const data = new Map<string, string>()
  return {
    get length() { return data.size },
    key: (index: number) => [...data.keys()][index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { location: new URL(join, origin), localStorage: storage(), sessionStorage: storage() })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

async function start(path: string, email?: string) {
  vi.stubGlobal('window', { ...window, location: new URL(path, origin) })
  let callback = ''
  await startSignIn(email, async url => { callback = url })
  const id = new URL(callback).searchParams.get('resume')
  expect(id).toMatch(/^[0-9a-f-]{36}$/)
  expect(callback).toBe(origin + '/?resume=' + id)
  return id!
}

it('AC-29 resumes only the matching account and attempt once', async () => {
  const first = await start(join, ' OWNER@Example.test ')
  const second = await start(confirm, 'other@example.test')
  expect(first).not.toBe(second)
  expect(consumeDestination(null, owner)).toBeNull()
  expect(consumeDestination(crypto.randomUUID(), owner)).toBeNull()
  expect(consumeDestination(first, 'other@example.test')).toBeNull()
  expect(consumeDestination(second, 'OTHER@example.test')).toBe(confirm)
  expect(consumeDestination(first, owner)).toBe(join)
  expect(consumeDestination(first, owner)).toBeNull()
  expect(window.localStorage.length).toBe(0)
})

it('AC-29 keeps Google in the original tab', async () => {
  const id = await start(confirm)
  expect(window.localStorage.getItem(prefix + id)).toBeNull()
  const original = window
  vi.stubGlobal('window', { ...window, sessionStorage: storage() })
  expect(consumeDestination(id, owner)).toBeNull()
  vi.stubGlobal('window', original)
  expect(consumeDestination(id, owner)).toBe(confirm)
  expect(consumeDestination(id, owner)).toBeNull()
})

it.each(['/', '/sign-in', 'sign-out'])('AC-29 clears pending attempts on %s', async path => {
  const google = await start(join)
  const email = await start(confirm, owner)
  if (path === 'sign-out') clearDestination()
  else {
    vi.stubGlobal('window', { ...window, location: new URL(path, origin) })
    await startSignIn(owner, async url => { expect(url).toBe(origin + '/') })
  }
  expect(consumeDestination(google, owner)).toBeNull()
  expect(consumeDestination(email, owner)).toBeNull()
})

it.each(['//other.test' + join, '/other', join + '&x', '/join#p=1', '/confirm#p=abc', '/join#i=abc'])(
  'AC-29 discards an unsupported destination %s', async path => {
    const id = await start(join, owner)
    const key = prefix + id
    const stored = window.localStorage
    stored.setItem(key, stored.getItem(key)!.replace(join, path))
    expect(consumeDestination(id, owner)).toBeNull()
    expect(stored.getItem(key)).toBeNull()
  },
)

it.each([-1, 1800000])('AC-29 checks the creation time (%i ms)', async age => {
  const id = await start(join, owner)
  vi.setSystemTime(Date.now() + age)
  purgeDestinations()
  expect(window.localStorage.getItem(prefix + id)).toBeNull()
  expect(consumeDestination(id, owner)).toBeNull()
})

it.each([owner, undefined])('AC-29 cleans up failed and abandoned attempts (%s)', async email => {
  const id = await start(join, email)
  const store = email ? window.localStorage : window.sessionStorage
  await expect(startSignIn(email, async () => { throw Error('failed') })).rejects.toThrow('failed')
  expect(store.length).toBe(1)
  vi.advanceTimersByTime(1800000)
  expect(store.getItem(prefix + id)).toBeNull()
})

it('AC-29 returns home without browser storage', async () => {
  vi.stubGlobal('window', { location: new URL(join, origin), get localStorage() { throw Error() } })
  await startSignIn(owner, async url => { expect(url).toBe(origin + '/') })
  expect(consumeDestination(crypto.randomUUID(), owner)).toBeNull()
})
