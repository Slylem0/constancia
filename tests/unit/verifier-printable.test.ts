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

// Spec 013 "UI strings": every new string, plus the one it changes.
const referenceStrings = [
  'reference', 'referenceHint', 'invalidReference', 'referenceNotAllowed', 'duplicateReference', 'keepReference',
  'referenceEnding', 'referenceCheck', 'referenceShort', 'referenceInline', 'correctionHelpReference',
  'unchangedReference', 'certificate.includeReferences', 'certificate.includeReferencesHint',
  'certificate.noReferences', 'verifier.references', 'verifier.referencesCount', 'verifier.referencesSource',
  'verifier.referencesCheck', 'verifier.referenceDate', 'verifier.referenceAmount', 'verifier.referenceEnding',
  'verifier.referencesRepeated', 'demo.review.reference',
] as const
const box = {
  en: {
    'verifier.meansTitle': 'What this means',
    'verifier.means': "Every payment counted here was recorded by {worker} and confirmed, with the same amount and date, by her client's account.",
    'verifier.limitsTitle': 'What it doesn’t mean',
    'verifier.limits': 'We do not verify legal identities or the origin of the money, and we cannot stop two people from agreeing to declare a fake payment. It is not an employment certificate, an income certification or an official document. Use it as supporting evidence.',
  },
  'es-CO': {
    'verifier.meansTitle': 'Qué significa',
    'verifier.means': 'Cada pago contado aquí lo registró {worker} y lo confirmó, con el mismo valor y la misma fecha, la cuenta de su cliente.',
    'verifier.limitsTitle': 'Qué no significa',
    'verifier.limits': 'No verificamos identidades legales ni el origen del dinero, y no podemos impedir que dos personas se pongan de acuerdo para declarar un pago falso. No es una certificación laboral, ni una certificación de ingresos, ni un documento oficial. Úsela como evidencia complementaria.',
  },
} as const

test('013 AC-24: reference strings pass the vocabulary list, never claim a check, and leave the 006 AC-2 box verbatim', () => {
  for (const locale of ['en', 'es-CO'] as const) {
    for (const key of [...referenceStrings, 'certificate.intro'] as const) {
      const text = catalogs[locale][key]
      for (const term of forbiddenTerms[locale]) {
        const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        expect(text, `${locale} ${key}: ${term}`).not.toMatch(new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, 'iu'))
      }
      // The changed intro keeps the word "certificate" it already had; new strings never say it.
      if (key !== 'certificate.intro') expect(text, `${locale} ${key}`).not.toMatch(/verif|certif|guarant|garantiz/i)
    }
    for (const [key, text] of Object.entries(box[locale])) expect(catalogs[locale][key as keyof typeof box.en], key).toBe(text)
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
