import { randomUUID } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test } from 'vitest'
import { deleteUser, localSettings, query, signIn } from './local'

test('019 AC-1 concurrent replay, changed content, quota and independent authors', async () => {
  if (process.env.NO_SIGNAL_LOCAL_DIR) process.chdir(process.env.NO_SIGNAL_LOCAL_DIR)
  const { endpoint, mail } = localSettings()
  const accounts = [0, 1].map(() => ({
    client: createClient(endpoint, 'hpk_v1.local'),
    email: randomUUID() + '@example.test',
  }))
  const ids: string[] = []
  const request_id = randomUUID()
  const notice_version = '2026-12-07'
  try {
    for (const { client, email } of accounts) {
      ids.push(await signIn(client, email, mail))
      expect(
        (await client.rpc('create_profile', { name: 'Worker', data_consent: true, is_adult: true, notice_version }))
          .error,
      ).toBeNull()
    }
    const results = new Set()
    for (const [i, { client }] of accounts.entries()) {
      const { data: token } = await client.rpc('invite_witness', { display_name: 'Client' })
      const { data: link_id } = await accounts[1 - i].client.rpc('accept_invitation', { token, notice_version })
      const args = { request_id, link_id, amount_minor: 90000, currency: 'COP', paid_on: '2026-01-01', method: 'cash' }
      const write = () => client.rpc('record_payment', args)
      const [first, second] = await Promise.all([write(), write()])
      expect(first.error).toBeNull()
      expect(second.data).toBe(first.data)
      expect((await write()).data).toBe(first.data)
      results.add(first.data)
      expect((await client.rpc('record_payment', { ...args, amount_minor: 90001 })).error?.message).toBe(
        'request_mismatch',
      )
      expect(
        query(`select used_count from private.quota_usage where user_id='${ids[i]}' and action='payment_version'`),
      ).toEqual([{ used_count: '1' }])
      expect(query(`select count(*) from public.payment_version where link_id='${link_id}'`)).toEqual([{ count: '1' }])
    }
    expect(results.size).toBe(2)
  } finally {
    try {
      if (ids.length) {
        // Admin-only cleanup targets just the generated fixture accounts.
        const actors = ids.map((id) => `'${id}'`).join(',')
        const fixtures = `select id from public.link where worker_id in (${actors})`
        query(`begin;
          alter table public.confirmation disable trigger prevent_changes;
          alter table public.payment_version disable trigger prevent_changes;
          alter table public.payment disable trigger prevent_changes;
          alter table private.consent disable trigger prevent_changes;
          delete from public.confirmation where version_id in
            (select id from public.payment_version where link_id in (${fixtures}));
          delete from public.payment_version where link_id in (${fixtures});
          delete from public.payment where link_id in (${fixtures});
          delete from private.consent where user_id in (${actors});
          delete from private.quota_usage where user_id in (${actors});
          delete from public.link where id in (${fixtures});
          delete from public.profile where user_id in (${actors});
          alter table public.confirmation enable trigger prevent_changes;
          alter table public.payment_version enable trigger prevent_changes;
          alter table public.payment enable trigger prevent_changes;
          alter table private.consent enable trigger prevent_changes;
          commit;`)
      }
    } finally {
      for (const { email } of accounts) deleteUser(email)
    }
  }
}, 60_000)
