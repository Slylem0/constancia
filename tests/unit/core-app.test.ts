import { afterEach, expect, test, vi } from 'vitest'
import { authDeadline } from '../../src/components/core-app'

afterEach(() => { vi.useRealTimers() })

test('AC-30 ignores a late session after eight seconds', async () => {
  vi.useFakeTimers()
  const session = Promise.withResolvers<string>()
  const apply = vi.fn()
  const result = authDeadline(session.promise).then(apply)
  const failure = expect(result).rejects.toThrow('sessionUnavailable')
  await vi.advanceTimersByTimeAsync(7999)
  await vi.advanceTimersByTimeAsync(1)
  await failure
  session.resolve('late')
  await session.promise
  expect(apply).not.toHaveBeenCalled()
})

test('AC-30 reports rejected method discovery immediately', async () => {
  await expect(authDeadline(Promise.reject(new Error('network')))).rejects.toThrow('sessionUnavailable')
})
