import { expect, test } from 'vitest'
import { catalogs } from '../../src/i18n/catalogs'
import { dataExportFilename } from '../../src/lib/api/data-rights'

test('AC-21 uses an English filename with an ISO calendar date', () => {
  expect(dataExportFilename(new Date('2026-12-09T01:02:03Z')))
    .toBe('constancia-my-data-2026-12-09.json')
})

test('AC-23 contains no unresolved backup-period placeholder', () => {
  for (const catalog of Object.values(catalogs)) {
    const messages = Object.entries(catalog).filter(([key]) => key.startsWith('dataRights.'))
    expect(messages.length).toBeGreaterThan(0)
    expect(messages.map(([, value]) => value).join(' ')).not.toContain('{backup period}')
  }
})
