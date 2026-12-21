import { afterEach, expect, it, vi } from 'vitest'
import { consumeDestination, signInRoot } from '../../src/lib/sign-in-destination'

const join = '/join#i=' + 'af'.repeat(32)
const confirm = '/confirm#p=109b51a3-78db-4aa2-823c-e6eade3cf092'
const origin = 'https://app.test'

function start(path: string, storage = new Map<string, string>()) {
  vi.stubGlobal('window', {
    location: new URL(path, origin),
    localStorage: {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
  })
  expect(signInRoot()).toBe(origin + '/')
  return storage
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it.each([join, confirm])('AC-29 resumes once in this browser (%s)', path => {
  const storage = start(path)
  expect(storage.size).toBe(1)
  expect(consumeDestination()).toBe(path)
  expect(consumeDestination()).toBeNull()
  expect(storage.size).toBe(0)
})

it.each(['/', '/sign-in'])('AC-29 starts fresh at %s', path => {
  start(path, start(join))
  expect(consumeDestination()).toBeNull()
})

it.each(['//other.test' + join, '/other', join + '&x', '/join#p=1', '/confirm#p=abc', '/join#i=abc'])(
  'AC-29 discards an unsupported destination %s', path => {
    const storage = start(join)
    const [key, value] = [...storage][0]
    storage.set(key, value.replace(join, path))
    expect(consumeDestination()).toBeNull()
    expect(storage.size).toBe(0)
  },
)

it.each([-1, 1800000])('AC-29 checks the creation time (%i ms)', age => {
  vi.useFakeTimers()
  const storage = start(join)
  vi.setSystemTime(Date.now() + age)
  expect(consumeDestination()).toBeNull()
  expect(storage.size).toBe(0)
})

it('AC-29 returns home without browser storage', () => {
  vi.stubGlobal('window', { location: new URL(join, origin), get localStorage() { throw Error() } })
  expect(signInRoot()).toBe(origin + '/')
  expect(consumeDestination()).toBeNull()
})
