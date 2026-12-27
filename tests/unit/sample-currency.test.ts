import { expect, test } from 'vitest'
import { sampleAmount } from '../../src/lib/demo/currency.mjs'
import { money } from '../../src/components/payment-values'
import { sampleSheet } from '../../src/lib/ask/request'

test('025 AC-1 the fictional scale preserves totals in both languages', () => {
  expect(sampleAmount(10000000, 'en')).toEqual({ amount_minor: 10000, currency: 'USD' })
  expect(sampleAmount(10000000, 'es-CO')).toEqual({ amount_minor: 10000000, currency: 'COP' })
  const range = { from: '2026-06-01', to: '2026-11-30' }
  for (const locale of ['en', 'es-CO'] as const) {
    const sheet = sampleSheet(range, ['luz', 'alba'], locale)
    const { currency, amount_minor } = sampleAmount(200000000, locale)
    expect(sheet.months.reduce((sum, month) => sum + Number(month.totals_minor[currency]), 0)).toBe(amount_minor)
  }
})

test('025 AC-1 language never rescales real payments', () => {
  expect(money(10000000, 'COP', 'en')).toMatch(/COP\s100,000/)
  expect(money(10055, 'USD', 'es-CO')).toMatch(/USD\s100,55/)
})

test('025 AC-1 a practice ledger localizes its seed but stores new payments as entered', async () => {
  const { createLedger } = await import('../e2e/app-next/ledger')
  for (const locale of ['en', 'es-CO'] as const) {
    const ledger = createLedger({ locale })
    expect(ledger.rows.find(row => row.id === 'p-01')!.versions[0]).toMatchObject(
      locale === 'en' ? { currency: 'USD', amount_minor: 9000 } : { currency: 'COP', amount_minor: 9000000 },
    )
    const reply = ledger.handle('marisol', 'record_payment', new URLSearchParams(), {
      link_id: 'link-luz', amount_minor: 9876500, paid_on: '2026-12-01', method: 'cash', currency: 'COP',
    })
    expect(reply.status).toBe(200)
    expect(ledger.rows.some(row => row.versions.some(version =>
      version.currency === 'COP' && version.amount_minor === 9876500))).toBe(true)
  }
})
