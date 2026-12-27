import { importPublic, instant, raw, timing, withinPin, type Keys, type Proof, type Result } from './check'
import { confirmedTotals } from '../verifier/totals'

const day = 86400000
const header = 59
const signatureBytes = 64
const maxCurrencies = 6
// The database allows 80 characters, and UTF-8 uses at most 4 bytes for each.
const maxNameBytes = 320
// Reject what could reorder, split or hide a name. Joiners stay: real names and emoji use them.
const unsafeName = /[\p{Cc}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/u
const visibleName = /[^\s\p{Default_Ignorable_Code_Point}]/u
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

export function summaryOf(file: Proof, digest: string, kid: number) {
  const { amounts, count } = confirmedTotals(file.content.months)
  return {
    kid, digest, name: file.content.worker_name, from: file.content.from_date, to: file.content.to_date,
    issued: file.content.issued_on, count: Number(count), expiry: Date.parse(file.expiresAt),
    totals: Object.fromEntries([...amounts].map(([code, value]) => [code, value.toString()])),
  }
}
type Summary = ReturnType<typeof summaryOf>

export function matchesFile(summary: Summary, digest: string, expiresAt: string) {
  return summary.digest === digest && summary.expiry === instant(expiresAt)
}

function days(date: string) {
  // A year past 9999 prints as "+010000-01", which some parsers read back as a date.
  const time = /^\d{4}-\d\d-\d\d$/.test(date) ? Date.parse(date) : NaN
  if (new Date(time).toISOString().slice(0, 10) !== date) throw Error()
  return time / day
}

// Network byte order. The leading byte separates v1 summaries from signed JSON.
export function payload(summary: Summary) {
  const { kid, digest, name, from, to, issued, count, expiry, totals } = summary
  const codes = Object.keys(totals).sort()
  const owner = new TextEncoder().encode(name)
  if (!Number.isInteger(kid) || kid < 0 || kid > 255 || !/^[a-f0-9]{64}$/.test(digest)
    || !Number.isInteger(count) || count < 0 || count > 0xffffffff || from > to
    || !Number.isSafeInteger(expiry) || expiry <= 0 || expiry > 8640000000000000
    || !codes.length || codes.length > maxCurrencies
    || !owner.length || owner.length > maxNameBytes || utf8.decode(owner) !== name
    || unsafeName.test(name) || !visibleName.test(name)) throw Error()
  const bytes = new Uint8Array(header + codes.length * 11 + 2 + owner.length)
  const view = new DataView(bytes.buffer)
  bytes.set([1, kid])
  bytes.set(digest.match(/../g)!.map(pair => parseInt(pair, 16)), 2)
  view.setInt32(34, days(from))
  view.setInt32(38, days(to))
  view.setUint32(42, count)
  view.setBigUint64(46, BigInt(expiry))
  view.setInt32(55, days(issued))
  bytes[54] = codes.length
  codes.forEach((code, i) => {
    const offset = header + i * 11
    const value = BigInt(totals[code])
    if (!/^[A-Z]{3}$/.test(code) || value < 0n || value > 0xffffffffffffffffn) throw Error()
    bytes.set(new TextEncoder().encode(code), offset)
    view.setBigUint64(offset + 3, value)
  })
  const end = header + codes.length * 11
  view.setUint16(end, owner.length)
  bytes.set(owner, end + 2)
  return bytes
}

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export function pack(summary: Summary, signature: Uint8Array) {
  const body = payload(summary)
  if (signature.length !== signatureBytes) throw Error()
  const bytes = new Uint8Array(body.length + signatureBytes)
  bytes.set(body)
  bytes.set(signature, body.length)
  return base64url(bytes)
}

export function read(fragment: string) {
  if (fragment.length > Math.ceil((header + maxCurrencies * 11 + 2 + maxNameBytes + signatureBytes) * 4 / 3)) throw Error()
  const bytes = raw(fragment)
  const view = new DataView(bytes.buffer)
  const end = header + bytes[54] * 11
  if (bytes[0] !== 1 || bytes.length !== end + 2 + view.getUint16(end) + signatureBytes) throw Error()
  const date = (offset: number) => new Date(view.getInt32(offset) * day).toISOString().slice(0, 10)
  const totals: Record<string, string> = {}
  for (let i = 0; i < bytes[54]; i++) {
    const offset = header + i * 11
    const code = String.fromCharCode(...bytes.slice(offset, offset + 3))
    totals[code] = view.getBigUint64(offset + 3).toString()
  }
  const summary = {
    kid: bytes[1], digest: Array.from(bytes.slice(2, 34), b => b.toString(16).padStart(2, '0')).join(''),
    name: utf8.decode(bytes.slice(end + 2, -signatureBytes)),
    from: date(34), to: date(38), count: view.getUint32(42), expiry: Number(view.getBigUint64(46)),
    issued: date(55), totals, signature: bytes.slice(-signatureBytes),
  }
  if (pack(summary, summary.signature) !== fragment) throw Error()
  return summary
}

export async function inspect(fragment: string, keys: Keys, now = Date.now()): Promise<Result> {
  try {
    const data = read(fragment)
    const id = data.kid === 0 ? 'sample' : String(data.kid)
    if (!Object.hasOwn(keys, id) || !withinPin(keys[id], data.expiry)) return 'invalid'
    const key = await importPublic(keys[id])
    if (!await crypto.subtle.verify('Ed25519', key, data.signature, payload(data))) return 'invalid'
    return timing(data.issued, data.expiry, now, data.kid === 0)
  } catch (error) {
    return error instanceof DOMException && error.name === 'NotSupportedError' ? 'unsupported' : 'invalid'
  }
}

export async function visitorSign(summary: Summary) {
  const pair = await crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify']) as CryptoKeyPair
  const body = payload(summary)
  const signature = await crypto.subtle.sign('Ed25519', pair.privateKey, body)
  if (!await crypto.subtle.verify('Ed25519', pair.publicKey, signature, body)) throw Error()
  const publicKey = base64url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)))
  return { fragment: pack(summary, new Uint8Array(signature)), publicKey }
}
