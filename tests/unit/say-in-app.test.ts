import { expect, test } from 'vitest'
import { readPayment } from '../../src/lib/say/read'

test('AC-11 relative dates use the profile day and guests keep Bogotá time', () => {
  const now = new Date('2026-12-26T03:00Z')
  expect(readPayment('Paid today', [], now, 'Asia/Tokyo').date?.value).toBe('2026-12-26')
  expect(readPayment('Paid today', [], now).date?.value).toBe('2026-12-25')
})
