import { confirmedTotals } from '../../src/lib/verifier/totals'
import { describe, expect, it } from 'vitest'
import { canonicalize, fingerprint, matchesPaper, readToken, verificationPath } from '../../src/lib/verifier/integrity'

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
