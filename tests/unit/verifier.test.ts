import { catalogs } from '../../src/i18n/catalogs'
import { confirmedTotals } from '../../src/lib/verifier/totals'
import { describe, expect, it } from 'vitest'
import type { Certificate } from '../../src/lib/verifier/certificate'
import { canonicalize, fingerprint, matchesPaper, readToken, shortCode, verificationPath } from '../../src/lib/verifier/integrity'
import { referenceSummary } from '../../src/lib/verifier/references'
import { referenceVector as vector, withoutReferences } from './reference-fixture'

describe('certificate integrity', () => {
  it('005 AC-1, AC-9 and 006 AC-3: uses JCS and a fixed SHA-256 vector', async () => {
    expect(canonicalize({ z: [true, 'a\n'], a: 1 })).toBe('{"a":1,"z":[true,"a\\n"]}')
    expect(await fingerprint('{}')).toBe('44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a')
  })
  it('005 AC-5 and 006 AC-7: puts a base64url token only in the fragment', () => {
    const token = 'a'.repeat(42) + 'A'
    expect(verificationPath(token)).toBe('/v#t=' + token)
    expect(readToken('#t=' + token)).toBe(token)
    expect(readToken('#t=wrong')).toBeNull()
    expect(readToken('')).toBeNull()
  })
  it('005 AC-6 and 006 AC-4: compares the first sixteen hex digits', () => {
    expect(matchesPaper('4413-6fA3-55b3-678a', '44136fa355b3678a'.padEnd(64, '0'))).toBe(true)
    expect(matchesPaper('44136FA355B3678A', '44136fa355b3678a'.padEnd(64, '0'))).toBe(true)
    expect(matchesPaper('44136FA355B3678B', '44136fa355b3678a'.padEnd(64, '0'))).toBe(false)
  })
})

it('006 AC-18: counts each month once and sums exact minor units separately', () => {
  expect(confirmedTotals([
    { month: '2027-01', confirmed_count: '7', totals_minor: { COP: '77000000', USD: '9007199254740992' } },
    { month: '2027-02', confirmed_count: '0', totals_minor: {} },
    { month: '2027-03', confirmed_count: '13', totals_minor: { COP: '123000000', USD: '1' } },
  ])).toEqual({ count: 20n, amounts: new Map([['COP', 200000000n], ['USD', 9007199254740993n]]) })
})

it('013 AC-18: the browser serializes the certificate vector byte for byte, with and without references', async () => {
  const certificate = JSON.parse(vector) as Certificate
  const canonical = canonicalize(certificate)
  expect(canonical).toBe(vector)
  expect(new TextEncoder().encode(canonical)).toHaveLength(643)
  const digest = await fingerprint(canonical)
  expect(digest).toBe('361a65b4f2de23430098a112c11b19dbb0912ba176ad511fc60d0097a8b8ad13')
  expect(shortCode(digest)).toBe('361A-65B4-F2DE-2343')
  expect(certificate.references).toHaveLength(2)
  expect(await fingerprint(canonicalize(withoutReferences()))).toBe('0a6cac77e68176bf5a250b6f16b19c851ee42d062cc15685072c57e5ac713d99')
})

it('013 AC-21/22: the summary comes from verified content: list length, monthly confirmed counts, repeated endings', () => {
  const certificate = JSON.parse(vector) as Certificate
  expect(referenceSummary(certificate)).toEqual({ entries: certificate.references, count: 2n, total: 3n, repeated: [] })
  const entry = (reference: string, paid_on = '2026-12-05') => ({ amount_minor: '10000000', currency: 'COP', paid_on, reference })
  const repeats = { ...certificate, references: ['7730', '4821', '9911', '4821', '7730', '7730'].map(ending => entry(ending)) }
  // Each repeated ending once, in order of first appearance.
  expect(referenceSummary(repeats).repeated).toEqual(['7730', '4821'])
  expect(referenceSummary(repeats).count).toBe(6n)
  expect(referenceSummary(withoutReferences())).toEqual({ entries: [], count: 0n, total: 3n, repeated: [] })
})

it('006 AC-19: states the scope of a code match in both languages', () => {
  expect(catalogs.en['verifier.matchLimits']).toBe('The code matches this record. Identity and source of funds are not checked.')
  expect(catalogs['es-CO']['verifier.matchLimits']).toBe('El código coincide con este registro. No se verifican la identidad ni el origen del dinero.')
  expect(catalogs.en['verifier.referencesCheck']).toContain('their bank or wallet app, or in their statement')
  expect(catalogs['es-CO']['verifier.referencesCheck']).toContain('su banco o billetera, o en su extracto')
})
