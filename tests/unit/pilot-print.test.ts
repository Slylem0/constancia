import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { PrintableCertificate } from '../../src/lib/verifier/printable'

test('010 AC-12: the printable demo banner precedes the title', () => {
  const markup = renderToStaticMarkup(createElement(PrintableCertificate, {
    certificate: {
      demo: 'true', worker_name: 'Demo Worker', from_date: '2026-12-01', to_date: '2026-12-01',
      issued_on: '2026-12-01', expires_on: '2027-03-01', declared_count: '0',
      disputed_count: '0', witness_count: '0', months: [], witnesses: [],
    } as Parameters<typeof PrintableCertificate>[0]['certificate'],
    locale: 'en', token: 'a'.repeat(42) + 'A', origin: 'https://example.test', digest: 'a'.repeat(64),
  }))
  const banner = 'Demo data: not a real person'
  expect(markup).toContain(banner)
  expect(markup.indexOf(banner)).toBeLessThan(markup.indexOf('<h1>'))
})
