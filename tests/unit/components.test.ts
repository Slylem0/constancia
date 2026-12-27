import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { defaultZone, ProfileForm, SignIn, zoneOptions } from '../../src/components/account'
import { money, paymentDate, todayIn } from '../../src/components/payment-values'
import { MonthPage } from '../../src/components/app/month-page'
import { PaymentDetail, PaymentForm } from '../../src/components/payments'
import { InvitationScreen } from '../../src/components/witnesses'
import { catalogs } from '../../src/i18n/catalogs'
import type { Payment, Profile, Version } from '../../src/lib/api'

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
    t, run, locale: 'en', busy: false, invitation: { display_name: 'Karen Hughes', worker_name: 'Emily Carter', expires_at: '2099-01-01T00:00:00Z' },
    accept: vi.fn(),
  }))
  expect(markup).toContain('Emily Carter asks you to confirm')
  expect(markup).toContain('<dd>Karen Hughes</dd>')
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
  const profile = { user_id: 'u', name: 'Emily Carter', locale: 'es-CO' as const, time_zone: 'America/Lima' }
  const markup = renderToStaticMarkup(createElement(ProfileForm, {
    t: catalogs['es-CO'], run, locale: 'es-CO', busy: false, profile, save: vi.fn(),
  }))
  expect(markup).toContain('<option value="America/Lima" selected="">Perú</option>')
})

const link = { id: 'l', worker_id: 'w', witness_id: 'p', display_name: 'Margaret Collins', status: 'active' as const,
  created_at: '2026-12-01T12:00:00Z', accepted_at: '2026-12-01T12:00:00Z' }

test('walkthrough: a payer who only confirms is not told to find a witness first', () => {
  const props = { t: catalogs['es-CO'], locale: 'es-CO' as const, payments: [], paid: [], side: 'worker' as const, chooseSide: vi.fn(),
    chooseMonth: vi.fn(), record: vi.fn(), invite: vi.fn(), clients: vi.fn(), review: vi.fn(), open: vi.fn(), closePane: vi.fn(),
    certificateIssued: false, issueCertificate: vi.fn() }
  const payer = renderToStaticMarkup(createElement(MonthPage, {
    ...props, profile: { user_id: 'p', name: 'Margaret Collins', locale: 'es-CO', time_zone: 'America/Bogota' },
    links: [{ ...link, worker: { name: 'Emily Carter' } }],
  }))
  // Spec 017 AC-7, AC-16: the payer's empty page says what will be here, and no step asks them to find a client.
  expect(payer).toContain('Cuando Emily Carter registre un pago')
  expect(payer).not.toContain(catalogs['es-CO']['step.inviteHelp'])
  const newWorker = renderToStaticMarkup(createElement(MonthPage, {
    ...props, profile: { user_id: 'w', name: 'Emily Carter', locale: 'es-CO', time_zone: 'America/Bogota' }, links: [],
  }))
  expect(newWorker).toContain(catalogs['es-CO']['step.inviteHelp'])
  expect(newWorker).not.toContain(catalogs['es-CO'].emptyPayments)
})

test('walkthrough: the amount field says how to type a whole-peso value', () => {
  const markup = renderToStaticMarkup(createElement(PaymentForm, {
    t: catalogs['es-CO'], links: [link], payments: [], run, busy: false, save: vi.fn(),
    profile: { user_id: 'w', name: 'Emily Carter', locale: 'es-CO', time_zone: 'America/Bogota' },
  }))
  expect(markup).toContain(catalogs['es-CO'].amountHintWhole)
  expect(markup).toContain('aria-describedby="amount-hint"')
})

// Spec 013. Text as a reader gets it: tags removed, entities and narrow spaces decoded.
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&quot;/g, '"')
  .replace(/&amp;/g, '&').replace(/[\u00a0\u202f]/g, ' ')
const worker = { user_id: 'w', name: 'Emily Carter', locale: 'en' as const, time_zone: 'America/Bogota' }
const client = { user_id: 'p', name: 'Margaret Collins', locale: 'en' as const, time_zone: 'America/Bogota' }
const confirmation = (role: 'worker' | 'witness') =>
  ({ signer_id: role === 'worker' ? 'w' : 'p', role, decision: 'confirm' as const, created_at: '2027-01-09T23:00:00Z' })
const version = (number: number, values: Partial<Version> = {}): Version => ({
  id: 'v' + number, version_number: number, amount_minor: 10000000, currency: 'COP', payment_date: '2027-01-09',
  method: 'wallet', reference: '4821', author_id: 'w', created_at: `2027-01-09T23:0${number}:00Z`, hash: 'hash-' + number,
  confirmation: [confirmation('worker')], ...values,
})
const payment = (...payment_version: Version[]): Payment => ({ id: 'payment', link, payment_version })
// The worker's own declared version offers "Ask for confirmation", whose link reads window.location.
const detail = (viewer: Profile, receipt: Payment, locale: 'en' | 'es-CO' = 'en') => {
  vi.stubGlobal('window', { location: { origin: 'https://constancia.example' } })
  try {
    return renderToStaticMarkup(createElement(PaymentDetail, {
      payment: receipt, profile: { ...viewer, locale }, t: catalogs[locale], locale, links: [link], run, busy: false,
      shared: viewer === client, animate: false, respond: vi.fn(), correct: vi.fn(),
    }))
  } finally {
    vi.unstubAllGlobals()
  }
}

test('013 AC-1: the record form starts on cash and has no reference field', () => {
  const markup = renderToStaticMarkup(createElement(PaymentForm, {
    t, links: [link], payments: [], run, busy: false, save: vi.fn(), profile: worker,
  }))
  expect(markup).toContain(`<option value="cash" selected="">${t.cash}</option>`)
  expect(markup).not.toContain(t.reference)
  expect(markup).not.toContain(t.referenceHint)
})

test('013 AC-1/8: correcting a wallet or transfer payment shows the reference after the date, prefilled; cash and other stay as they were', () => {
  for (const locale of ['en', 'es-CO'] as const) {
    const m = catalogs[locale]
    const correction = (values: Partial<Version>) => renderToStaticMarkup(createElement(PaymentForm, {
      t: m, links: [], payments: [], run, busy: false, save: vi.fn(), profile: { ...client, locale }, version: version(1, values),
    }))
    for (const method of ['wallet', 'transfer'] as const) {
      const markup = correction({ method })
      expect(text(markup)).toContain(m.correctionHelpReference)
      expect(markup).not.toContain(`<p>${m.correctionHelp}</p>`)
      const field = markup.indexOf(`<label class="field">${m.reference}<input`)
      expect(field).toBeGreaterThan(markup.indexOf(`<label class="field">${m.date}<input`))
      expect(field).toBeLessThan(markup.indexOf('type="submit"'))
      const input = markup.slice(field).match(/<input[^>]*>/)![0]
      for (const attribute of ['value="4821"', 'autoComplete="off"', 'autoCapitalize="characters"', 'spellCheck="false"',
        'aria-describedby="reference-hint"']) expect(input, attribute).toContain(attribute)
      expect(input).not.toContain('maxLength')
      expect(markup).toContain(`<p id="reference-hint" class="help">${m.referenceHint}</p>`)
    }
    for (const method of ['cash', 'other'] as const) {
      const markup = correction({ method, reference: null })
      expect(markup).toContain(`<p>${m.correctionHelp}</p>`)
      expect(markup).not.toContain(m.reference)
      expect(markup).not.toContain(m.correctionHelpReference)
    }
  }
})

test('013 AC-6: both parties see the ending after the method; only the party who must respond gets the hint', () => {
  for (const locale of ['en', 'es-CO'] as const) {
    const m = catalogs[locale]
    const fact = `<dt>${m.method}</dt><dd>${m.wallet}</dd></div><div><dt>${m.referenceEnding}</dt><dd class="reference-ending">4821</dd></div>`
    const hint = (action: string) => m.referenceCheck.replace('{action}', action)
    // The client on /confirm, and the worker on a version the client wrote: each still has to respond.
    const forClient = detail(client, payment(version(1)), locale)
    const forWorker = detail(worker, payment(version(1, { author_id: 'p', confirmation: [confirmation('witness')] })), locale)
    for (const [markup, action] of [[forClient, m.doesntMatch], [forWorker, m.correctPayment]]) {
      expect(markup).toContain(fact)
      expect(text(markup)).toContain(hint(action))
      expect(markup.indexOf(hint(action))).toBeLessThan(markup.indexOf(`>${m.confirmPayment}<`))
      expect(markup.indexOf(hint(action))).toBeLessThan(markup.indexOf(`>${action}<`))
    }
    expect(text(forClient)).not.toContain(hint(m.correctPayment))
    // The worker waiting on her own version sees the ending but has nothing to compare.
    const waiting = detail(worker, payment(version(1)), locale)
    expect(waiting).toContain(fact)
    expect(text(waiting)).not.toContain(hint(m.correctPayment))
    // Confirmed by both: nobody has to respond.
    const confirmed = detail(client, payment(version(1, { confirmation: [confirmation('worker'), confirmation('witness')] })), locale)
    expect(confirmed).toContain(fact)
    expect(text(confirmed)).not.toContain(hint(m.doesntMatch))
    // Without a reference, neither the row nor the hint, for either party.
    for (const viewer of [client, worker]) {
      for (const values of [{ reference: null }, { method: 'cash' as const, reference: null }, { reference: undefined }]) {
        const plain = detail(viewer, payment(version(1, { author_id: 'p', confirmation: [confirmation('witness')], ...values })), locale)
        expect(plain).not.toContain(m.referenceEnding)
        expect(plain).not.toContain(m.referenceCheck.split('{action}')[0])
      }
    }
  }
})

test('013 AC-10: the history marks a reference change and shows each version’s ending after its method', () => {
  for (const locale of ['en', 'es-CO'] as const) {
    const m = catalogs[locale]
    // Vectors A, B and C: the worker records 4821, the client fixes it to 4812, the worker removes it.
    const history = detail(worker, payment(
      version(1, { confirmation: [confirmation('worker')] }),
      version(2, { reference: '4812', author_id: 'p', confirmation: [confirmation('witness')] }),
      version(3, { reference: null }),
    ), locale)
    const entries = history.slice(history.indexOf('version-history')).split('<li class="receipt">').slice(1).map(text)
    const line = [money(10000000, 'COP', locale), paymentDate('2027-01-09', locale), m.wallet].join(' · ').replace(/[\u00a0\u202f]/g, ' ')
    expect(entries).toHaveLength(3)
    expect(entries[0]).toContain(`${line} · ${m.referenceInline.replace('{reference}', '4821')}`)
    expect(entries[0]).toContain(`${m.changes}${m.noChanges}`)
    expect(entries[1]).toContain(`${line} · ${m.referenceInline.replace('{reference}', '4812')}`)
    expect(entries[1]).toContain(`${m.changes}${m.referenceShort}`)
    expect(entries[2]).toContain(`${line}${m.author}`)
    expect(entries[2]).not.toContain(m.referenceInline.replace('{reference}', ''))
    expect(entries[2]).toContain(`${m.changes}${m.referenceShort}`)
  }
  // A version read without the column (an older cached row) is the same as one without a reference.
  const mixed = detail(worker, payment(version(1, { reference: null }), version(2, { reference: undefined, amount_minor: 12000000 })))
  expect(text(mixed)).toContain(`${t.changes}${t.amount}`)
  expect(text(mixed)).not.toContain(`${t.amount}, ${t.referenceShort}`)
})
