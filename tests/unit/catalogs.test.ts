import { expect, test } from 'vitest'
import { catalogs, defaultLocale } from '../../src/i18n/catalogs'

test('AC-2: every locale translates every English message', () => {
  expect(defaultLocale).toBe('en')
  expect(Object.keys(catalogs).sort()).toEqual(['en', 'es-CO'])
  for (const catalog of Object.values(catalogs)) {
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(catalogs.en).sort())
    for (const message of Object.values(catalog)) {
      expect(message.trim()).not.toBe('')
    }
  }
})
