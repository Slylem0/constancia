import { createHash, generateKeyPairSync, randomUUID } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { encode, verdict, type Keys } from '../../src/lib/proof/check'
import { inspect } from '../../src/lib/proof/summary'
import { withReferences } from './reference-fixture'

const state = vi.hoisted(() => ({ pins: {} as Keys, rpc: vi.fn(), create: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../../src/lib/proof/issuer-keys', () => ({ get issuerKeys() { return state.pins } }))
vi.mock('@aws-amplifygen3/backend-client-js', () => ({ createClient: state.create }))
const { GET, POST } = await import('../../src/app/api/proof/route')

const id = randomUUID()
const until = '2099-01-01T00:00:00Z'
const soon = () => new Date(Date.now() + 86400000).toISOString().replace('Z', '123+00:00')
// The shared vector is dated in 2027. A real certificate was issued today or earlier.
const issued = () => ({ ...withReferences(), from_date: '2026-10-01', to_date: '2026-12-01', issued_on: '2026-12-01' })
const row = (content: unknown = issued(), expires_at = soon()) => {
  const text = encode(content as Record<string, string>)
  return { content: text, digest: createHash('sha256').update(text).digest('hex'), expires_at }
}
const logs: ReturnType<typeof vi.spyOn>[] = []

function key(type: 'ed25519' | 'x25519' = 'ed25519') {
  const { privateKey, publicKey } = type === 'ed25519' ? generateKeyPairSync('ed25519') : generateKeyPairSync('x25519')
  return { pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(), x: publicKey.export({ format: 'jwk' }).x! }
}

function post(body: unknown = { certificate_id: id, consent: true }, headers: Record<string, string> = { authorization: 'Bearer mine' }) {
  return POST(new Request('http://localhost/api/proof', { method: 'POST', headers,
    body: typeof body === 'string' ? body : JSON.stringify(body) }))
}

let pem: string, x: string
beforeEach(() => {
  ({ pem, x } = key())
  state.pins = { 3: { key: x, until } }
  state.rpc.mockReset().mockImplementation(async () => ({ data: row(), error: null }))
  state.create.mockReset().mockReturnValue({ rpc: state.rpc })
  vi.stubEnv('CERT_SIGNING_KEY', pem)
  vi.stubEnv('NEXT_PUBLIC_AMPLIFY_BACKEND_URL', 'http://backend.test')
  vi.stubEnv('NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY', 'hpk')
  for (const method of ['info', 'log', 'warn', 'error'] as const) logs.push(vi.spyOn(console, method).mockImplementation(() => {}))
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); logs.length = 0 })
const logged = () => JSON.stringify(logs.map(spy => spy.mock.calls))

it('015 AC-18 signs the stored snapshot, and both formats verify offline', async () => {
  expect(await (await GET()).json()).toEqual({ enabled: true })
  const response = await post()
  expect(response.status).toBe(200)
  expect(response.headers.get('cache-control')).toBe('no-store')
  const { file, fragment } = await response.json()
  expect(file.content).toEqual(issued())
  expect(await verdict(file, state.pins)).toBe('issued')
  expect(await inspect(fragment, state.pins)).toBe('issued')
  expect(state.rpc).toHaveBeenCalledExactlyOnceWith('export_certificate', { certificate_id: id })
  // The caller's own token, never an administrator credential.
  const options = state.create.mock.calls[0][2]
  expect(await options.webTokenProvider()).toBe('mine')
  expect(options).not.toHaveProperty('awsCredentialsProvider')
  expect(logged()).not.toMatch(new RegExp([file.signature, fragment, file.content.worker_name, 'PRIVATE KEY'].join('|')))
})

it('015 AC-18 rejects anything the client tries to dictate', async () => {
  const good = { certificate_id: id, consent: true }
  for (const body of ['', '[]', 'null', '{', { certificate_id: id }, { ...good, consent: 'true' }, { ...good, consent: false },
    { ...good, content: withReferences() }, { ...good, digest: 'a'.repeat(64) }, { ...good, expires_at: until }, { ...good, kid: 1 },
    { ...good, certificate_id: [id] }, { ...good, certificate_id: `${id}' or true` }, ' '.repeat(5000) + JSON.stringify(good)]) {
    expect((await post(body)).status).toBe(400)
  }
  expect((await post(good, {})).status).toBe(401)
  expect((await post(good, { authorization: 'Basic abc' })).status).toBe(401)
  expect(state.rpc).not.toHaveBeenCalled()
})

it('015 AC-18 stops reading an oversized body at the limit, counting bytes, with no Content-Length', async () => {
  const send = (chunk: Uint8Array, chunks: number) => {
    let sent = 0
    const cancelled = vi.fn()
    const body = new ReadableStream({
      pull(controller) { if (sent++ < chunks) controller.enqueue(chunk); else controller.close() }, cancel: cancelled,
    }, { highWaterMark: 0 })
    const request = new Request('http://localhost/api/proof', { method: 'POST', body, duplex: 'half',
      headers: { authorization: 'Bearer anything' } } as RequestInit)
    expect(request.headers.has('content-length')).toBe(false)
    return { response: POST(request), cancelled, read: () => sent }
  }
  const flood = send(new Uint8Array(512).fill(32), 1000)
  expect((await flood.response).status).toBe(400)
  expect(flood.cancelled).toHaveBeenCalledOnce()
  expect(flood.read()).toBeLessThan(5)

  // 600 characters, 1200 bytes.
  const wide = send(new TextEncoder().encode('é'.repeat(300)), 2)
  expect((await wide.response).status).toBe(400)
  expect(wide.cancelled).toHaveBeenCalledOnce()

  // Small chunks, even splitting a character, still work.
  const bytes = new TextEncoder().encode(JSON.stringify({ certificate_id: id, consent: true }))
  let at = 0
  const body = new ReadableStream({ pull(controller) {
    if (at < bytes.length) controller.enqueue(bytes.slice(at, at += 7)); else controller.close()
  } })
  expect((await POST(new Request('http://localhost/api/proof', { method: 'POST', body, duplex: 'half',
    headers: { authorization: 'Bearer mine' } } as RequestInit))).status).toBe(200)
  expect(state.rpc).toHaveBeenCalledOnce()
})

it('015 AC-18 refuses a snapshot whose digest, encoding or shape does not hold', async () => {
  const bad = [
    { ...row(), digest: 'a'.repeat(64) },
    { ...row(), content: row().content.replace('COP', 'USD') },
    (() => { const content = JSON.stringify(withReferences(), null, 1)
      return { ...row(), content, digest: createHash('sha256').update(content).digest('hex') } })(),
    { ...row(), content: null }, null,
  ]
  for (const data of bad) {
    state.rpc.mockResolvedValueOnce({ data, error: null })
    const response = await post()
    expect(response.status).toBe(503)
    expect(await response.json()).toBeNull()
  }
})

it('015 AC-15 answers 422 for a certificate no paper can carry', async () => {
  const none = withReferences()
  none.months = none.months.map(month => ({ ...month, confirmed_count: '0', totals_minor: {} }))
  for (const content of [none, { ...withReferences(), demo: 'true' }]) {
    state.rpc.mockResolvedValueOnce({ data: row(content), error: null })
    expect((await post()).status).toBe(422)
  }
  // Expired between the database read and the signature.
  state.rpc.mockResolvedValueOnce({ data: row(undefined, '2020-01-01T00:00:00+00:00'), error: null })
  expect((await post()).status).toBe(409)
})

it('015 AC-18/20 maps database refusals and hides everything else', async () => {
  for (const [code, status] of [['PT404', 404], ['PT409', 409], ['PT429', 429], ['42501', 401], ['XX000', 503]] as const) {
    state.rpc.mockResolvedValueOnce({ data: null, error: { code, message: 'secret detail' } })
    const response = await post()
    expect(response.status).toBe(status)
    expect(await response.text()).toBe('null')
  }
  state.rpc.mockRejectedValueOnce(new Error('secret detail'))
  expect((await post()).status).toBe(503)
  expect(logged()).not.toContain('secret detail')
})

it('015 AC-19 stays off without a usable, pinned key and never falls back to the sample', async () => {
  const other = key()
  const cases: [string, string | undefined, Keys][] = [
    ['no key', undefined, { 3: { key: x, until } }],
    ['empty key', '', { 3: { key: x, until } }],
    ['unreadable key', 'not-a-key-CANARY', { 3: { key: x, until } }],
    ['public half only', x, { 3: { key: x, until } }],
    ['another type', key('x25519').pem, { 3: { key: x, until } }],
    ['nothing pinned', pem, {}],
    ['another key pinned', pem, { 3: { key: other.x, until } }],
    ['pinned as the sample', pem, { sample: x, 0: { key: x, until } }],
    ['pinned outside the ID range', pem, { 256: { key: x, until }, '03': { key: x, until }, one: { key: x, until } }],
    ['pin already ended', pem, { 3: { key: x, until: '2020-01-01T00:00:00Z' } }],
  ]
  for (const [name, value, pins] of cases) {
    vi.stubEnv('CERT_SIGNING_KEY', value)
    state.pins = pins
    expect(await (await GET()).json(), name).toEqual({ enabled: false })
    const response = await post()
    expect(response.status, name).toBe(503)
    expect(await response.text(), name).toBe('null')
  }
  expect(state.rpc).not.toHaveBeenCalled()
  expect(logged()).not.toMatch(/CANARY|PRIVATE|DECODER|asn1/i)
})

it('015 AC-14 refuses to sign past the end of the pin', async () => {
  state.pins = { 3: { key: x, until: new Date(Date.now() + 3600000).toISOString() } }
  expect(await (await GET()).json()).toEqual({ enabled: true })
  expect((await post()).status).toBe(503)
})

it('015 AC-19 ships with no real key pinned', async () => {
  const { issuerKeys } = await vi.importActual<typeof import('../../src/lib/proof/issuer-keys')>('../../src/lib/proof/issuer-keys')
  expect(issuerKeys).toEqual({})
})

it('015 AC-19 Next applies no-store to API responses and keeps normal page revalidation', async () => {
  const { unstable_getResponseFromNextConfig } = await import('next/experimental/testing/server')
  const { default: nextConfig } = await import('../../next.config')
  for (const path of ['/api/proof', '/api/letter', '/check']) {
    const response = await unstable_getResponseFromNextConfig({ url: 'https://app.test' + path, nextConfig })
    expect(response.headers.get('cache-control'), path).toBe(path === '/check' ? 'no-cache' : 'no-store')
  }
})
