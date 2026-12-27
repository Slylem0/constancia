import { describe, expect, it } from 'vitest'
import { words } from '../../src/lib/speech/words'

describe('021 AC-3 spoken amounts and calendar dates', () => {
  it('uses the currency scale and names minor units', () => {
    const en = words('en')
    const es = words('es-CO')
    expect(en.amount(101, 'USD')).toBe('one US dollar and one cent')
    expect(es.amount(2102, 'MXN')).toBe('veintiún pesos mexicanos y dos centavos')
    expect(es.amount(100000000, 'COP')).toBe('un millón de pesos colombianos')
    expect(es.amount(1000, 'CLP')).toBe('mil pesos chilenos')
    expect(es.amount(100, 'PEN')).toBe('un sol peruano')
    expect(en.amount(4999, 'ARS')).toBe('forty nine Argentine pesos and ninety nine cents')
  })
  it('keeps the local day and speaks years ending in one', () => {
    expect(words('es-CO').date('2021-12-31')).toBe('treinta y uno de diciembre de dos mil veintiuno')
    expect(words('en').date('2026-01-01')).toBe('January first two thousand twenty six')
    expect(words('es-CO').date('2001-01')).toBe('enero de dos mil uno')
  })
})
