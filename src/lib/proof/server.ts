import 'server-only'
import { sampleAmount } from '../demo/currency.mjs'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, type KeyObject } from 'node:crypto'
import { pack, payload, summaryOf } from './summary'
import { bytes, encode, instant, maxFileBytes, type Body, type Keys, type Proof } from './check'
import type { Certificate } from '../verifier/certificate'

function seal(key: KeyObject, content: Certificate, expiresAt: string, kid: string): Proof {
  if (key.asymmetricKeyType !== 'ed25519') throw Error('Expected Ed25519')
  const body: Body = { version: 'constancia-1', kid, expiresAt, content }
  return { ...body, signature: sign(null, bytes(body), key).toString('base64url') }
}

// Reserved for the trusted issuance transaction. Never accept client snapshots.
export function issue(content: Certificate, expiresAt: string, kid: string) {
  const pem = process.env.CERT_SIGNING_KEY
  if (!pem || kid === 'sample' || content.demo || !(instant(expiresAt) > Date.now())) throw Error('Cannot issue')
  const file = seal(createPrivateKey(pem), content, expiresAt, kid)
  // The checker refuses larger files, so a signature on one would be useless and permanent.
  if (new TextEncoder().encode(encode(file)).length > maxFileBytes) throw Error('Too large')
  return file
}

/** The pin matching the configured key, or why nothing can be signed. Never exposes the key or its errors. */
export function signer(pins: Keys): { kid: number; until: number } | 'missing' | 'unreadable' | 'not_pinned' {
  const pem = process.env.CERT_SIGNING_KEY
  if (!pem) return 'missing'
  let x: string | undefined
  try {
    const key = createPrivateKey(pem)
    if (key.asymmetricKeyType !== 'ed25519') return 'unreadable'
    x = createPublicKey(key).export({ format: 'jwk' }).x
  } catch {
    return 'unreadable'
  }
  for (const [id, pin] of Object.entries(pins)) {
    // A real issuer pin always has an end. Zero and 'sample' belong to the practice key.
    if (!/^[1-9]\d{0,2}$/.test(id) || Number(id) > 255 || typeof pin === 'string') continue
    const until = instant(pin.until)
    if (pin.key === x && until > Date.now()) return { kid: Number(id), until }
  }
  return 'not_pinned'
}

function signedSummary(file: Proof, key: KeyObject, kid: number) {
  const digest = createHash('sha256').update(encode(file.content)).digest('hex')
  const summary = summaryOf(file, digest, kid)
  return pack(summary, sign(null, payload(summary), key))
}

export function issuePaper(content: Certificate, expiresAt: string, kid: number) {
  if (kid === 0) throw Error('Reserved sample ID')
  const file = issue(content, expiresAt, String(kid))
  return { file, fragment: signedSummary(file, createPrivateKey(process.env.CERT_SIGNING_KEY!), kid) }
}

export function sample(kind: 'check' | 'format' = 'check') {
  const portable = kind === 'format'
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  // Long enough that the static page does not show an expired sample between two publications.
  const expiry = portable ? '2099-01-01T00:00:00.000Z' : new Date(Date.now() + 180 * 86400000).toISOString()
  function localized(locale: Locale) {
    const t = catalogs[locale]
    const amount = sampleAmount(30000000, locale)
    const totals: Record<string, string> = { [amount.currency]: String(amount.amount_minor) }
    // The portable reference vector includes a separate USD 1 payment.
    if (portable) totals.USD = String(Number(totals.USD ?? 0) + 100)
    const names = [t['demo.name.alba']]
    if (!portable) names.push(t['demo.name.luz'])
    const file = seal(privateKey, {
      demo: 'true', worker_name: t['demo.name.marisol'], from_date: '2026-06-01', to_date: '2026-06-30',
      issued_on: portable ? '2026-12-01' : new Date().toISOString().slice(0, 10), expires_on: expiry.slice(0, 10),
      declared_count: '0', disputed_count: '0', witness_count: String(names.length),
      months: [{ month: '2026-06', confirmed_count: '3', totals_minor: totals }],
      witnesses: names.map(display_name => ({
        display_name, signed_up_on: '2026-05-01', new_account: 'false',
      })),
    }, expiry, 'sample')
    return { file, fragment: signedSummary(file, privateKey, 0) }
  }
  const samples = { en: localized('en'), 'es-CO': localized('es-CO') }
  return { ...samples.en, samples, keys: { sample: publicKey.export({ format: 'jwk' }).x! } }
}
