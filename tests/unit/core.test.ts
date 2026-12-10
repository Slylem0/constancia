import { expect, test, vi } from 'vitest'
import { createApi } from '../../src/lib/api'
import { currencies, methods, amountMinor, money, paymentDate, validWitness, todayIn } from '../../src/components/payment-values'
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
  const values = { amount_minor: 11000000, currency: 'COP', date: '2026-12-15', method: 'cash' } as const
  await api.record('link', values)
  await api.correct('payment', 'hash', values)
  await api.respond('version', 'hash', 'unrecognized')
  const { date, ...fields } = values
  expect(rpc.mock.calls).toEqual([
    ['record_payment', { link_id: 'link', ...fields, paid_on: date, origin: 'manual' }],
    ['correct_payment', { payment_id: 'payment', current_hash: 'hash', ...fields, paid_on: date }],
    ['respond_to_version', { version_id: 'version', seen_hash: 'hash', decision: 'unrecognized' }],
  ])
  rpc.mockResolvedValue({ data: null, error: { message: 'payment_changed' } })
  await expect(api.respond('version', 'hash', 'confirm')).rejects.toMatchObject({ message: 'stalePayment' })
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
  const callbackURL = 'https://app.example.test/join#i=invitation'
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
