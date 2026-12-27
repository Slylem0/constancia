import { expect, test } from 'vitest'
import { currentVersion, statusOf, versionHistory } from '../../src/lib/demo/ledger'
import { correctedId, exerciseId, exercise, periodFrom, periodTo, sampleDates, samplePayments, sampleSummary } from '../../src/lib/demo/sample'

// The shared sample of spec 012 (AC-5, AC-6): the tour and the database seed use exactly these figures.

test('20 confirmed payments of COP 100,000 between June 1 and November 30, 2026, split 3/4/3/3/4/3', () => {
  expect([periodFrom, periodTo]).toEqual(['2026-06-01', '2026-11-30'])
  expect(sampleDates).toEqual([
    '2026-06-05', '2026-06-15', '2026-06-25',
    '2026-07-04', '2026-07-11', '2026-07-18', '2026-07-25',
    '2026-08-05', '2026-08-15', '2026-08-25',
    '2026-09-05', '2026-09-15', '2026-09-25',
    '2026-10-04', '2026-10-11', '2026-10-18', '2026-10-25',
    '2026-11-05', '2026-11-15', '2026-11-25',
  ])
  const payments = samplePayments()
  expect(payments).toHaveLength(20)
  expect(payments.map(statusOf)).toEqual(Array(20).fill('confirmed'))
  expect(payments.map(payment => currentVersion(payment)!.amount_minor)).toEqual(Array(20).fill(10000000))
  const perMonth = new Map<string, number>()
  for (const payment of payments) {
    const month = currentVersion(payment)!.date.slice(0, 7)
    perMonth.set(month, (perMonth.get(month) ?? 0) + 1)
  }
  expect([...perMonth.values()]).toEqual([3, 4, 3, 3, 4, 3])
  expect(sampleSummary).toEqual({ count: 20, total_minor: 200000000, months: 6, clients: 2 })
  // Every date is inside the period, and the current version carries the date.
  for (const payment of payments) {
    const { date } = currentVersion(payment)!
    expect(date >= periodFrom && date <= periodTo).toBe(true)
  }
})

test('clients alternate in date order, starting with Susan Mitchell: ten payments each', () => {
  const clients = samplePayments().map(payment => payment.client)
  expect(clients).toEqual(Array.from({ length: 20 }, (_, index) => index % 2 === 0 ? 'alba' : 'luz'))
  expect(clients.filter(client => client === 'alba')).toHaveLength(10)
  expect(clients.filter(client => client === 'luz')).toHaveLength(10)
})

test('012 AC-6: June 15 is the corrected payment: 110,000 by Emily Carter, Margaret Collins corrects to 100,000, Emily Carter confirms v2', () => {
  const payments = samplePayments()
  const corrected = payments[1]
  expect(corrected.id).toBe(correctedId)
  expect(corrected.client).toBe('luz')
  expect(corrected.versions.map(version => [version.number, version.author, version.amount_minor, version.date]))
    .toEqual([[1, 'marisol', 11000000, '2026-06-15'], [2, 'luz', 10000000, '2026-06-15']])
  expect(versionHistory(corrected).map(({ kind, actor, version, amount_minor }) => [kind, actor, version, amount_minor]))
    .toEqual([
      ['recorded', 'marisol', 1, 11000000],
      ['corrected', 'luz', 2, 10000000],
      ['confirmed', 'marisol', 2, 10000000],
    ])
  // Only version 2 counts, once. Version 1 keeps its history and no confirmation from the client.
  expect(statusOf(corrected)).toBe('confirmed')
  expect(corrected.versions[0].confirmations.map(entry => entry.actor)).toEqual(['marisol'])
  // The other 19 payments have one version.
  expect(payments.filter(payment => payment.versions.length === 1)).toHaveLength(19)
})

test('the tour exercise is a separate COP 100,000 payment on December 5, 2026, outside the period', () => {
  expect(exercise).toMatchObject({ id: exerciseId, client: 'luz', amount_minor: 10000000, date: '2026-12-05' })
  expect(exercise.date > periodTo).toBe(true)
  expect(samplePayments().some(payment => payment.id === exerciseId)).toBe(false)
})

test('samplePayments returns a fresh copy each time, so one tab can never change another', () => {
  const first = samplePayments()
  const second = samplePayments()
  expect(first).toEqual(second)
  expect(first).not.toBe(second)
  expect(first[0]).not.toBe(second[0])
})

test('the list groups by month, newest first, with the confirmed subtotal of each', async () => {
  const { groupByMonth } = await import('../../src/lib/demo/months')
  const months = groupByMonth(samplePayments())
  expect(months.map(group => [group.month, group.payments.length, group.confirmed, group.confirmed_minor])).toEqual([
    ['2026-11', 3, 3, 30000000], ['2026-10', 4, 4, 40000000], ['2026-09', 3, 3, 30000000],
    ['2026-08', 3, 3, 30000000], ['2026-07', 4, 4, 40000000], ['2026-06', 3, 3, 30000000],
  ])
  expect(months[0].payments.map(payment => currentVersion(payment)!.date)).toEqual(['2026-11-25', '2026-11-15', '2026-11-05'])
  // A declared payment is listed but never added to the confirmed subtotal.
  const declared = groupByMonth([{ id: 'x', client: 'luz', versions: [{ number: 1, amount_minor: 5, date: '2026-12-05',
    method: 'cash', author: 'marisol', at: '2026-12-05T15:00:00Z',
    confirmations: [{ role: 'worker', actor: 'marisol', decision: 'confirm', at: '2026-12-05T15:00:00Z' }] }] }])
  expect(declared).toEqual([expect.objectContaining({ month: '2026-12', confirmed: 0, confirmed_minor: 0 })])
})
