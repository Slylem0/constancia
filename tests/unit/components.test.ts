import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { defaultZone, ProfileForm, SignIn, zoneOptions } from '../../src/components/account'
import { todayIn } from '../../src/components/payment-values'
import { PaymentForm, PaymentList } from '../../src/components/payments'
import { InvitationScreen } from '../../src/components/witnesses'
import { catalogs } from '../../src/i18n/catalogs'

const t = catalogs.en
const run = vi.fn()

test('001 AC-1/5: invitation sign-in renders the email field without a password', () => {
  const markup = renderToStaticMarkup(createElement(SignIn, {
    t, run, entry: 'invite', busy: false, magicEnabled: false, googleEnabled: false, api: vi.fn(), afterSignIn: vi.fn(),
  }))
  expect(markup).toContain(t.inviteSignIn)
  expect(markup).not.toContain(t.continueWithGoogle)
  expect(markup).toContain('type="email"')
  expect(markup).not.toContain('type="password"')
})

test('001 AC-3/17: profile starts with two unchecked consent controls', () => {
  const markup = renderToStaticMarkup(createElement(ProfileForm, {
    t, run, locale: 'en', busy: false, operator: 'Sample Operator', save: vi.fn(),
  }))
  expect(markup.match(/type="checkbox"/g)).toHaveLength(2)
  expect(markup).not.toMatch(/ checked=/)
  expect(markup).toContain('I authorize Sample Operator')
  expect(markup).toContain(t.age)
})

test('001 AC-8: invitation displays the witness name and disclosure before acceptance', () => {
  const markup = renderToStaticMarkup(createElement(InvitationScreen, {
    t, run, locale: 'en', busy: false, invitation: { display_name: 'Patricia', worker_name: 'Marisol', expires_at: '2099-01-01T00:00:00Z' },
    accept: vi.fn(),
  }))
  expect(markup).toContain('Marisol asks you to confirm')
  expect(markup).toContain('<dd>Patricia</dd>')
  expect(markup.indexOf(t.inviteNoticeLeave)).toBeLessThan(markup.indexOf(t.accept))
})

test('001 AC-14: the profile asks for a country, not a time zone id', () => {
  const markup = renderToStaticMarkup(createElement(ProfileForm, {
    t: catalogs['es-CO'], run, locale: 'es-CO', busy: false, save: vi.fn(),
  }))
  expect(markup).toContain('País')
  expect(markup).toContain('<select')
  expect(markup).toContain('<option value="America/Bogota"')
  expect(markup).toContain('>Colombia</option>')
  expect(markup).toContain('>México (Ciudad de México)</option>')
  expect(markup).toContain('>Estados Unidos (Nueva York)</option>')
  expect(markup).not.toContain('Zona horaria')
})

test('001 AC-14: zone options map countries to IANA ids and keep any saved zone', () => {
  const options = zoneOptions(catalogs.en, 'en')
  expect(options.find(option => option.zone === 'America/Lima')?.label).toBe('Peru')
  expect(options.find(option => option.zone === 'America/Sao_Paulo')?.label).toBe('Brazil (São Paulo)')
  expect(new Set(options.map(option => option.zone)).size).toBe(options.length)
  for (const { zone } of options) expect(() => todayIn(zone)).not.toThrow()
  expect(zoneOptions(catalogs.en, 'en', 'America/Lima')).toHaveLength(options.length)
  expect(zoneOptions(catalogs.en, 'en', 'Europe/Madrid').at(-1)).toEqual({ zone: 'Europe/Madrid', label: 'Europe/Madrid' })
})

test('001 AC-14: the default zone is the browser zone when listed, else Bogotá', () => {
  expect(defaultZone('America/Santiago')).toBe('America/Santiago')
  expect(defaultZone('Europe/Berlin')).toBe('America/Bogota')
  expect(defaultZone(undefined)).toBe('America/Bogota')
})

test('001 AC-14: a saved profile shows its own zone selected', () => {
  const profile = { user_id: 'u', name: 'Marisol', locale: 'es-CO' as const, time_zone: 'America/Lima' }
  const markup = renderToStaticMarkup(createElement(ProfileForm, {
    t: catalogs['es-CO'], run, locale: 'es-CO', busy: false, profile, save: vi.fn(),
  }))
  expect(markup).toContain('<option value="America/Lima" selected="">Perú</option>')
})

const link = { id: 'l', worker_id: 'w', witness_id: 'p', display_name: 'Doña Luz', status: 'active' as const,
  created_at: '2026-12-01T12:00:00Z', accepted_at: '2026-12-01T12:00:00Z' }

test('walkthrough: a payer who only confirms is not told to find a witness first', () => {
  const props = { t: catalogs['es-CO'], locale: 'es-CO' as const, payments: [], record: vi.fn(), detail: vi.fn(), invite: vi.fn() }
  const payer = renderToStaticMarkup(createElement(PaymentList, {
    ...props, profile: { user_id: 'p', name: 'Luz', locale: 'es-CO', time_zone: 'America/Bogota' }, links: [link], active: false,
  }))
  expect(payer).toContain(catalogs['es-CO'].witnessOnly)
  expect(payer).not.toContain(catalogs['es-CO'].needWitness)
  const newWorker = renderToStaticMarkup(createElement(PaymentList, {
    ...props, profile: { user_id: 'w', name: 'Marisol', locale: 'es-CO', time_zone: 'America/Bogota' }, links: [], active: false,
  }))
  expect(newWorker).toContain(catalogs['es-CO'].needWitness)
  expect(newWorker).not.toContain(catalogs['es-CO'].emptyPayments)
})

test('walkthrough: the amount field says how to type a whole-peso value', () => {
  const markup = renderToStaticMarkup(createElement(PaymentForm, {
    t: catalogs['es-CO'], links: [link], payments: [], run, busy: false, save: vi.fn(),
    profile: { user_id: 'w', name: 'Marisol', locale: 'es-CO', time_zone: 'America/Bogota' },
  }))
  expect(markup).toContain(catalogs['es-CO'].amountHintWhole)
  expect(markup).toContain('aria-describedby="amount-hint"')
})
