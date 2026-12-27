import { generateKeyPairSync } from 'node:crypto'
import { expect, it, vi } from 'vitest'
import { issuePaper, sample } from '../../src/lib/proof/server'
import { inspect, matchesFile, pack, read, summaryOf, visitorSign } from '../../src/lib/proof/summary'
import { printWidth } from '../../src/lib/proof/qr'
import { fingerprint, canonicalize } from '../../src/lib/verifier/integrity'
import { encode } from '../../src/lib/verifier/vendor/uqr.mjs'

vi.mock('server-only', () => ({}))

it('015 AC-8 binds each byte, including the paper digest, to a pinned key', async () => {
  const { file, keys, fragment } = sample()
  const summary = read(fragment)
  expect(summary.digest).toBe(await fingerprint(canonicalize(file.content)))
  expect(summary.totals).toEqual({ USD: '30000' })
  expect(summary.count).toBe(3)
  expect(atob(fragment.replaceAll('-', '+').replaceAll('_', '/'))).toHaveLength(148)
  expect(await inspect(fragment, keys)).toBe('sample')
  expect(await inspect(fragment, keys, Date.parse(file.expiresAt))).toBe('expired')
  expect(await inspect(fragment, {})).toBe('invalid')
  for (const bad of ['', fragment + '=', fragment.slice(1), 't=abc', 'A'.repeat(2000)]) {
    expect(await inspect(bad, keys)).toBe('invalid')
  }
  for (let i = 0; i < fragment.length; i++) {
    const altered = fragment.slice(0, i) + (fragment[i] === 'X' ? 'Y' : 'X') + fragment.slice(i + 1)
    expect(await inspect(altered, keys)).toBe('invalid')
  }
})

it('015 AC-8 keeps exact totals and fits the print target with three currencies', () => {
  const { file, fragment } = sample()
  file.content.months[0].totals_minor = { USD: '9007199254740993', CLP: '1', COP: '100' }
  const data = summaryOf(file, read(fragment).digest, 1)
  const value = pack(data, read(fragment).signature)
  expect(read(value).totals).toEqual(file.content.months[0].totals_minor)
  expect(value).toHaveLength(227)
  const qr = encode('https://constancia.amplify.app/check#' + value, { ecc: 'Q', border: 4 })
  expect(35 / qr.size).toBeGreaterThanOrEqual(0.4)
})

it('015 AC-11 visitor signatures match only the disposable key', async () => {
  const { fragment, keys } = sample()
  const signed = await visitorSign(read(fragment))
  expect(await inspect(signed.fragment, { sample: signed.publicKey })).toBe('sample')
  expect(await inspect(signed.fragment, keys)).toBe('invalid')
})

it('015 AC-8 rotates numeric issuer IDs without allowing sample ID reuse', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const { file } = sample()
  delete file.content.demo
  vi.stubEnv('CERT_SIGNING_KEY', privateKey.export({ format: 'pem', type: 'pkcs8' }).toString())
  try {
    expect(() => issuePaper(file.content, file.expiresAt, 0)).toThrow()
    const { fragment } = issuePaper(file.content, file.expiresAt, 7)
    const key = publicKey.export({ format: 'jwk' }).x!
    expect(await inspect(fragment, { '7': key })).toBe('issued')
    expect(await inspect(fragment, { '8': key })).toBe('invalid')
    expect(read(fragment).expiry).toBe(Date.parse(file.expiresAt))
  } finally { vi.unstubAllEnvs() }
})

it('015 AC-17 compares the full digest and exact expiry of verified copies', async () => {
  const { file, fragment } = sample()
  const qr = read(fragment)
  const digest = await fingerprint(canonicalize(file.content))
  expect(matchesFile(qr, digest, file.expiresAt)).toBe(true)
  expect(matchesFile(qr, digest.slice(0, 16) + '0'.repeat(48), file.expiresAt)).toBe(false)
  expect(matchesFile(qr, digest, new Date(qr.expiry + 1).toISOString())).toBe(false)
})

it('015 AC-8 prints all six currency counts at 0.4 mm per module or more, with four quiet modules per edge', () => {
  const summary = read(sample().fragment)
  const codes = ['COP', 'USD', 'EUR', 'GBP', 'CAD', 'CLP']
  for (const [i, size] of [77, 81, 85, 85, 89, 89].entries()) {
    const totals = Object.fromEntries(codes.slice(0, i + 1).map(code => [code, '1']))
    const fragment = pack({ ...summary, totals }, summary.signature)
    expect(read(fragment).totals).toEqual(totals)
    expect(encode('https://constancia.amplify.app/check#' + fragment, { ecc: 'Q', border: 4 }).size).toBe(size)
    expect(printWidth(size) / size).toBeGreaterThanOrEqual(0.4)
  }
})

it('015 AC-24 signs the complete name and refuses any other', async () => {
  const { fragment, keys } = sample()
  const signed = read(fragment)
  expect(signed.name).toBe('Emily Carter')
  expect(await inspect(pack({ ...signed, name: 'Marisel' }, signed.signature), keys)).toBe('invalid')
  for (const name of ['Zoë Ñandú', '李小龍', '\uFEFFAna', 'O\u200DNeil', '😀'.repeat(80)]) {
    const own = await visitorSign({ ...signed, name })
    expect(read(own.fragment).name).toBe(name)
    expect(await inspect(own.fragment, { sample: own.publicKey })).toBe('sample')
  }
  for (const name of ['', '\uD800', '\u202Eevil', 'Ana\u2066', 'Ana\nLuz', 'Ana\u2028Luz', '\u200B', ' \u3164\u00A0', 'Ana\u0007', 'a'.repeat(321)]) {
    expect(() => pack({ ...signed, name }, signed.signature), name).toThrow()
  }
})

it('015 AC-24 prints longer names larger, never denser', () => {
  const signed = read(sample().fragment)
  for (const name of ['Ana', 'María Fernanda Rodríguez Castañeda', 'ñ'.repeat(80), '😀'.repeat(80)]) {
    const url = 'https://constancia.amplify.app/check#' + pack({ ...signed, name }, signed.signature)
    const { size } = encode(url, { ecc: 'Q', border: 4 })
    expect(printWidth(size) / size).toBeGreaterThanOrEqual(0.4)
    expect(printWidth(size)).toBeGreaterThanOrEqual(35)
    expect(printWidth(size)).toBeLessThan(60)
  }
})
