import { expect, test, vi } from 'vitest'
import { monitor } from '../../src/lib/status/monitor'

const date = '2026-12-26T10:00:00Z'
test('AC-3 shares pending checks and failures for five minutes, then retries', async () => {
  const request = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce(Response.json({
    workflow_runs: [{ created_at: date, conclusion: 'failure' }],
  })).mockResolvedValueOnce(Response.json(date)).mockResolvedValueOnce(Response.json({}))
  const read = monitor(request, 'https://example.org', 'public')
  const [first, second] = await Promise.all([read(), read()])
  expect(first).toEqual(second)
  expect(first).toMatchObject({ answered: false, runs: [{ date, result: 'failure' }] })
  vi.useFakeTimers()
  try {
    vi.advanceTimersByTime(299000)
    expect(await read()).toEqual(first)
    expect(request).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(2000)
    expect(await read()).toMatchObject({ answered: true, runs: null })
    expect(request).toHaveBeenCalledTimes(4)
  } finally { vi.useRealTimers() }
})
test('AC-3 rejects false positives', async () => {
  const read = monitor(async () => Response.json('ok'), 'https://example.org', 'public')
  expect(await read()).toMatchObject({ answered: false, runs: null })
})
