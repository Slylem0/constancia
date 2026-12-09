import { expect, test } from 'vitest'
import { isEmbeddedBrowser } from '../../src/components/google-browser'

test.each([
  'Mozilla/5.0 WhatsApp/2.26.1',
  'Mozilla/5.0 (Linux; Android 15; Pixel 9 Build/AP3A; wv) AppleWebKit/537.36',
  'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 [FBAN/FBIOS]',
  'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148',
])('001 AC-24: detects embedded browser %s', userAgent => {
  expect(isEmbeddedBrowser(userAgent)).toBe(true)
})

test.each([
  'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 CriOS/140.0 Mobile/15E148 Safari/604.1',
])('001 AC-24: leaves Google available in browser %s', userAgent => {
  expect(isEmbeddedBrowser(userAgent)).toBe(false)
})
