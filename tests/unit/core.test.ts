import { expect, test, vi } from 'vitest'
import { createApi, type Payment, type Version } from '../../src/lib/api'
import {
  currencies, methods, amountMinor, money, paymentDate, validWitness, todayIn, referenceInput, referenceMethods,
  repeatedReference, validReference,
} from '../../src/components/payment-values'
import { catalogs } from '../../src/i18n/catalogs'

test('001 AC-18: validates short witness names', () => {
  for (const name of ['', ' '.repeat(4), 'x'.repeat(41), 'Luz9', 'a@b', 'Luz٢']) expect(validWitness(name)).toBe(false)
  for (const name of ['Doña Patricia', 'Sr. Luis']) expect(validWitness(name)).toBe(true)
})

test('001 AC-8/14: both catalogs use the approved notice', () => {
  for (const catalog of Object.values(catalogs)) {
    expect(catalog.inviteNoticeHistory).toContain('{witness}')
    expect(JSON.stringify(catalog)).not.toMatch(/This is not a contract|Esto no es un contrato/i)
  }
})

test('002 AC-2/4/5: allowed values, exact minor units and caps', () => {
  expect(currencies).toEqual(['COP', 'PEN', 'MXN', 'CLP', 'ARS', 'USD'])
  expect(methods).toEqual(['cash', 'wallet', 'transfer', 'other'])
  for (const amount of ['', 'abc', '1.2', '0', '-1', '20000001']) expect(amountMinor(amount, 'COP')).toBeNull()
  expect(amountMinor('20000000', 'COP')).toBe(2000000000)
  for (const shown of ['450.000', '$ 450.000', '$450.000', '450,000', '450000']) expect(amountMinor(shown, 'COP')).toBe(45000000)
  expect(amountMinor('1.275.000', 'CLP')).toBe(1275000)
  for (const odd of ['45.00', '4.50.000', '450.000,5', '450.000,000', '$', '1,2']) expect(amountMinor(odd, 'COP')).toBeNull()
  expect(amountMinor('12.50', 'PEN')).toBe(1250)
  expect(amountMinor('17,53', 'USD')).toBe(1753)
  expect(amountMinor('100000.01', 'USD')).toBeNull()
})

test('002 AC-3/14: Bogotá today and locale-aware receipt values', () => {
  expect(todayIn('America/Bogota', new Date('2026-12-16T01:00:00Z'))).toBe('2026-12-15')
  expect(money(11000000, 'COP', 'en').replace(/\s/g, ' ')).toBe('COP 110,000')
  expect(money(11000000, 'COP', 'es-CO').replace(/\s/g, ' ')).toBe('$ 110.000')
  expect(paymentDate('2026-12-16', 'en')).toBe('Wed, Dec 16, 2026')
  expect(paymentDate('2026-12-16', 'es-CO')).toContain('16')
})

test('002 AC-1/11/15 and 003 AC-2/5/8/9/13: RPC payloads bind to the reviewed version and omit text and timestamps', async () => {
  const rpc = vi.fn().mockResolvedValue({ data: 'payment', error: null })
  const api = createApi({ rpc } as unknown as Parameters<typeof createApi>[0])
  const values = { amount_minor: 11000000, currency: 'COP', date: '2026-12-15', method: 'cash', reference: null } as const
  await api.record('link', values)
  await api.correct('payment', 'hash', values)
  await api.respond('version', 'hash', 'unrecognized')
  const { date, ...fields } = values
  expect(rpc.mock.calls).toEqual([
    ['record_payment', { request_id: expect.stringMatching(/^[a-f0-9-]{36}$/), link_id: 'link', ...fields, paid_on: date, origin: 'manual' }],
    ['correct_payment', { payment_id: 'payment', current_hash: 'hash', ...fields, paid_on: date }],
    ['respond_to_version', { version_id: 'version', seen_hash: 'hash', decision: 'unrecognized' }],
  ])
  rpc.mockResolvedValue({ data: null, error: { message: 'payment_changed' } })
  await expect(api.respond('version', 'hash', 'confirm')).rejects.toMatchObject({ message: 'stalePayment' })
})

test('013 AC-11: record and correct always send a reference key, and the reference errors map to messages', async () => {
  const rpc = vi.fn().mockResolvedValue({ data: 'payment', error: null })
  const api = createApi({ rpc } as unknown as Parameters<typeof createApi>[0])
  const wallet = { amount_minor: 10000000, currency: 'COP', date: '2027-01-09', method: 'wallet' } as const
  await api.record('link', { ...wallet, reference: '4821' })
  await api.correct('payment', 'hash', { ...wallet, reference: '4812' })
  await api.correct('payment', 'hash', { ...wallet, reference: null })
  // A caller that leaves the reference out (013 T9) still sends the key, as null.
  await api.record('link', wallet)
  const recorded = { link_id: 'link', amount_minor: 10000000, currency: 'COP', method: 'wallet', paid_on: '2027-01-09', origin: 'manual' }
  const corrected = { payment_id: 'payment', current_hash: 'hash', amount_minor: 10000000, currency: 'COP', method: 'wallet', paid_on: '2027-01-09' }
  expect(rpc.mock.calls).toEqual([
    ['record_payment', { request_id: expect.stringMatching(/^[a-f0-9-]{36}$/), ...recorded, reference: '4821' }],
    ['correct_payment', { ...corrected, reference: '4812' }],
    ['correct_payment', { ...corrected, reference: null }],
    ['record_payment', { request_id: expect.stringMatching(/^[a-f0-9-]{36}$/), ...recorded, reference: null }],
  ])
  for (const [message, key] of [['invalid_reference', 'invalidReference'], ['reference_not_allowed', 'referenceNotAllowed']] as const) {
    rpc.mockResolvedValueOnce({ data: null, error: { message, code: '22023' } })
    await expect(api.record('link', { ...wallet, reference: '4821' })).rejects.toMatchObject({ message: key })
    rpc.mockResolvedValueOnce({ data: null, error: { message, code: '22023' } })
    await expect(api.correct('payment', 'hash', { ...wallet, reference: '4821' })).rejects.toMatchObject({ message: key })
    expect(Object.hasOwn(catalogs.en, key)).toBe(true)
  }
})

test('013 AC-11: payments are read with each version’s reference', async () => {
  const selected: string[] = []
  const query: Record<string, unknown> = {}
  for (const name of ['eq', 'not', 'order', 'limit', 'maybeSingle']) query[name] = () => query
  query.select = (columns: string) => { selected.push(columns); return query }
  query.overrideTypes = () => Promise.resolve({ data: [], error: null })
  const api = createApi({ from: () => query } as unknown as Parameters<typeof createApi>[0])
  await api.payments('worker')
  await api.payment('payment')
  expect(selected).toHaveLength(2)
  for (const columns of selected) expect(columns).toMatch(/payment_version\([^)]*\breference\b/)
})

test('013 AC-2: the field keeps the last 4 ASCII letters or digits, upper-cased, and a saved ending needs a digit', () => {
  expect(referenceMethods).toEqual(['wallet', 'transfer'])
  // [typed or pasted, shown in the field, accepted on save]. The inputs are the AC-2 and AC-4 examples.
  const cases = [
    ['Ref: m8472-91', '7291', true], ['4821', '4821', true], ['m7k2', 'M7K2', true], [' ab12 ', 'AB12', true],
    ['12 34', '1234', true], ['', '', true], ['   ', '', true], ['LUIS', 'LUIS', false], ['ABCD', 'ABCD', false],
    ['ABC', 'ABC', false], ['48', '48', false], ['ABCDE', 'BCDE', false], ['AB-1', 'AB1', false],
    // Letters and digits outside ASCII are dropped before upper-casing, so "ß" never becomes "SS".
    ['ÄB12', 'B12', false], ['ß123', '123', false], ['ab1٣', 'AB1', false], ['１２３４', '', true],
  ] as const
  for (const [typed, shown, accepted] of cases) {
    expect(referenceInput(typed), typed).toBe(shown)
    expect(validReference(shown), typed).toBe(accepted)
  }
})

const reviewed = (id: string, display_name: string, versions: Partial<Version>[]): Payment => ({
  id,
  link: { id: 'link-' + id, worker_id: 'w', witness_id: 'c-' + id, display_name, status: 'active',
    created_at: '2026-10-01T00:00:00Z', accepted_at: '2026-10-01T00:00:00Z' },
  payment_version: versions.map((version, index) => ({
    id: `${id}-v${index + 1}`, version_number: index + 1, amount_minor: 10000000, currency: 'COP', method: 'wallet',
    reference: null, payment_date: '2026-12-01', author_id: 'w', created_at: '2026-12-01T12:00:00Z', hash: 'h',
    confirmation: [], ...version,
  })),
})

test('013 AC-5: the repeated-ending check uses the newest loaded payment whose current version has that ending', () => {
  const payments = [
    reviewed('older', 'Karen Hughes', [{ reference: '4821', payment_date: '2026-11-03' }]),
    reviewed('newer', 'Margaret Collins', [{ reference: '4821', payment_date: '2026-12-20', created_at: '2026-12-20T15:00:00Z' }]),
    // Same payment date: the one recorded later is the most recent.
    reviewed('same-day', 'Mr. Luis', [{ reference: '4821', payment_date: '2026-12-20', created_at: '2026-12-20T09:00:00Z' }]),
    // Only the current version counts: this payment's ending was corrected away from 4821.
    reviewed('corrected', 'Sofía', [{ reference: '4821', payment_date: '2026-12-30' }, { reference: '4812', payment_date: '2026-12-30' }]),
    reviewed('cash', 'Elena', [{ method: 'cash', payment_date: '2026-12-31' }]),
  ]
  const match = repeatedReference(payments, '4821')
  expect(match?.payment.id).toBe('newer')
  expect(match?.version.payment_date).toBe('2026-12-20')
  expect(repeatedReference(payments, '4812')?.payment.id).toBe('corrected')
  expect(repeatedReference(payments, '7730')).toBeUndefined()
  expect(repeatedReference([], '4821')).toBeUndefined()
})

test('001 AC-1: the fallback follows the backend’s advertised authentication methods', async () => {
  const getMethods = vi.fn()
    .mockResolvedValueOnce({ data: { magicLink: true }, error: null })
    .mockResolvedValueOnce({ data: { magicLink: false }, error: null })
  const api = createApi({ auth: { getMethods } } as unknown as Parameters<typeof createApi>[0])
  await expect(api.signInMethods()).resolves.toMatchObject({ magicLink: true })
  await expect(api.signInMethods()).resolves.toMatchObject({ magicLink: false })
})

test('001 AC-21: Google is available only when advertised by Amplify', async () => {
  const getMethods = vi.fn()
    .mockResolvedValueOnce({ data: { social: [{ id: 'google', name: 'Google' }] }, error: null })
    .mockResolvedValueOnce({ data: { social: [{ id: 'github', name: 'GitHub' }] }, error: null })
    .mockResolvedValueOnce({ data: null, error: { message: 'Unavailable' } })
  const api = createApi({ auth: { getMethods } } as unknown as Parameters<typeof createApi>[0])
  await expect(api.signInMethods()).resolves.toMatchObject({ google: true })
  await expect(api.signInMethods()).resolves.toMatchObject({ google: false })
  await expect(api.signInMethods()).resolves.toMatchObject({ google: false })
})

test('001 AC-22/23: delegates identity to Amplify and passes the complete callback', async () => {
  const callbackURL = 'https://app.example.test/'
  const user = { id: 'existing-user', emailVerified: true }
  const social = vi.fn().mockResolvedValue({ data: { url: 'https://accounts.google.com/mock' }, error: null })
  const getSession = vi.fn().mockResolvedValue({ data: { session: { user } }, error: null })
  const api = createApi({ auth: { signIn: { social }, getSession } } as unknown as Parameters<typeof createApi>[0])
  await expect(api.signInWithGoogle(callbackURL)).resolves.toBe('https://accounts.google.com/mock')
  expect(social).toHaveBeenCalledWith({ provider: 'google', callbackURL })
  await expect(api.session()).resolves.toBe(user)
  social.mockResolvedValueOnce({ data: { url: null }, error: null })
  await expect(api.signInWithGoogle(callbackURL)).rejects.toThrow('requestFailed')
})
