import { expect, it } from 'vitest'
import { catalogs, type Locale } from '../../src/i18n/catalogs'
import forbiddenTerms from '../../src/lib/verifier/forbidden-terms.json'

it('015 AC-21/22 checker and export copy makes none of the claims the product cannot support', () => {
  for (const locale of Object.keys(catalogs) as Locale[]) {
    const copy = Object.entries(catalogs[locale]).filter(([key]) => /^(check|proof)\./.test(key))
      .map(([, text]) => text.toLowerCase()).join('\n')
    for (const term of forbiddenTerms[locale]) expect(copy).not.toMatch(new RegExp(`(?<!\\p{L})${term}(?!\\p{L})`, 'u'))
  }
})
