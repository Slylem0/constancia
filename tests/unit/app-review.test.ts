import { expect, test } from 'vitest'
import { ledger, monthInText, monthName } from '../../src/components/app/month'
import { settle } from '../../src/components/app/review'
import type { Payment, Version } from '../../src/lib/api'

// Spec 017 AC-11: what a payment has become when the server refuses the version that was on screen.
const link = { id: 'l', worker_id: 'w', witness_id: 'p', display_name: 'Margaret Collins', status: 'active' as const,
  created_at: '2026-12-01T12:00:00Z', accepted_at: '2026-12-01T12:00:00Z', worker: { name: 'Emily Carter' } }
const version = (number: number, author: 'w' | 'p', answer?: 'confirm' | 'unrecognized', amount = 9_000_000): Version => ({
  id: `v${number}`, version_number: number, amount_minor: amount, currency: 'COP', payment_date: '2026-12-09', method: 'cash',
  reference: null, author_id: author, created_at: '2026-12-09T12:00:00Z', hash: `h${number}`,
  confirmation: [
    { signer_id: author, role: author === 'w' ? 'worker' : 'witness', decision: 'confirm', created_at: '2026-12-09T12:00:00Z' },
    ...(answer ? [{ signer_id: author === 'w' ? 'p' : 'w', role: author === 'w' ? 'witness' as const : 'worker' as const, decision: answer,
      created_at: '2026-12-09T13:00:00Z' }] : []),
  ],
})
const payment = (last: Version, status: 'active' | 'inactive' = 'active'): Payment =>
  ({ id: 'x', link: { ...link, status }, payment_version: [last] })
const row = { ...ledger([payment(version(1, 'w'))])[0], ticked: true, state: 'open' as const }

test('AC-11: a newer version comes back unticked, with the earlier one to compare', () => {
  const next = settle(row, payment(version(2, 'w', undefined, 9_500_000)), 'p')
  expect(next).toMatchObject({ ticked: false, state: 'changed', version: { id: 'v2' }, before: { id: 'v1' } })
})

test('AC-13: the same version still waiting keeps its tick, so it can be sent again', () => {
  expect(settle({ ...row }, payment(version(1, 'w')), 'p')).toMatchObject({ ticked: true, state: 'unknown', version: { id: 'v1' } })
})

test.each([
  ['confirmed', payment(version(1, 'w', 'confirm'))],
  ['disputed', payment(version(1, 'w', 'unrecognized'))],
  ['corrected', payment(version(2, 'p'))],
  ['closed', payment(version(1, 'w'), 'inactive')],
  ['gone', null],
] as const)('AC-11: a payment that is now %s leaves the batch', (state, next) => {
  expect(settle(row, next, 'p')).toMatchObject({ ticked: false, state })
})

test('AC-1: the month is a title on its own and an ordinary word inside a sentence', () => {
  expect(monthName('2026-12', 'es-CO')).toBe('Diciembre de 2026')
  expect(monthInText('2026-12', 'es-CO')).toBe('diciembre de 2026')
  expect(monthInText('2026-12', 'en')).toBe('December 2026')
})
