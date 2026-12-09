import { describe, expect, it } from 'vitest'
import { catalogs, type Locale } from '../../src/i18n/catalogs'
import { letterText, template } from '../../src/lib/letter/render'
import { validate } from '../../src/lib/letter/validate'
import { snapshot } from './letter-fixture'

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
      const content = { ...snapshot, months: snapshot.months.map(month => ({ ...month, confirmed_count: fact })) }
      const digest = 'a123'.repeat(16)
      const prose = template(language)
      expect(validate(prose)).toBeNull()
      const text = letterText(content, digest, language, prose, 'ai')
      const allowed = new Set(digitRuns([fact, digest, '1 2', ...[content.from_date, content.to_date,
        content.issued_on, content.expires_on, '2025-01-02'].map(value => value.replace(/-0?/g, ' '))].join(' ')))
      expect(digitRuns(text).every(digit => allowed.has(digit))).toBe(true)
      expect(text).toContain(catalogs[language]['verifier.limits'])
      expect(text).toContain(digest)
      expect(text).toContain(fact)
      expect(text.indexOf(catalogs[language]['demo.banner'])).toBeLessThan(text.indexOf('Amazon Nova Lite'))
      expect(text).not.toMatch(/999999|888888|\{\{/)
    }
    expect(Object.keys(catalogs.en).filter(key => key.startsWith('letter.')).sort())
      .toEqual(Object.keys(catalogs['es-CO']).filter(key => key.startsWith('letter.')).sort())
  })
})

it('AC-11 supports anonymized former witnesses without a closing date', () => {
  const content = { ...snapshot, witnesses: [{ former_witness: 'true' as const }] }
  const text = letterText(content, 'a'.repeat(64), 'en', template('en'), 'template')
  expect(text).toContain('Former witness (account deleted)')
  expect(text).not.toContain('undefined')
  expect(text).not.toContain('January 2, 2025')
})
