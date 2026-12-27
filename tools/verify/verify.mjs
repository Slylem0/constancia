// Node 22+. Only this fictional sample is pinned. No production key exists yet.
import { createHash, webcrypto } from 'node:crypto'
import { open } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

/** @type {Record<string, string | { key: string, until: string }>} */
const keys = { sample: 'kW3qOg2dyXZXrsJUTykiab4-YPFyVoTyrBvDgwqgWBs' }
const day = 86400000
const limit = 65536
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

function requireValid(condition) {
  if (!condition) throw Error('Invalid certificate')
}

function decode(text) {
  const bytes = Buffer.from(text, 'base64url')
  requireValid(bytes.toString('base64url') === text)
  return bytes
}

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(k => canonical(k) + ':' + canonical(value[k])).join(',') + '}'
  }
  if (typeof value === 'string') requireValid(value.isWellFormed())
  if (typeof value === 'number') requireValid(Number.isFinite(value))
  return JSON.stringify(value)
}

function instant(text) {
  const time = Date.parse(text)
  const iso = new Date(time).toISOString()
  requireValid(iso.length === 24 && (iso === text || iso.replace('.000Z', 'Z') === text))
  return time
}

function file(bytes) {
  requireValid(bytes.length <= limit)
  const text = utf8.decode(bytes)
  const object = JSON.parse(text)
  requireValid(canonical(object) === text)
  const { signature, ...body } = object
  const { version, kid, content, expiresAt } = body
  requireValid(version === 'constancia-1' && typeof kid === 'string')
  requireValid((kid === 'sample') === (content.demo === 'true'))
  const details = canonical(content)
  return {
    kid, message: Buffer.from(canonical(body)), signature: decode(signature),
    issued: Date.parse(content.issued_on), expiry: instant(expiresAt), details,
    digest: createHash('sha256').update(details).digest('hex'),
  }
}

function summary(fragment) {
  requireValid(fragment.length <= 682)
  const bytes = decode(fragment)
  const message = bytes.subarray(0, -64)
  const count = message[54]
  requireValid(message[0] === 1 && count >= 1 && count <= 6)
  const end = 59 + count * 11
  const size = message.readUInt16BE(end)
  requireValid(size >= 1 && size <= 320 && message.length === end + 2 + size)
  const name = utf8.decode(message.subarray(end + 2))
  requireValid(!/[\p{Cc}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/u.test(name))
  requireValid(/[^\s\p{Default_Ignorable_Code_Point}]/u.test(name))

  const totals = []
  let previous = ''
  for (let i = 59; i < end; i += 11) {
    const code = message.toString('latin1', i, i + 3)
    requireValid(/^[A-Z]{3}$/.test(code) && code > previous)
    previous = code
    totals.push(code + ' ' + message.readBigUInt64BE(i + 3))
  }
  function date(offset) {
    const iso = new Date(message.readInt32BE(offset) * day).toISOString()
    requireValid(iso.length === 24)
    return iso.slice(0, 10)
  }
  const from = date(34), to = date(38), issued = date(55)
  const expiry = Number(message.readBigUInt64BE(46))
  requireValid(from <= to && expiry > 0 && expiry <= 8640000000000000)
  return {
    kid: message[1] ? String(message[1]) : 'sample', message, signature: bytes.subarray(-64),
    digest: message.toString('hex', 2, 34), issued: Date.parse(issued), expiry,
    details: `${name} | ${from} to ${to} | issued ${issued} | ${message.readUInt32BE(42)} confirmed | minor units: ${totals.join(', ')}`,
  }
}

// Test harnesses can supply isolated pins and a clock. The command accepts neither.
export async function verify(input, pins = keys, now = Date.now()) {
  try {
    const { kid, message, signature, issued, expiry, digest, details } =
      typeof input === 'string' ? summary(input) : file(input)
    requireValid(Object.hasOwn(pins, kid) && signature.length === 64)
    const pin = pins[kid]
    if (typeof pin !== 'string') requireValid(expiry <= instant(pin.until))
    const raw = decode(typeof pin === 'string' ? pin : pin.key)
    const key = await webcrypto.subtle.importKey('raw', raw, 'Ed25519', false, ['verify'])
    requireValid(await webcrypto.subtle.verify('Ed25519', key, signature, message))
    const status = now < issued - day ? 'clock' : now >= expiry ? 'expired'
      : kid === 'sample' ? 'sample' : 'issued'
    return { status, digest, expiry, details }
  } catch (error) {
    return { status: error.name === 'NotSupportedError' ? 'unsupported' : 'invalid' }
  }
}

async function readInput(arg) {
  if (/^https?:\/\//i.test(arg)) {
    const url = new URL(arg)
    requireValid(url.pathname === '/check' && arg.includes('#'))
    return arg.slice(arg.indexOf('#') + 1)
  }
  const handle = await open(arg)
  try {
    requireValid((await handle.stat()).isFile())
    const buffer = Buffer.alloc(limit + 1)
    let used = 0
    while (used < buffer.length) {
      const { bytesRead } = await handle.read(buffer, used, buffer.length - used)
      if (!bytesRead) break
      used += bytesRead
    }
    return buffer.subarray(0, used)
  } finally { await handle.close() }
}

async function main() {
  console.log('Only samples can verify. There is no production key yet.')
  try {
    requireValid(process.argv.length === 3)
    const result = await verify(await readInput(process.argv[2]))
    if (result.status === 'sample' || result.status === 'issued') {
      console.log(result.status === 'sample' ? 'This is a sample. Its signature matches.' : 'The signature matches a pinned issuer key.')
      console.log('Compare the name with the paper and an ID.')
      console.log(result.details)
      console.log('Content SHA-256:', result.digest, 'Expires:', new Date(result.expiry).toISOString())
      console.log('This cannot establish revocation status, identity or whether money moved.')
      return 0
    }
    if (result.status === 'unsupported') {
      console.log('This runtime cannot check Ed25519 signatures.')
      return 2
    }
    console.log(result.status === 'clock' ? 'Check your clock. It is too early.'
      : result.status === 'expired' ? 'This copy has expired.' : 'Could not verify this copy.')
    return 1
  } catch {
    console.log('Cannot read input. Use node verify.mjs FILE or node verify.mjs "QR_ADDRESS".')
    return 2
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main()
}
