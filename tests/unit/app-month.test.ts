import { describe, expect, it } from 'vitest'
import type { Decision, Payment, WitnessLink } from '../../src/lib/api'
import { calendar, invitation, ledger, monthsOf, silentDays, totals, turnOf } from '../../src/components/app/month'

const link = (over: Partial<WitnessLink> = {}): WitnessLink => ({ id: 'l1', worker_id: 'w', witness_id: 'p', display_name: 'Margaret Collins',
  status: 'active', created_at: '2026-10-01T12:00:00Z', accepted_at: '2026-10-01T12:00:00Z', ...over })

function payment(id: string, { date = '2026-12-08', author = 'w', decisions = ['confirm'], amount = 9_000_000, currency = 'COP', on = link() }: {
  date?: string; author?: string; decisions?: Decision[]; amount?: number; currency?: 'COP' | 'USD'; on?: WitnessLink
} = {}): Payment {
  const other = author === 'w' || author === 'worker' ? 'witness' : 'worker'
  const own = other === 'witness' ? 'worker' : 'witness'
  return { id, link: on, payment_version: [{ id: `${id}-v1`, version_number: 1, amount_minor: amount, currency, payment_date: date,
    method: 'cash', author_id: author, created_at: `${date}T20:00:00Z`, hash: `${id}-h`,
    confirmation: decisions.map((decision, index) => ({ signer_id: index ? other : own, role: index ? other : own, decision, created_at: `${date}T20:00:00Z` })) }] }
}
const turn = (value: Payment, user: string) => turnOf(ledger([value])[0], user)

describe('017 AC-4 whose turn it is', () => {
  it('waits for whoever did not write the current version', () => {
    expect(turn(payment('a'), 'w')).toBe('theirs')
    expect(turn(payment('a'), 'p')).toBe('mine')
    expect(turn(payment('a', { author: 'p' }), 'w')).toBe('mine')
    expect(turn(payment('a', { author: 'p' }), 'p')).toBe('theirs')
    expect(turn(payment('a', { author: 'worker' }), 'w')).toBe('theirs')
  })
  it('gives a disputed payment to the worker', () => {
    expect(turn(payment('a', { decisions: ['confirm', 'unrecognized'] }), 'w')).toBe('mine')
    expect(turn(payment('a', { decisions: ['confirm', 'unrecognized'] }), 'p')).toBe('theirs')
  })
  it('is stuck on a closed connection unless both confirmed', () => {
    const on = link({ status: 'inactive' })
    expect(turn(payment('a', { on }), 'w')).toBe('stuck')
    expect(turn(payment('a', { on }), 'p')).toBe('stuck')
    expect(turn(payment('a', { on, decisions: ['confirm', 'unrecognized'] }), 'w')).toBe('stuck')
    expect(turn(payment('a', { on, decisions: ['confirm', 'confirm'] }), 'w')).toBe('done')
  })
})

describe('017 AC-2 and AC-3 totals', () => {
  it('never adds declared to confirmed, disputed to either, or two currencies', () => {
    const entries = ledger([
      payment('a', { decisions: ['confirm', 'confirm'], amount: 100 }), payment('b', { decisions: ['confirm', 'confirm'], amount: 50, currency: 'USD' }),
      payment('c', { amount: 7 }), payment('d', { amount: 1000, decisions: ['confirm', 'unrecognized'] }),
      payment('e', { amount: 3, on: link({ status: 'inactive' }) }),
    ])
    expect(totals(entries)).toEqual({
      confirmed: { count: 2, sums: [{ currency: 'COP', amount: 100 }, { currency: 'USD', amount: 50 }] },
      declared: { count: 2, sums: [{ currency: 'COP', amount: 10 }] },
      disputed: 1,
    })
  })
})

describe('017 AC-1 and AC-5 months', () => {
  it('lists the current month even when empty, newest first, and marks where something waits', () => {
    const entries = ledger([payment('a', { date: '2026-10-08', author: 'p' }), payment('b', { date: '2026-11-08' })])
    expect(monthsOf(entries, '2026-12', 'w')).toEqual([
      { id: '2026-12', waiting: 0 }, { id: '2026-11', waiting: 0 }, { id: '2026-10', waiting: 1 },
    ])
  })
})

describe('017 AC-6 calendar', () => {
  it('starts weeks where the locale does and marks the future', () => {
    const english = calendar('2026-12', 'en', '2026-12-10')
    expect(english[0]).toEqual([null, null, ...[1, 2, 3, 4, 5].map(day => ({ day, date: `2026-12-0${day}`, future: false }))])
    expect(english.flat().find(cell => cell?.day === 11)?.future).toBe(true)
    expect(calendar('2026-12', 'es-CO', '2026-12-10')[0].filter(Boolean)).toHaveLength(6)
    expect(english.every(week => week.length === 7)).toBe(true)
  })
})

describe('017 AC-19 and AC-20 time', () => {
  const now = new Date('2026-12-10T15:00:00Z')
  it('counts whole days without an answer', () => {
    expect(silentDays('2026-12-05T14:00:00Z', now)).toBe(5)
    expect(silentDays('2026-12-10T14:00:00Z', now)).toBe(0)
  })
  it('derives the end of an invitation and hides one that a newer link replaced', () => {
    const invited = (id: string, created_at: string, status: WitnessLink['status'] = 'invited') =>
      link({ id, created_at, status, witness_id: null, accepted_at: null })
    const fresh = invited('new', '2026-12-08T15:00:00Z')
    const old = invited('old', '2026-11-28T15:00:00Z')
    expect(invitation(fresh, [fresh, old], now)).toEqual({ state: 'open', until: new Date('2026-12-15T15:00:00Z') })
    expect(invitation(old, [fresh, old], now)?.state).toBe('replaced')
    expect(invitation(old, [old], now)?.state).toBe('expired')
    expect(invitation(link(), [], now)).toBeUndefined()
  })
})
