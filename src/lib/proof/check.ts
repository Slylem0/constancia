import type { Certificate } from '../verifier/certificate'
import { canonicalize } from '../verifier/integrity'

export type Body = { version: string; kid: string; content: Certificate; expiresAt: string }
export type Proof = Body & { signature: string }
/** A pinned key, optionally with the latest expiry it may sign, so old offline copies stop trusting it alone. */
export type Pin = string | { key: string; until: string }
export type Keys = Record<string, Pin>
export type Result = 'invalid' | 'unsupported' | 'sample' | 'issued' | 'expired' | 'clock'
export const maxFileBytes = 65536
const day = 86400000
export const encode = canonicalize
export const bytes = (body: Body) => new TextEncoder().encode(encode(body))

export function raw(value: string) {
  const decoded = atob(value.replaceAll('-', '+').replaceAll('_', '/'))
  if (btoa(decoded).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') !== value) throw Error()
  return Uint8Array.from(decoded, c => c.charCodeAt(0))
}

export async function importPublic(pin: Pin) {
  return crypto.subtle.importKey('raw', raw(typeof pin === 'string' ? pin : pin.key), 'Ed25519', false, ['verify'])
}

/** Milliseconds for a complete UTC instant, NaN for anything a device could read in its own time zone. */
export function instant(value: string) {
  const time = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value) ? Date.parse(value) : NaN
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 19) === value.slice(0, 19) ? time : NaN
}

export function withinPin(pin: Pin, expiry: number) {
  return typeof pin === 'string' ? Number.isFinite(expiry) : expiry <= instant(pin.until)
}

/** Judge time last, on signed values only. A local issue day can start 14 hours before the same UTC day. */
export function timing(notBefore: string, expiry: number, now: number, sample: boolean): Result {
  if (now < Date.parse(notBefore) - day) return 'clock'
  if (now >= expiry) return 'expired'
  return sample ? 'sample' : 'issued'
}

export async function supported(key: Pin) {
  try {
    await importPublic(key)
    return true
  } catch { return false }
}

export async function verdict(file: Proof, keys: Keys, now = Date.now()): Promise<Result> {
  try {
    const { signature, ...body } = file
    const { kid, version, content, expiresAt } = body
    // A list such as ["sample"] would find the sample key and still not count as a sample.
    if (version !== 'constancia-1' || typeof kid !== 'string' || !Object.hasOwn(keys, kid)
      || !withinPin(keys[kid], instant(expiresAt)) || (kid === 'sample') !== (content.demo === 'true')) return 'invalid'
    const key = await importPublic(keys[kid])
    if (!await crypto.subtle.verify('Ed25519', key, raw(signature), bytes(body))) return 'invalid'
    return timing(content.issued_on, instant(expiresAt), now, kid === 'sample')
  } catch (error) {
    return error instanceof DOMException && error.name === 'NotSupportedError' ? 'unsupported' : 'invalid'
  }
}

/** The signed file travels with the result only when its signature is genuine, so nothing else can be shown. */
export type Opened = { result: Result; file?: Proof }

export async function openFile(blob: Blob, keys: Keys): Promise<Opened> {
  if (blob.size > maxFileBytes) return { result: 'invalid' }
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await blob.arrayBuffer())
    const file = JSON.parse(text)
    if (encode(file) !== text) return { result: 'invalid' }
    const result = await verdict(file, keys)
    return ['sample', 'issued', 'expired', 'clock'].includes(result) ? { result, file } : { result }
  } catch { return { result: 'invalid' } }
}

export async function checkFile(blob: Blob, keys: Keys): Promise<Result> {
  return (await openFile(blob, keys)).result
}
