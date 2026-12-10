import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { PrintableCertificate, defaultValidityDays, verificationQr } from '../../src/lib/verifier/printable'
import type { Certificate } from '../../src/lib/verifier/certificate'
import { catalogs } from '../../src/i18n/catalogs'
import forbiddenTerms from '../../src/lib/verifier/forbidden-terms.json'

const token = 'a'.repeat(42) + 'A'
const digest = '44136fa355b3678a'.padEnd(64, '9')
const origin = 'https://constancia.example'
const certificate: Certificate = {
  worker_name: 'Doña Patricia Núñez',
  from_date: '2027-01-01', to_date: '2027-01-31', issued_on: '2027-01-01', expires_on: '2027-01-31',
  declared_count: '2', disputed_count: '1', witness_count: '1',
  witnesses: [{ display_name: 'Luis', signed_up_on: '2026-12-01', new_account: 'false' }],
  months: [{ month: '2027-01', confirmed_count: '7', totals_minor: { COP: '77000000' } }],
}

test('005 AC-5/6/14/18/19: printable QR and link share one URL and a bilingual fingerprint', () => {
  expect(defaultValidityDays).toBe(30)
  const qr = verificationQr(origin, token)
  expect(qr.url).toBe(origin + '/v#t=' + token)
  expect(qr.modules.slice(0, 4).flat().every(value => !value)).toBe(true)
  expect(qr.modules).not.toEqual(verificationQr(origin, 'b'.repeat(42) + 'A').modules)
  for (const locale of ['en', 'es-CO'] as const) {
    const html = renderToStaticMarkup(createElement(PrintableCertificate, { certificate, locale, token, origin, digest }))
    expect(html).toContain(qr.url)
    expect(html).toContain(digest)
    expect(html).toContain('4413-6FA3-55B3-678A')
    expect(html).toContain(catalogs[locale]['verifier.title'])
    expect(html).toContain(catalogs[locale]['verifier.limits'])
    expect(html).toContain(catalogs[locale]['verifier.shareNotice'].split('{date}')[0])
    expect(html).toContain('<svg')
    expect(html).toContain(locale === 'en' ? 'COP 770,000' : '$ 770.000')
  }
})

test('005 AC-19 and 006 AC-15: verifier catalogues pass the versioned vocabulary list', () => {
  for (const locale of ['en', 'es-CO'] as const) {
    const entries = Object.entries(catalogs[locale])
      .filter(([key]) => key.startsWith('verifier.') && key !== 'verifier.limits')
    for (const [key, text] of entries) {
      for (const term of forbiddenTerms[locale]) {
        const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        expect(text, key).not.toMatch(new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, 'iu'))
      }
    }
  }
})

test('judge-polish: disputed and declared-only counts are explained in both languages', () => {
  const render = (locale: 'en' | 'es-CO', counts: { declared_count: string; disputed_count: string }) =>
    renderToStaticMarkup(createElement(PrintableCertificate,
      { certificate: { ...certificate, ...counts }, locale, token, origin, digest }))
    .replace(/&#x27;/g, "'")
  const expected = {
    en: { one: ['1 payment is disputed and is not counted.', '1 payment is declared only: the client has not confirmed it. It is not counted.'],
      many: ['3 payments are disputed and are not counted.', '1,200 payments are declared only: the clients have not confirmed them. They are not counted.'] },
    'es-CO': { one: ['1 pago está en desacuerdo y no se cuenta.', '1 pago está solo declarado: el cliente aún no lo ha confirmado. No se cuenta.'],
      many: ['3 pagos están en desacuerdo y no se cuentan.', '1.200 pagos están solo declarados: los clientes aún no los han confirmado. No se cuentan.'] },
  } as const
  for (const locale of ['en', 'es-CO'] as const) {
    const one = render(locale, { declared_count: '1', disputed_count: '1' })
    for (const line of expected[locale].one) expect(one).toContain(line)
    const many = render(locale, { declared_count: '1200', disputed_count: '3' })
    for (const line of expected[locale].many) expect(many).toContain(line)
    // Nothing to explain when both counts are zero.
    expect(render(locale, { declared_count: '0', disputed_count: '0' })).not.toContain('verifier-count-notes')
    // Only one of the two lines when only one count is non-zero.
    const disputedOnly = render(locale, { declared_count: '0', disputed_count: '1' })
    expect(disputedOnly).toContain(expected[locale].one[0])
    expect(disputedOnly).not.toContain(expected[locale].one[1])
  }
})
