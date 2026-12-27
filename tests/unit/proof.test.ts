import { generateKeyPairSync } from 'node:crypto'
import { expect, it, vi } from 'vitest'
import { withReferences } from './reference-fixture'
import { checkFile, encode, verdict } from '../../src/lib/proof/check'
import { issue, sample } from '../../src/lib/proof/server'

vi.mock('server-only', () => ({}))

it('015 AC-1 signs canonical data with the configured issuer and binds all metadata', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const keys = { first: publicKey.export({ format: 'jwk' }).x! }
  vi.stubEnv('CERT_SIGNING_KEY', undefined)
  try {
    expect(() => issue(withReferences(), '2027-02-08T00:00:00Z', 'first')).toThrow()
    vi.stubEnv('CERT_SIGNING_KEY', privateKey.export({ format: 'pem', type: 'pkcs8' }).toString())
    const file = issue(withReferences(), '2027-02-08T00:00:00Z', 'first')
    expect(await verdict(file, keys, Date.parse('2027-01-10T00:00:00Z'))).toBe('issued')
    for (const patch of [{ kid: 'unknown' }, { kid: 'second' }, { version: 'v2' },
      { expiresAt: '2028-02-08T00:00:00Z' }, { content: { ...file.content, worker_name: 'X' } }]) {
      expect(await verdict({ ...file, ...patch }, { ...keys, second: keys.first })).toBe('invalid')
    }
  } finally { vi.unstubAllEnvs() }
})

it('015 AC-2 keeps temporary samples separate from issuer keys', async () => {
  const { file, keys } = sample()
  expect(await verdict(file, keys)).toBe('sample')
  expect(await verdict(file, sample().keys)).toBe('invalid')
  expect(await verdict(file, {})).toBe('invalid')
})

it('015 AC-3 fails closed on malformed, duplicate and large files', async () => {
  const { file, keys } = sample()
  for (const data of ['{', 'null', '{"kid":"sample",' + encode(file).slice(1), ' '.repeat(65537)]) {
    expect(await checkFile(new Blob([data]), keys)).toBe('invalid')
  }
})

it('015 AC-4 expires at the signed instant', async () => {
  const { file, keys } = sample()
  expect(await verdict(file, keys, Date.parse(file.expiresAt))).toBe('expired')
})

it('025 AC-3 signs the amounts and names displayed in both languages', async () => {
  for (const kind of ['check', 'format'] as const) {
    const { samples, keys } = sample(kind)
    for (const locale of ['en', 'es-CO'] as const) {
      const { file } = samples[locale]
      const english = locale === 'en'
      expect(file.content.worker_name).toBe(english ? 'Emily Carter' : 'Mariana Torres')
      expect(file.content.months[0].totals_minor).toEqual(kind === 'check'
        ? english ? { USD: '30000' } : { COP: '30000000' }
        : english ? { USD: '30100' } : { COP: '30000000', USD: '100' })
      if (kind === 'format') expect(file.expiresAt).toBe('2099-01-01T00:00:00.000Z')
      expect(await verdict(file, keys)).toBe('sample')
      file.content.months[0].totals_minor = { USD: '1' }
      expect(await verdict(file, keys)).toBe('invalid')
    }
  }
})
