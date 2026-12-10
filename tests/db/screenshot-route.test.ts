import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, it, vi } from 'vitest'
import { GET, POST } from '../../src/app/api/screenshot/route'
import { invokeConverse } from '../../src/lib/letter/bedrock'
import { createApi } from '../../src/lib/api'
import { deleteUser, localSettings, query, signIn } from './local'

vi.mock('../../src/lib/letter/bedrock', () => ({ invokeConverse: vi.fn() }))

it('AC-1/2/3/4/5/6/8/10/12 authenticates the worker, debits quotas, and keeps inference read-only', async () => {
  const logger = vi.spyOn(console, 'info').mockImplementation(() => {})
  const mock = vi.mocked(invokeConverse)
  const { endpoint, mail } = localSettings()
  vi.stubEnv('NEXT_PUBLIC_AMPLIFY_BACKEND_URL', endpoint)
  vi.stubEnv('NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY', 'hpk_v1.local')
  vi.stubEnv('AI_ENABLED', undefined)
  const clients = Array.from({ length: 2 }, () => createClient(endpoint, 'hpk_v1.local', {
    auth: { authMode: 'token', sessionStore: 'memory', crossTabSync: false },
  }))
  const emails = clients.map(() => `screenshot-${randomUUID()}@example.test`)
  const link = randomUUID()
  const bytes = new Uint8Array(readFileSync('tests/evals/screenshots/nequi-01.png'))
  let worker: string | undefined
  let witness: string | undefined
  try {
    worker = await signIn(clients[0], emails[0], mail)
    witness = await signIn(clients[1], emails[1], mail)
    const sessions = await Promise.all(clients.map(async client => (await client.auth.getSession()).data?.session))
    query(`insert into public.profile (user_id, name, time_zone) values
      ('${worker}', 'Test Worker', 'Pacific/Auckland'), ('${witness}', 'Test Witness', 'America/Bogota');
      insert into public.link (id, worker_id, witness_id, display_name, status, accepted_at)
      values ('${link}', '${worker}', '${witness}', 'Test Witness', 'active', now());`)
    const upload = (token = sessions[0]?.access_token, body = bytes) => new Request('http://localhost/api/screenshot', {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'image/png',
        'content-length': String(body.length), 'x-payment-link': link }, body,
    })

    expect(await GET().json()).toEqual({ enabled: false })
    const disabled = upload()
    expect((await POST(disabled)).status).toBe(503)
    expect(disabled.bodyUsed).toBe(false)
    vi.stubEnv('AI_ENABLED', 'true')
    expect(await GET().json()).toEqual({ enabled: true })
    expect((await POST(upload('invalid'))).status).toBe(401)
    expect((await POST(upload(sessions[1]?.access_token))).status).toBe(403)
    expect((await POST(upload(undefined, new Uint8Array(10)))).status).toBe(415)
    expect(mock).not.toHaveBeenCalled()
    const direct = await clients[0].rpc('consume_screenshot_quota', { link_id: link, worker })
    expect(direct.error).not.toBeNull()
    const proposal = { amount_minor: 11000000, currency: 'COP', date: '2025-12-05', method: 'wallet' }
    const modelText = { amount: '110000', currency: 'COP', date: '2025-12-05', method: 'wallet' }
    mock.mockResolvedValueOnce({ text: JSON.stringify({ ...modelText,
      name: 'Synthetic Payer', phone: '000-000-0101', account: 'fake-account-123' }), inputTokens: 100, outputTokens: 30 })
    const response = await POST(upload())
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual(proposal)
    expect(mock).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      inferenceConfig: { maxTokens: 128, temperature: 0 },
      messages: [{ role: 'user', content: [{ image: { format: 'jpeg', source: { bytes: expect.any(String) } } }] }],
    }), expect.any(AbortSignal), 'us-east-1')
    expect(query(`select count(*) as count from public.payment where link_id = '${link}'`)).toEqual([{ count: '0' }])
    expect(query(`select count(*) as count from public.payment_version v
      join public.payment p on p.id = v.payment_id where p.link_id = '${link}'`)).toEqual([{ count: '0' }])
    expect(query(`select action, quota_date::text as day, used_count from private.quota_usage
      where user_id = '${worker}'`)).toEqual([{
      action: 'screenshot', day: expect.any(String), used_count: '1',
    }])
    expect(query(`select used_count from private.quota_usage where user_id = '${worker}'
      and action = 'screenshot' and quota_date = (now() at time zone 'America/Bogota')::date`)).toEqual([{ used_count: '1' }])

    mock.mockResolvedValueOnce({ text: '{"name":"Synthetic Payer"}', inputTokens: 100, outputTokens: 5 })
    expect((await POST(upload())).status).toBe(502)
    mock.mockRejectedValueOnce(new Error('fake-account-123'))
    expect((await POST(upload())).status).toBe(503)
    for (const [event] of logger.mock.calls) {
      expect(Object.keys(event).sort()).toEqual(['input_tokens', 'latency_ms', 'output_tokens', 'schema_failure', 'status'])
    }
    const logs = JSON.stringify(logger.mock.calls)
    expect(logs).not.toMatch(/Synthetic Payer|000-000-0101|fake-account-123|11000000|2025-12-05|image/)
    expect(logger).toHaveBeenCalledWith(expect.objectContaining({ status: 502, schema_failure: 'schema' }))

    query(`update private.quota_usage set used_count = 9 where user_id = '${worker}' and action = 'screenshot'`)
    mock.mockResolvedValue({ text: JSON.stringify(modelText), inputTokens: 100, outputTokens: 30 })
    const parallel = await Promise.all([POST(upload()), POST(upload())])
    expect(parallel.map(result => result.status).sort()).toEqual([200, 429])
    expect((await POST(upload())).status).toBe(429)
    expect(mock).toHaveBeenCalledTimes(4)

    // Exercise both RPCs against the same last global slot, then roll back the probe.
    query(`do $test$
      declare
        cert uuid;
        today_utc date := (now() at time zone 'UTC')::date;
      begin
        update private.quota_usage set used_count = 9 where user_id = '${worker}' and action = 'screenshot';
        insert into public.certificate (worker_id, token_hash, content, digest, expires_at)
          values ('${worker}', gen_random_uuid()::text, '{}', repeat('a',64), now() + interval '1 day')
          returning id into cert;
        insert into private.quota_usage (user_id, action, quota_date, used_count)
          values ('*', 'letter', today_utc, 99)
          on conflict (user_id, action, quota_date) do update set used_count = 99;
        if not public.consume_letter_quota(cert, '${worker}') then
          raise exception 'The letter should receive the last shared slot';
        end if;
        if public.consume_screenshot_quota('${link}', '${worker}') then
          raise exception 'The screenshot exceeded the shared quota';
        end if;
        if (select used_count from private.quota_usage where user_id = '${worker}'
          and action = 'screenshot' and quota_date = (now() at time zone 'America/Bogota')::date) <> 9 then
          raise exception 'The denied screenshot consumed worker quota';
        end if;
        raise sqlstate 'PT999';
      exception when sqlstate 'PT999' then
        null;
      end
      $test$;`)

    const api = createApi(clients[0])
    const { amount_minor, date } = proposal
    const assisted = await api.record(link, { amount_minor, date, currency: 'COP', method: 'wallet', origin: 'ai_suggested' })
    const manual = await api.record(link, { amount_minor, date, currency: 'COP', method: 'wallet' })
    expect(query(`select payment_id, origin from public.payment_version
      where payment_id in ('${assisted}', '${manual}') order by origin`)).toEqual([
      { payment_id: assisted, origin: 'ai_suggested' }, { payment_id: manual, origin: 'manual' },
    ])
    const [recorded] = (await api.payment(assisted))!.payment_version
    await createApi(clients[1]).respond(recorded.id, recorded.hash, 'confirm')
    const snapshot = await api.prepareCertificate({ from: date, to: date, links: [link], validity: 7 })
    expect(JSON.stringify(snapshot)).not.toMatch(/origin|ai_suggested/)
  } finally {
    logger.mockRestore()
    vi.unstubAllEnvs()
    try {
      if (worker && witness) query(`begin;
        set local constancia.erasing_account = 'on';
        delete from public.confirmation where version_id in
          (select id from public.payment_version where link_id = '${link}');
        delete from public.payment_version where link_id = '${link}';
        delete from public.payment where link_id = '${link}';
        delete from public.link where id = '${link}';
        delete from private.quota_usage where user_id = '${worker}';
        delete from public.profile where user_id in ('${worker}', '${witness}');
        commit;`)
    } finally {
      for (const email of emails) deleteUser(email)
    }
  }
})
