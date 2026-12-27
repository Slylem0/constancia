import { describe, expect, it } from 'vitest'
import { catalogs, type Locale } from '../../src/i18n/catalogs'
import { letterText, template } from '../../src/lib/letter/render'
import { validate } from '../../src/lib/letter/validate'
import { snapshot } from './letter-fixture'
import { withoutReferences, withReferences } from './reference-fixture'

const languages = ['en', 'es-CO'] as const
const digitRuns = (text: string) => text.match(/\p{Nd}+/gu) ?? []

describe('letter rendering', () => {
  it('AC-7 rejects invalid schema, digits, terms, and malformed or missing placeholders', () => {
    expect(validate({})).toBe('schema')
    for (const [closing, rule] of [['١', 'digit'], ['SÉIS', 'number_word'], ['banking', 'forbidden'],
      ['{{intruder}}', 'placeholder'], ['{{{period}}', 'placeholder'], ['{{period}', 'placeholder']]) {
      expect(validate({ ...template('en'), closing })).toBe(rule)
    }
    expect(validate({ subject: 'Hello', paragraphs: ['Hello', 'Hello'], closing: 'Regards' })).toBe('placeholder')
  })

  it('AC-9/10/11/20/22 renders only supplied facts across 240 certificates', () => {
    for (let index = 0; index < 240; index++) {
      const language: Locale = languages[index % 2]
      const fact = String(index + 10)
      const count = index % 4 + 1
      const year = 2010 + index % 15
      const month = String(index % 12 + 1).padStart(2, '0')
      const day = String(index % 27 + 1).padStart(2, '0')
      const dayOf = `${year}-${month}-${day}`
      const names = ['Lina Méndez', 'Samuel Vargas', 'Lucía Álvarez', 'Jules Niño']
      const witnesses = Array.from({ length: count }, (_, witness) => ({
        display_name: `${names[(index + witness) % names.length]} ${index + witness}`,
        signed_up_on: `${year - witness - 1}-${month}-${day}`, new_account: 'false' as const,
      }))
      const content = { ...snapshot, demo: index % 3 === 0 ? 'true' as const : undefined,
        worker_name: names[index % names.length], from_date: dayOf, to_date: dayOf,
        issued_on: `${year + 1}-${month}-${day}`, expires_on: `${year + 2}-${month}-${day}`,
        witness_count: String(count), witnesses,
        months: snapshot.months.map(entry => ({ ...entry, month: `${year}-${month}`, confirmed_count: fact })),
      }
      const digest = 'a123'.repeat(16)
      const prose = template(language)
      expect(validate(prose)).toBeNull()
      const text = letterText(content, digest, language, prose, 'ai')
      const allowed = new Set(digitRuns([fact, digest, String(count), '1 2', ...witnesses.map(witness => witness.display_name),
        ...[content.from_date, content.to_date, content.issued_on, content.expires_on,
          ...witnesses.map(witness => witness.signed_up_on)].map(value => value.replace(/-0?/g, ' '))].join(' ')))
      expect(digitRuns(text).every(digit => allowed.has(digit))).toBe(true)
      expect(text).toContain(catalogs[language]['verifier.limits'])
      expect(text).toContain(digest)
      expect(text).toContain(fact)
      const banner = catalogs[language]['demo.banner']
      if (content.demo) expect(text).toContain(`${banner}\n${catalogs[language]['letter.provenanceAI'].split('{code}')[0]}`)
      else expect(text).not.toContain(banner)
      expect(text).not.toMatch(/999999|888888|\{\{/)
    }
    expect(Object.keys(catalogs.en).filter(key => key.startsWith('letter.')).sort())
      .toEqual(Object.keys(catalogs['es-CO']).filter(key => key.startsWith('letter.')).sort())
  })
})

it('AC-11 supports anonymized former witnesses without a closing date', () => {
  const content = { ...snapshot, witnesses: [{ former_witness: 'true' as const }] }
  const text = letterText(content, 'a'.repeat(64), 'en', template('en'), 'template')
  expect(text).toContain('Former client (account deleted)')
  expect(text).not.toContain('undefined')
  expect(text).not.toContain('January 2, 2025')
})

it('rejects compatibility numbers, ordinals, months, money, and Roman numerals without rejecting first-person I', () => {
  const prose = template('en')
  for (const closing of ['²', '①', 'Ⅻ', '½', 'I have 𝟠', 'I May write', 'julio', 'septiembre',
    'first', 'FIFTIETH', 'segundo', 'vigésima', 'twice', 'thrice', 'USD', 'ten pesos', 'dólares', '€', '$', 'XII', 'mcmxcix']) {
    expect(validate({ ...prose, closing }), closing).not.toBeNull()
  }
  expect(validate({ ...prose, closing: 'I appreciate your time.' })).toBeNull()
})

it('allows articles and pronouns while rejecting unsupported income claims', () => {
  for (const closing of ['Busco una vivienda.', 'Es un registro.', 'I am the one who asked.']) {
    expect(validate({ ...template('es-CO'), closing })).toBeNull()
  }
  for (const closing of ['steady income', 'regular income', 'ingreso fijo', 'ingresos estables']) {
    expect(validate({ ...template('es-CO'), closing })).toBe('forbidden')
  }
})

it('renders the Spanish period and agrees with the confirmed-payment count', () => {
  const render = (count: string) => letterText({
    ...snapshot, months: snapshot.months.map(month => ({ ...month, confirmed_count: count })),
  }, 'a'.repeat(64), 'es-CO', template('es-CO'), 'template')
  expect(render('1')).toContain('del período de enero a diciembre de 2026')
  expect(render('1')).toContain('1 pago confirmado por ambas partes')
  expect(render('2')).toContain('2 pagos confirmados por ambas partes')
})

it('013 AC-26: the opt-in reference list changes no letter, and no ending reaches its text', () => {
  const digest = 'b234'.repeat(16)
  for (const language of languages) {
    for (const origin of ['template', 'ai'] as const) {
      const without = letterText(withoutReferences(), digest, language, template(language), origin)
      const listed = letterText(withReferences(), digest, language, template(language), origin)
      expect(listed).toBe(without)
      expect(listed).toContain('Emily Carter')
      expect(listed).not.toMatch(/4821|M7K2/)
    }
  }
})
