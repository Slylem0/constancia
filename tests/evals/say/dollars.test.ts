import { expect, test } from 'vitest'
import { readPayment } from '../../../src/lib/say/read'

const read = (sentence: string, currency: 'COP' | 'USD') =>
  readPayment(sentence, [{ id: 'luz', name: 'Margaret Collins' }], undefined, undefined, currency)

test.each([
  ['a hundred dollars', 100], ['100.25 dollars', 100.25], ['$45.07', 45.07],
  ['forty five dollars and fifty cents', 45.5], ['50 cents', 0.5],
])('025 AC-4 exact USD evidence for %s', (source, value) => {
  const result = read('Margaret paid me ' + source + ' in cash today', 'USD')
  expect(result.amount).toEqual({ value, source })
  expect(result.payer?.value).toBe('luz')
})

test('025 AC-4 abstains for conflicting units and ambiguous amounts', () => {
  for (const [amount, currency] of [['100 dollars', 'COP'], ['100000 pesos', 'USD'], ['100 euros', 'USD']] as const) {
    const result = read('Margaret paid me ' + amount, currency)
    expect(result.amount).toBeUndefined()
    expect(result.currencyMismatch).toBe(true)
  }
  for (const amount of ['100.555 dollars', '45 dollars or 50 dollars', '100 dollars and 200 cents', '70 dollars, sorry, 90 dollars']) {
    expect(read('Margaret paid me ' + amount, 'USD').amount).toBeUndefined()
  }
})

test('025 AC-4 reads cents with either decimal separator and rejects broken groups', () => {
  for (const [text, expected] of [['$1,234.56', 1234.56], ['100,25 dólares', 100.25],
    ['cien dólares con cinco centavos', 100.05]] as const) {
    expect(read('Laura me pagó ' + text, 'USD').amount).toEqual({ value: expected, source: text })
  }
  for (const text of ['100.00.50', '1,23,4.56', '100 dollars and 5', '10.50 dollars and 5 cents', '100 cents and 5 dollars']) {
    expect(read('I received ' + text, 'USD').amount).toBeUndefined()
  }
})
