import { createHash, generateKeyPairSync, sign, type KeyObject } from 'node:crypto'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { bytes, checkFile, encode, verdict, type Body, type Keys, type Proof } from '../../src/lib/proof/check'
import { issue, issuePaper, sample } from '../../src/lib/proof/server'
import { inspect, pack, payload, read, summaryOf } from '../../src/lib/proof/summary'
import type { Certificate } from '../../src/lib/verifier/certificate'
import { withReferences } from './reference-fixture'

vi.mock('server-only', () => ({}))
afterEach(() => { vi.unstubAllEnvs() })

const now = Date.parse('2027-01-10T00:00:00Z')
const expiry = '2027-02-08T15:00:00.000Z'

function issuer() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  vi.stubEnv('CERT_SIGNING_KEY', privateKey.export({ format: 'pem', type: 'pkcs8' }).toString())
  return { privateKey, x: publicKey.export({ format: 'jwk' }).x! }
}

/** What someone holding the key could sign, bypassing every check in the server module. */
function forge(key: KeyObject, patch: Partial<Body> = {}): Proof {
  const body: Body = { version: 'constancia-1', kid: '7', expiresAt: expiry, content: withReferences(), ...patch }
  return { ...body, signature: sign(null, bytes(body), key).toString('base64url') }
}

function binary(change: (view: DataView, data: Uint8Array) => void, key: KeyObject, content = withReferences()) {
  const file = { ...forge(key), content }
  const body = payload(summaryOf(file, createHash('sha256').update(encode(content)).digest('hex'), 7))
  change(new DataView(body.buffer), body)
  return Buffer.concat([body, sign(null, body, key)]).toString('base64url')
}

/** Where the two-byte name length starts, after the currency entries. */
const nameAt = (data: Uint8Array) => 59 + data[54] * 11

const inFile = (text: string | Uint8Array<ArrayBuffer>, keys: Keys) => checkFile(new Blob([text]), keys)

describe('015 AC-12 malformed input fails closed', () => {
  it('rejects every file that is not the exact canonical text', async () => {
    const { file, keys } = sample()
    const text = encode(file)
    expect(await inFile(text, keys)).toBe('sample')
    for (const bad of [text + '\n', ' ' + text, '\uFEFF' + text, JSON.stringify(file, null, 2),
      text.replace('"demo"', '"d\\u0065mo"'), text.replace('"kid":"sample"', '"kid":["sample"]'),
      text.replace('"kid":"sample"', '"kid":"sample","kid":"sample"'),
      text.slice(0, -1) + ',"zz":1}', '['.repeat(65000), '{"a":'.repeat(12000), '1e999', '""', '[]', '0']) {
      expect(await inFile(bad, keys)).toBe('invalid')
    }
    expect(await inFile(new Uint8Array([0x7b, 0xff, 0x7d]), keys)).toBe('invalid')
  })

  it('rejects base64url variants of one signature', async () => {
    const { file, fragment, keys } = sample()
    const last = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
    const spare = last[last.indexOf(file.signature.at(-1)!) + 1]
    for (const signature of [file.signature + '==', file.signature.slice(0, -1) + spare, ' ' + file.signature,
      file.signature.slice(0, 40) + '\n' + file.signature.slice(40), '', 'A'.repeat(86)]) {
      expect(await verdict({ ...file, signature }, keys)).toBe('invalid')
    }
    for (const bad of [fragment + '=', '%20' + fragment, fragment + '\n', fragment + 'A', '#' + fragment,
      Buffer.from(fragment, 'base64url').toString('base64'), 'A'.repeat(247), 'A'.repeat(252), 'A'.repeat(253), 'A'.repeat(1e6), '😀']) {
      if (bad !== fragment) expect(await inspect(bad, keys)).toBe('invalid')
    }
  })

  it('rejects a signature made malleable by adding the group order', async () => {
    const { file, keys } = sample()
    const signature = Buffer.from(file.signature, 'base64url')
    const order = 2n ** 252n + 27742317777372353535851937790883648493n
    let scalar = BigInt('0x' + Buffer.from(signature.subarray(32)).reverse().toString('hex')) + order
    for (let i = 32; i < 64; i++) { signature[i] = Number(scalar & 255n); scalar >>= 8n }
    expect(await verdict({ ...file, signature: signature.toString('base64url') }, keys)).toBe('invalid')
  })

  it('rejects signed summaries with impossible numbers, dates or currencies', async () => {
    const { privateKey, x } = issuer()
    const two = withReferences()
    two.months[0].totals_minor = { COP: '100', USD: '200' }
    const ascii = (text: string) => new TextEncoder().encode(text)
    expect(await inspect(binary(() => {}, privateKey, two), { 7: x }, now)).toBe('issued')
    const cases: [string, (view: DataView, data: Uint8Array) => void][] = [
      ['unsorted', (_, data) => { data.set(ascii('USD'), 59); data.set(ascii('COP'), 70) }],
      ['duplicate', (_, data) => { data.set(ascii('COP'), 70) }],
      ['lowercase', (_, data) => { data.set(ascii('cop'), 59) }],
      ['no currency', (_, data) => { data[54] = 0 }],
      ['wrong length', (_, data) => { data[54] = 1 }],
      ['version', (_, data) => { data[0] = 2 }],
      ['start after end', view => { view.setInt32(34, view.getInt32(38) + 1) }],
      ['issue overflow', view => { view.setInt32(55, 0x7fffffff) }],
      ['date overflow', view => { view.setInt32(38, 0x7fffffff) }],
      ['date underflow', view => { view.setInt32(34, -0x80000000) }],
      ['year 10000', view => { view.setInt32(38, 2932897) }],
      ['zero expiry', view => { view.setBigUint64(46, 0n) }],
      ['huge expiry', view => { view.setBigUint64(46, 0xffffffffffffffffn) }],
      ['name length past the end', (view, data) => { view.setUint16(nameAt(data), 9999) }],
      ['name length short', (view, data) => { view.setUint16(nameAt(data), 1) }],
      ['name is not UTF-8', (_, data) => { data[nameAt(data) + 2] = 0xff }],
      ['unsafe expiry', view => { view.setBigUint64(46, 9007199254740993n) }],
    ]
    for (const [name, change] of cases) {
      expect(await inspect(binary(change, privateKey, two), { 7: x }, now), name).toBe('invalid')
    }
  })

  it('refuses to pack totals or counts that do not fit', () => {
    const { file, fragment } = sample()
    const digest = read(fragment).digest
    const month = file.content.months[0]
    for (const value of ['18446744073709551616', '-1', '1.5']) {
      month.totals_minor = { COP: value }
      expect(() => payload(summaryOf(file, digest, 1)), value).toThrow()
    }
    month.totals_minor = { COP: '1' }
    month.confirmed_count = '4294967296'
    expect(() => payload(summaryOf(file, digest, 1))).toThrow()
  })
})

describe('015 AC-13 keys and formats cannot be confused', () => {
  it('never accepts the sample key as an issuer or the reverse', async () => {
    const { privateKey, x } = issuer()
    const demo: Certificate = { ...withReferences(), demo: 'true' }
    const at = (file: Proof, keys: Keys) => verdict(file, keys, now)
    expect(await at(forge(privateKey), { 7: x })).toBe('issued')
    expect(await at(forge(privateKey, { content: demo }), { 7: x })).toBe('invalid')
    expect(await at(forge(privateKey, { kid: 'sample' }), { sample: x })).toBe('invalid')
    expect(await at(forge(privateKey, { kid: 'constructor' }), { 7: x })).toBe('invalid')
    expect(await at(forge(privateKey, { kid: '__proto__' }), { 7: x })).toBe('invalid')
    const practice = sample()
    const signed = read(practice.fragment)
    expect(await inspect(pack({ ...signed, kid: 7 }, signed.signature), { ...practice.keys, 7: x }, now)).toBe('invalid')
    expect(() => issuePaper(demo, expiry, 7)).toThrow()
    for (const kid of [0, 256, -1, 1.5, NaN]) expect(() => issuePaper(withReferences(), expiry, kid)).toThrow()
  })

  it('never verifies one format as the other', async () => {
    const { privateKey, x } = issuer()
    const file = forge(privateKey)
    const summary = summaryOf(file, createHash('sha256').update(encode(file.content)).digest('hex'), 7)
    const crossed = pack(summary, Buffer.from(file.signature, 'base64url'))
    expect(await inspect(crossed, { 7: x }, now)).toBe('invalid')
    const signature = sign(null, payload(summary), privateKey).toString('base64url')
    expect(await verdict({ ...file, signature }, { 7: x }, now)).toBe('invalid')
  })

  it('refuses a key of another type', () => {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
    vi.stubEnv('CERT_SIGNING_KEY', privateKey.export({ format: 'pem', type: 'pkcs8' }).toString())
    expect(() => issue(withReferences(), expiry, '7')).toThrow()
  })
})

describe('015 AC-14 time cannot be stretched', () => {
  it('accepts only a complete UTC instant as the expiry', async () => {
    const { privateKey, x } = issuer()
    for (const expiresAt of ['2027-02-08', '2027-02-08T15:00:00', 'February 8, 2027', '2027-02-30T00:00:00Z',
      '2027-02-08T15:00:00+05:00', '+012027-02-08T15:00:00Z']) {
      expect(await verdict(forge(privateKey, { expiresAt }), { 7: x }, now), expiresAt).toBe('invalid')
      expect(() => issue(withReferences(), expiresAt, '7'), expiresAt).toThrow()
    }
  })

  it('does not vouch for a certificate when the device clock is before it existed', async () => {
    const { privateKey, x } = issuer()
    const file = forge(privateKey)
    const fragment = binary(() => {}, privateKey)
    for (const wrong of [0, Date.parse('2026-06-01T00:00:00Z'), Date.parse('2027-01-07T23:00:00Z')]) {
      expect(await verdict(file, { 7: x }, wrong)).toBe('clock')
      expect(await inspect(fragment, { 7: x }, wrong)).toBe('clock')
    }
    // Issued on January 9 local time, up to 14 hours before that day starts in UTC.
    expect(await verdict(file, { 7: x }, Date.parse('2027-01-08T10:00:00Z'))).toBe('issued')
    expect(await inspect(fragment, { 7: x }, Date.parse('2027-01-08T10:00:00Z'))).toBe('issued')
  })

  it.each([
    ['2026-12-31', '2027-01-06', 'clock'],
    ['2027-01-31', '2027-01-10', 'issued'],
  ])('checks issuance independently of period end %s', async (to_date, date, expected) => {
    const { privateKey, x } = issuer()
    const content = { ...withReferences(), from_date: '2026-12-01', to_date, issued_on: '2027-01-09' }
    expect(await inspect(binary(() => {}, privateKey, content), { 7: x }, Date.parse(date))).toBe(expected)
  })

  it('expires exactly at the signed instant in both formats', async () => {
    const { privateKey, x } = issuer()
    const fragment = binary(() => {}, privateKey)
    const end = Date.parse(expiry)
    expect(await inspect(fragment, { 7: x }, end - 1)).toBe('issued')
    expect(await inspect(fragment, { 7: x }, end)).toBe('expired')
    expect(await verdict(forge(privateKey), { 7: x }, end - 1)).toBe('issued')
    expect(await verdict(forge(privateKey), { 7: x }, end)).toBe('expired')
  })

  it('stops trusting a key after its pinned end, even in an old offline copy', async () => {
    const { privateKey, x } = issuer()
    const fragment = binary(() => {}, privateKey)
    const until = (date: string): Keys => ({ 7: { key: x, until: date } })
    expect(await verdict(forge(privateKey), until('2027-07-01T00:00:00Z'), now)).toBe('issued')
    expect(await inspect(fragment, until('2027-07-01T00:00:00Z'), now)).toBe('issued')
    expect(await verdict(forge(privateKey), until('2027-02-01T00:00:00Z'), now)).toBe('invalid')
    expect(await inspect(fragment, until('2027-02-01T00:00:00Z'), now)).toBe('invalid')
    expect(await inspect(fragment, until('not a date'), now)).toBe('invalid')
  })
})

describe('015 AC-15 the signer refuses what the checker would reject', () => {
  it('does not sign an expired certificate', () => {
    issuer()
    expect(() => issue(withReferences(), '2020-01-01T00:00:00.000Z', '7')).toThrow()
  })

  it('does not sign a file above the size the checker opens', () => {
    issuer()
    const large = withReferences()
    large.references = Array.from({ length: 900 }, () => large.references![0])
    expect(encode(large).length).toBeGreaterThan(65536)
    expect(() => issue(large, expiry, '7')).toThrow()
  })
})

describe('015 AC-16 offline copy', () => {
  const page = (script: string) => new Response(`<link href="/_next/static/${script}.css"><script src="/_next/static/${script}.js"></script>`,
    { headers: { 'content-type': 'text/html' } })

  function worker(stored = new Map<string, Response>(), locks?: LockManager) {
    const key = (request: string | Request) => typeof request === 'string' ? request : new URL(request.url).pathname
    const network = { answer: async (path: string): Promise<Response> => path === '/check' ? page('one') : new Response(path) }
    const cache = {
      match: async (request: string | Request) => stored.get(key(request))?.clone(),
      put: async (request: string | Request, response: Response) => { stored.set(key(request), response) },
      keys: async () => [...stored.keys()].map(path => new LocalRequest(path)),
      delete: async (request: string | Request) => stored.delete(key(request)),
      addAll: async (requests: Request[]) => {
        for (const request of requests) stored.set(key(request), await network.answer(key(request)))
      },
    }
    class LocalRequest extends Request {
      constructor(path: string, init?: RequestInit) { super(new URL(path, 'https://app.test'), init) }
    }
    const handlers: Record<string, (event: unknown) => void> = {}
    const self = { navigator: { locks }, location: { origin: 'https://app.test' }, skipWaiting() {}, clients: { claim() {} },
      addEventListener: (type: string, handler: (event: unknown) => void) => { handlers[type] = handler } }
    const context = vm.createContext({ self, URL, Set, Error, Request: LocalRequest,
      caches: { open: async () => cache }, fetch: (request: string | Request) => network.answer(key(request)) })
    vm.runInContext(readFileSync('public/check-sw.js', 'utf8'), context)
    return { stored, network,
      idle: () => vm.runInContext('queue', context),
      async prepare(from = 'https://app.test/check') {
        let work: Promise<unknown> | undefined
        let ready: unknown
        handlers.message({ data: 'prepare', source: { url: from }, ports: [{ postMessage: (value: unknown) => { ready = value } }],
          waitUntil: (promise: Promise<unknown>) => { work = promise } })
        await work
        return ready
      },
      async open(url: string, mode = 'navigate') {
        let answer: Promise<Response> | undefined
        handlers.fetch({ request: { method: 'GET', mode, url: 'https://app.test' + url },
          respondWith: (response: Promise<Response>) => { answer = response } })
        return answer
      } }
  }

  it('prunes interrupted updates on restart under the shared lock', async () => {
    const sw = worker()
    await sw.prepare()
    sw.stored.set('/_next/static/old.js', new Response('old'))
    const restarted = worker(sw.stored, {
      request: (_name: string, run: () => Promise<void>) => run(),
    } as LockManager)
    await restarted.idle()
    expect([...sw.stored.keys()].sort()).toEqual(['/check', '/_next/static/one.css', '/_next/static/one.js'].sort())
  })

  it('never stores a fragment, a query, a redirect or another page', async () => {
    const sw = worker()
    expect(await sw.prepare('https://app.test/v#t=secret')).toBeUndefined()
    expect(await sw.prepare('https://app.test/check#secret')).toBe(true)
    await sw.open('/check#secret')
    expect(await sw.open('/check?next=secret')).toBeUndefined()
    expect(await sw.open('/api/proof', 'cors')).toBeUndefined()
    expect([...sw.stored.keys()].sort()).toEqual(['/_next/static/one.css', '/_next/static/one.js', '/check'])
  })

  it('keeps the last good copy when a refresh fails', async () => {
    const sw = worker()
    await sw.prepare()
    sw.network.answer = async () => new Response('<script src="https://evil.test/x.js"></script>', { headers: { 'content-type': 'text/html' } })
    expect(await sw.prepare()).toBe(false)
    expect(await (await sw.open('/check'))!.text()).toContain('evil')
    sw.network.answer = async () => { throw Error('offline') }
    expect(await (await sw.open('/check'))!.text()).toContain('one.js')
  })

  it('opens the saved checker when the host answers with an error', async () => {
    const sw = worker()
    await sw.prepare()
    sw.network.answer = async () => new Response('paused', { status: 503 })
    expect(await (await sw.open('/check'))!.text()).toContain('one.js')
  })

  it('serializes tabs and rolls back a partial download before the next refresh', async () => {
    const sw = worker()
    await sw.prepare()
    let attempts = 0
    let beforeNext: string[] = []
    let resume!: () => void
    const gate = new Promise<void>(resolve => { resume = resolve })
    sw.network.answer = async path => {
      if (path === '/check') {
        if (++attempts === 1) return page('two')
        beforeNext = [...sw.stored.keys()].sort()
        return page('three')
      }
      if (path.endsWith('two.js')) { await gate; throw Error('offline') }
      return new Response(path)
    }
    const failed = sw.prepare()
    await vi.waitFor(() => expect(attempts).toBe(1))
    const next = sw.prepare()
    await new Promise(resolve => setImmediate(resolve))
    expect(attempts).toBe(1)
    expect(await sw.stored.get('/check')!.clone().text()).toContain('one.js')
    expect(sw.stored.has('/_next/static/one.js')).toBe(true)
    resume()
    expect(await failed).toBe(false)
    expect(await next).toBe(true)
    expect(beforeNext).toEqual(['/_next/static/one.css', '/_next/static/one.js', '/check'])
    expect([...sw.stored.keys()].sort()).toEqual(['/_next/static/three.css', '/_next/static/three.js', '/check'])
  })

  it('drops scripts of a replaced build, so a withdrawn key does not linger', async () => {
    const sw = worker()
    await sw.prepare()
    sw.network.answer = async path => path === '/check' ? page('two') : new Response(path)
    expect(await sw.prepare()).toBe(true)
    expect([...sw.stored.keys()].sort()).toEqual(['/_next/static/two.css', '/_next/static/two.js', '/check'])
  })
})
