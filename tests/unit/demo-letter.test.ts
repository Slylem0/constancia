import { expect, test } from 'vitest'
import { catalogs, type Locale } from '../../src/i18n/catalogs'
import { frozenSample, reviewedLetters, sampleLetter, type FrozenSample, type ReviewedLetter } from '../../src/lib/demo/letter'
import { letterText, template } from '../../src/lib/letter/render'
import { validate } from '../../src/lib/letter/validate'
import type { Prose } from '../../src/lib/letter/types'

// Spec 012 AC-8 and AC-9 (template part): until a reviewed AI letter exists for this sample, the tour shows
// the validated standard template from the sample data, with no AI attribution and no invented code.

const locales = ['en', 'es-CO'] as const satisfies readonly Locale[]
const digitRuns = (text: string) => text.match(/\p{Nd}+/gu) ?? []
const none = { frozen: null, reviewed: [] as readonly ReviewedLetter[] }

test('until a digest exists for the sample, the letter is the standard template with no code and no AI', () => {
  expect(frozenSample).toBeNull()
  expect(reviewedLetters).toEqual([])
  for (const locale of locales) {
    const t = catalogs[locale]
    const letter = sampleLetter(locale)
    expect(letter).toMatchObject({ origin: 'template', code: null })
    const { text } = letter
    expect(text).toContain(t['letter.templateSubject'])
    expect(text).toContain(t['letter.greeting'])
    expect(text).toContain(locale === 'en' ? 'Emily Carter' : 'Mariana Torres')
    // 006 AC-2 verbatim, and the demo banner.
    expect(text).toContain(t['verifier.limits'])
    expect(text).toContain(t['demo.banner'])
    expect(text).toContain(t['demo.letter.provenance'])
    // No AI attribution and no document fingerprint or short code.
    expect(text).not.toContain('Nova')
    expect(text).not.toContain(t['letter.provenanceAI'].split('{code}')[0])
    expect(text).not.toContain(t['letter.check'])
    expect(text).not.toMatch(/\b[0-9A-F]{4}(-[0-9A-F]{4}){3}\b/i)
    expect(text).not.toMatch(/\b[0-9a-f]{16,}\b/)
    expect(text).not.toContain(t['letter.issued'].split('{value}')[0])
    expect(text).not.toContain(t['letter.expires'].split('{value}')[0])
  }
})

test('the standard letter states the sample\'s own figures in each language', () => {
  const en = sampleLetter('en').text
  for (const fact of ['June to November 2026', '20 payments confirmed by both parties', '6 months', '2 clients', 'Susan Mitchell',
    'Margaret Collins', 'Unconfirmed payments: 0 payments', 'Disputed payments: 0 payments', 'June 1, 2026 to November 30, 2026']) {
    expect(en, fact).toContain(fact)
  }
  const es = sampleLetter('es-CO').text.replace(/\u00a0/g, ' ')
  for (const fact of ['junio a noviembre de 2026', '20 pagos confirmados por ambas partes', '6 meses', '2 clientes', 'Carolina Mejía', 'Laura Restrepo']) {
    expect(es, fact).toContain(fact)
  }
})

test('every number in the letter is a sample figure, and there is no amount in it (008 AC-10, 008 scope)', () => {
  const allowed = new Set(['2026', '1', '30', '20', '6', '2', '0'])
  for (const locale of locales) {
    const text = sampleLetter(locale).text
    expect(digitRuns(text).filter(run => !allowed.has(run))).toEqual([])
    expect(text).not.toMatch(/COP|\$|100[.,]000|2[.,]000[.,]000/)
  }
})

test('the template prose passes the 008 validator (008 AC-22) and the letter says the same in both languages', () => {
  for (const locale of locales) expect(validate(template(locale))).toBeNull()
  const lines = (locale: Locale) => sampleLetter(locale).text.split('\n').length
  expect(lines('en')).toBe(lines('es-CO'))
})

test('a vocabulary check: the letter never claims verified income, official status or an employment link', () => {
  for (const text of [sampleLetter('en').text, sampleLetter('es-CO').text]) {
    expect(text).not.toMatch(/verified income|proof of income|employer|employee|salary|ingresos verificados|empleador|salario/i)
  }
})

// ---- The slot for a reviewed AI letter, filled later (012 AC-9) ----
const digest = 'ab12'.repeat(16)
const certificate: FrozenSample['certificate'] = {
  demo: 'true', worker_name: 'Emily Carter', from_date: '2026-06-01', to_date: '2026-11-30',
  issued_on: '2026-12-06', expires_on: '2027-03-06', declared_count: '0', disputed_count: '0', witness_count: '2',
  witnesses: [{ display_name: 'Susan Mitchell', signed_up_on: '2026-05-06', new_account: 'false' },
    { display_name: 'Margaret Collins', signed_up_on: '2026-05-17', new_account: 'true' }],
  months: ['06', '07', '08', '09', '10', '11'].map((month, index) => ({
    month: `2026-${month}`, confirmed_count: String([3, 4, 3, 3, 4, 3][index]),
    totals_minor: { COP: String([3, 4, 3, 3, 4, 3][index] * 10000000) } })),
}
const frozen: FrozenSample = { digest, certificate }
const prose: Prose = {
  subject: 'My payment record for {{period}}',
  paragraphs: ['I am {{worker_name}}. I share my record for {{period}}.', 'It shows {{confirmed_payments}}. Please use it as supporting evidence.'],
  closing: 'Thank you for reading it.',
}
const reviewed = (change: Partial<ReviewedLetter> = {}): ReviewedLetter => ({ locale: 'en', digest, prose,
  model_id: 'amazon.nova-lite-v1:0', prompt_version: 'v3', reviewed_on: '2026-12-21', ...change })

test('with a frozen snapshot and no reviewed letter, the template carries the snapshot\'s code and digest', () => {
  const letter = sampleLetter('en', { frozen, reviewed: [] })
  expect(letter.origin).toBe('template')
  expect(letter.code).toBe('AB12-AB12-AB12-AB12')
  expect(letter.text).toBe(letterText(certificate, digest, 'en', template('en'), 'template'))
  expect(letter.text).not.toContain('Nova')
})

test('a reviewed AI letter for this locale and digest is shown with its provenance', () => {
  const letter = sampleLetter('en', { frozen, reviewed: [reviewed()] })
  expect(letter.origin).toBe('ai')
  expect(letter.text).toBe(letterText(certificate, digest, 'en', prose, 'ai'))
  expect(letter.text).toContain(catalogs.en['letter.provenanceAI'].split('{code}')[0])
  // The other language has no reviewed letter, so it falls back to its own template.
  expect(sampleLetter('es-CO', { frozen, reviewed: [reviewed()] }).origin).toBe('template')
})

test('a reviewed letter for another digest, another locale or that fails validation is never used (012 AC-9)', () => {
  for (const artifact of [reviewed({ digest: 'cd34'.repeat(16) }), reviewed({ locale: 'es-CO' }),
    reviewed({ prose: { ...prose, closing: 'Pay 500 now.' } })]) {
    const letter = sampleLetter('en', { frozen, reviewed: [artifact] })
    expect(letter.origin).toBe('template')
    expect(letter.text).not.toContain('Nova')
  }
  // With no snapshot at all there is nothing to attach a reviewed letter to: the standard text, no code.
  expect(sampleLetter('en', { frozen: null, reviewed: [reviewed()] })).toMatchObject({ origin: 'template', code: null })
  expect(sampleLetter('en', none).text).toBe(sampleLetter('en').text)
})
