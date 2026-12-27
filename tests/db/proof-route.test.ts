import { createHash, generateKeyPairSync, randomUUID } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, it, vi } from 'vitest'
import { encode, verdict, type Keys } from '../../src/lib/proof/check'
import { inspect } from '../../src/lib/proof/summary'
import type { Certificate } from '../../src/lib/verifier/certificate'
import { withReferences } from '../unit/reference-fixture'
import { deleteUser, localSettings, query, signIn } from './local'

const pins = vi.hoisted(() => ({}) as Keys)
vi.mock('server-only', () => ({}))
vi.mock('../../src/lib/proof/issuer-keys', () => ({ issuerKeys: pins }))
const { GET, POST } = await import('../../src/app/api/proof/route')

it('015 AC-18/19/20 exports only the owner\'s active, intact certificate under real permissions', async () => {
  const logger = vi.spyOn(console, 'info').mockImplementation(() => {})
  const { endpoint, mail } = localSettings()
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  pins[9] = { key: publicKey.export({ format: 'jwk' }).x!, until: '2099-01-01T00:00:00Z' }
  vi.stubEnv('CERT_SIGNING_KEY', privateKey.export({ format: 'pem', type: 'pkcs8' }).toString())
  for (const name of ['AMPLIFY_BACKEND_URL', 'NEXT_PUBLIC_AMPLIFY_BACKEND_URL']) vi.stubEnv(name, endpoint)
  for (const name of ['AMPLIFY_BACKEND_PUBLISHABLE_KEY', 'NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY']) vi.stubEnv(name, 'hpk_v1.local')
  const clients = Array.from({ length: 2 }, () => createClient(endpoint, 'hpk_v1.local', {
    auth: { authMode: 'token', sessionStore: 'memory', crossTabSync: false },
  }))
  const emails = clients.map(() => `proof-${randomUUID()}@example.test`)
  const users: string[] = []
  const ids = { good: randomUUID(), expired: randomUUID(), revoked: randomUUID(), withdrawn: randomUUID(),
    unlinked: randomUUID(), wrongDigest: randomUUID(), brokenChain: randomUUID() }
  const intact = randomUUID(), broken = randomUUID()
  const repair = `update public.link set last_hash = 'GENESIS' where id = '${broken}'`
  const content: Certificate = { ...withReferences(), worker_name: 'Zoë <b>Ñandú</b>',
    from_date: '2026-10-01', to_date: '2026-12-01', issued_on: '2026-12-01' }
  const text = encode(content)
  const digest = createHash('sha256').update(text).digest('hex')
  const sql = (value: string) => `'${value.replaceAll("'", "''")}'`
  try {
    for (const [index, client] of clients.entries()) users.push(await signIn(client, emails[index], mail))
    const [worker, other] = users
    const add = (id: string, body: string | null, sum: string, expires: string, revoked = 'null', withdrawn = 'null') =>
      `('${id}', '${worker}', '${id}', ${body === null ? 'null' : sql(body)}, '${sum}', now() + interval '${expires}', ${revoked}, ${withdrawn})`
    query(`insert into public.profile (user_id, name) values ('${worker}', 'Proof Worker'), ('${other}', 'Other Worker');
      insert into public.link (id, worker_id, witness_id, display_name, status, accepted_at) values
        ('${intact}', '${worker}', '${other}', 'Intact', 'active', now()),
        ('${broken}', '${worker}', '${other}', 'Broken', 'inactive', now());
      insert into public.certificate (id, worker_id, token_hash, content, digest, expires_at, revoked_at, withdrawn_at) values
        ${[add(ids.good, text, digest, '1 day'), add(ids.expired, text, digest, '-1 second'),
          add(ids.revoked, text, digest, '1 day', 'now()'), add(ids.withdrawn, null, digest, '1 day', 'null', 'now()'),
          add(ids.unlinked, text, digest, '1 day'), add(ids.brokenChain, text, digest, '1 day'), add(ids.wrongDigest, text, 'a'.repeat(64), '1 day')].join(',')};
      insert into private.certificate_link (certificate_id, link_id) values ${
        [ids.good, ids.expired, ids.revoked, ids.withdrawn, ids.wrongDigest].map(id => `('${id}', '${intact}')`).join(',')},
        ('${ids.brokenChain}', '${intact}'), ('${ids.brokenChain}', '${broken}');`)
    const tokens = await Promise.all(clients.map(async client => (await client.auth.getSession()).data?.session?.access_token))
    const request = (id: string, token = tokens[0], extra = {}) => POST(new Request('http://localhost/api/proof', {
      method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {},
      body: JSON.stringify({ certificate_id: id, consent: true, ...extra }),
    }))
    const used = () => query(`select used_count from private.quota_usage where user_id = '${worker}' and action = 'proof'`)

    expect(await (await GET()).json()).toEqual({ enabled: true })

    // Another account and nobody at all.
    const foreign = await request(ids.good, tokens[1])
    const missing = await request(randomUUID(), tokens[1])
    expect([foreign.status, await foreign.text()]).toEqual([404, 'null'])
    expect([missing.status, await missing.text()]).toEqual([404, 'null'])
    expect([...foreign.headers]).toEqual([...missing.headers])
    expect((await request(ids.good, '')).status).toBe(401)
    expect((await request(ids.good, 'forged.token.value')).status).toBe(401)
    const anonymous = createClient(endpoint, 'hpk_v1.local', { auth: { sessionStore: 'memory', crossTabSync: false } })
    expect((await anonymous.rpc('export_certificate', { certificate_id: ids.good })).error).not.toBeNull()
    const direct = await Promise.all([ids.good, randomUUID()].map(certificate_id =>
      clients[1].rpc('export_certificate', { certificate_id })))
    expect(direct[0].error).toMatchObject({ code: 'PT404' })
    expect({ ...direct[0].error, requestId: '' }).toEqual({ ...direct[1].error, requestId: '' })
    // Refused callers leave no trace that tells the two cases apart.
    expect(query(`select 1 from private.quota_usage where user_id = '${other}' and action = 'proof'`)).toEqual([])

    for (const id of [ids.expired, ids.revoked, ids.withdrawn, ids.unlinked]) expect((await request(id)).status, id).toBe(409)
    // Other test files require every chain in the database to be intact, so break this one only for its request.
    query(`update public.link set last_hash = 'broken' where id = '${broken}'`)
    const tampered = await request(ids.brokenChain)
    query(repair)
    expect(tampered.status).toBe(409)
    expect(used()).toEqual([])
    expect((await request(ids.good, undefined, { content })).status).toBe(400)

    const response = await request(ids.good)
    expect(response.status).toBe(200)
    const { file, fragment } = await response.json()
    expect(file.content).toEqual(content)
    const stored = query(`select extract(epoch from date_trunc('milliseconds', expires_at)) * 1000 as at
      from public.certificate where id = '${ids.good}'`)
    expect(Date.parse(file.expiresAt)).toBe(Number(stored[0].at))
    expect(await verdict(file, pins)).toBe('issued')
    expect(await inspect(fragment, pins)).toBe('issued')

    // The stored digest does not match the stored content. The unit already spent is not returned (AC-20).
    expect(used()).toEqual([{ used_count: '1' }])
    expect((await request(ids.wrongDigest)).status).toBe(503)
    expect(used()).toEqual([{ used_count: '2' }])

    query(`update private.quota_usage set used_count = 9 where user_id = '${worker}' and action = 'proof'`)
    expect((await request(ids.good)).status).toBe(200)
    expect((await request(ids.good)).status).toBe(429)
    expect(used()).toEqual([{ used_count: '10' }])

    // Losing the key turns the route off for the owner too.
    vi.stubEnv('CERT_SIGNING_KEY', '')
    expect((await request(ids.good)).status).toBe(503)
    expect(JSON.stringify(logger.mock.calls)).not.toMatch(/Ñandú|PRIVATE KEY|signature/)
  } finally {
    logger.mockRestore()
    vi.unstubAllEnvs()
    query(repair)
    for (const user of users) {
      query(`select private.withdraw_account_certificates('${user}');
        delete from private.quota_usage where user_id = '${user}';`)
    }
    for (const email of emails) deleteUser(email)
  }
})

it('015 AC-20 grants the export only to signed-in accounts', () => {
  expect(query(`select has_function_privilege('anon', p.oid, 'execute') as anon,
      has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
      has_function_privilege('service_role', p.oid, 'execute') as service,
      p.proconfig::text as config
    from pg_proc p where p.oid = 'public.export_certificate(uuid)'::regprocedure`))
    .toEqual([{ anon: 'f', authenticated: 't', service: 'f', config: '{"search_path=\\"\\""}' }])
})
