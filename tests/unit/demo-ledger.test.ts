import { expect, test } from 'vitest'
import { paymentStatus } from '../../src/components/payment-values'
import type { Version as AppVersion } from '../../src/lib/api'
import {
  confirm, correct, currentVersion, dispute, record, statusOf, versionHistory,
  type Failure, type Payment,
} from '../../src/lib/demo/ledger'

// Spec 003 (confirmation, rejection and correction), as the tour's pure ledger applies it.
// Spec 012 AC-2 and AC-6 depend on these transitions.

const values = { amount_minor: 10000000, date: '2026-12-05', method: 'cash' as const }
const at = (minute: number) => `2026-12-05T15:${String(minute).padStart(2, '0')}:00Z`
const ok = (outcome: ReturnType<typeof record>) => {
  if (!outcome.ok) throw new Error(`rejected: ${outcome.reason}`)
  return outcome.payments
}
const rejected = (outcome: ReturnType<typeof record>): Failure => {
  if (outcome.ok) throw new Error('expected a rejection')
  return outcome.reason
}
const declared = () => ok(record([], { id: 'p', client: 'luz', ...values, actor: 'marisol', at: at(0) }))
const payment = (list: Payment[]) => list[0]

test('003 AC-1: a recorded payment is declared, with the worker as its only confirmation', () => {
  const list = declared()
  const version = currentVersion(payment(list))!
  expect(version).toMatchObject({ number: 1, amount_minor: 10000000, date: '2026-12-05', method: 'cash', author: 'marisol' })
  expect(version.confirmations).toEqual([{ role: 'worker', actor: 'marisol', decision: 'confirm', at: at(0) }])
  expect(statusOf(payment(list))).toBe('declared')
})

test('003 AC-2: the client confirms the current version and the payment becomes confirmed', () => {
  const list = ok(confirm(declared(), { id: 'p', version: 1, actor: 'luz', at: at(5) }))
  expect(statusOf(payment(list))).toBe('confirmed')
  expect(currentVersion(payment(list))!.confirmations.map(entry => entry.role).sort()).toEqual(['witness', 'worker'])
})

test('003 AC-3: the worker alone cannot confirm; another client cannot confirm someone else\'s payment', () => {
  const list = declared()
  // The worker already answered her own version: confirming again changes nothing.
  const again = ok(confirm(list, { id: 'p', version: 1, actor: 'marisol', at: at(1) }))
  expect(again).toBe(list)
  expect(statusOf(payment(again))).toBe('declared')
  expect(rejected(confirm(list, { id: 'p', version: 1, actor: 'alba', at: at(1) }))).toBe('forbidden')
  expect(rejected(confirm(list, { id: 'missing', version: 1, actor: 'luz', at: at(1) }))).toBe('unknown')
})

test('003 AC-4: confirming twice creates one confirmation', () => {
  const once = ok(confirm(declared(), { id: 'p', version: 1, actor: 'luz', at: at(5) }))
  const twice = ok(confirm(once, { id: 'p', version: 1, actor: 'luz', at: at(6) }))
  expect(twice).toBe(once)
  expect(currentVersion(payment(twice))!.confirmations).toHaveLength(2)
})

test('003 AC-5/6/7: a client correction makes version 2, v1 confirmations stop counting, the worker confirms v2', () => {
  const list = ok(correct(declared(), { id: 'p', version: 1, actor: 'luz', amount_minor: 11000000, at: at(5) }))
  const [v1, v2] = payment(list).versions
  expect(v2).toMatchObject({ number: 2, amount_minor: 11000000, date: '2026-12-05', author: 'luz' })
  // The correction counts as the client's own confirmation.
  expect(v2.confirmations).toEqual([{ role: 'witness', actor: 'luz', decision: 'confirm', at: at(5) }])
  // v1 keeps its history, but the payment is declared again and waits for the worker.
  expect(v1.confirmations.map(entry => entry.actor)).toEqual(['marisol'])
  expect(statusOf(payment(list))).toBe('declared')
  const done = ok(confirm(list, { id: 'p', version: 2, actor: 'marisol', at: at(9) }))
  expect(statusOf(payment(done))).toBe('confirmed')
  expect(currentVersion(payment(done))!.number).toBe(2)
})

test('003 AC-5/6: v1 confirmations never carry over to v2', () => {
  // v1 was confirmed by both parties. A correction replaces it, and the old pair counts for nothing.
  const confirmed = ok(confirm(declared(), { id: 'p', version: 1, actor: 'luz', at: at(5) }))
  expect(statusOf(payment(confirmed))).toBe('confirmed')
  const corrected = ok(correct(confirmed, { id: 'p', version: 1, actor: 'marisol', date: '2026-12-04', at: at(7) }))
  expect(payment(corrected).versions[0].confirmations).toHaveLength(2)
  expect(statusOf(payment(corrected))).toBe('declared')
})

test('003 AC-8: "I don\'t recognise this payment" makes the payment disputed', () => {
  const list = ok(dispute(declared(), { id: 'p', version: 1, actor: 'luz', at: at(5) }))
  expect(statusOf(payment(list))).toBe('disputed')
  // The worker cannot dispute her own payment, and a disputed payment never counts as confirmed.
  expect(rejected(dispute(declared(), { id: 'p', version: 1, actor: 'marisol', at: at(5) }))).toBe('forbidden')
})

test('003 AC-9: a response to a version that is no longer current is rejected', () => {
  const list = ok(correct(declared(), { id: 'p', version: 1, actor: 'luz', amount_minor: 11000000, at: at(5) }))
  expect(rejected(confirm(list, { id: 'p', version: 1, actor: 'marisol', at: at(6) }))).toBe('stale')
  expect(rejected(correct(list, { id: 'p', version: 1, actor: 'marisol', amount_minor: 5, at: at(6) }))).toBe('stale')
  expect(rejected(dispute(list, { id: 'p', version: 1, actor: 'luz', at: at(6) }))).toBe('stale')
})

test('003 AC-10: the history keeps every version in order, with author, time and confirmations', () => {
  let list = declared()
  list = ok(correct(list, { id: 'p', version: 1, actor: 'luz', amount_minor: 11000000, at: at(5) }))
  list = ok(confirm(list, { id: 'p', version: 2, actor: 'marisol', at: at(9) }))
  expect(payment(list).versions.map(version => [version.number, version.author, version.at])).toEqual([
    [1, 'marisol', at(0)], [2, 'luz', at(5)],
  ])
  expect(versionHistory(payment(list))).toEqual([
    { kind: 'recorded', actor: 'marisol', version: 1, amount_minor: 10000000, at: at(0) },
    { kind: 'corrected', actor: 'luz', version: 2, amount_minor: 11000000, at: at(5) },
    { kind: 'confirmed', actor: 'marisol', version: 2, amount_minor: 11000000, at: at(9) },
  ])
})

test('003 AC-11: correcting a confirmed payment returns it to declared and keeps the old confirmations as history', () => {
  const confirmed = ok(confirm(declared(), { id: 'p', version: 1, actor: 'luz', at: at(5) }))
  const list = ok(correct(confirmed, { id: 'p', version: 1, actor: 'luz', amount_minor: 9000000, at: at(8) }))
  expect(statusOf(payment(list))).toBe('declared')
  expect(payment(list).versions[0].confirmations).toHaveLength(2)
})

test('a correction must change something, and a party cannot correct a version it wrote itself while it waits', () => {
  expect(rejected(correct(declared(), { id: 'p', version: 1, actor: 'luz', at: at(5) }))).toBe('unchanged')
  expect(rejected(correct(declared(), { id: 'p', version: 1, actor: 'marisol', amount_minor: 5, at: at(5) }))).toBe('forbidden')
})

test('only the worker records payments, and only for her own clients', () => {
  expect(rejected(record([], { id: 'p', client: 'luz', ...values, actor: 'luz', at: at(0) }))).toBe('forbidden')
  expect(rejected(record(declared(), { id: 'p', client: 'luz', ...values, actor: 'marisol', at: at(1) }))).toBe('duplicate')
})

test('status agrees with the app\'s own paymentStatus rule', () => {
  // Same three-case rule as src/components/payment-values.ts, checked on every transition above.
  const app = (version: NonNullable<ReturnType<typeof currentVersion>>): AppVersion => ({
    id: 'v', version_number: version.number, amount_minor: version.amount_minor, currency: 'COP',
    payment_date: version.date, method: version.method, author_id: version.author, created_at: version.at, hash: '',
    confirmation: version.confirmations.map(entry => ({ signer_id: entry.actor, role: entry.role,
      decision: entry.decision, created_at: entry.at })),
  })
  const boards: Payment[][] = []
  const base = declared()
  boards.push(base)
  boards.push(ok(confirm(base, { id: 'p', version: 1, actor: 'luz', at: at(5) })))
  boards.push(ok(dispute(base, { id: 'p', version: 1, actor: 'luz', at: at(5) })))
  boards.push(ok(correct(base, { id: 'p', version: 1, actor: 'luz', amount_minor: 1, at: at(5) })))
  for (const board of boards) expect(statusOf(payment(board))).toBe(paymentStatus(app(currentVersion(payment(board))!)))
})
