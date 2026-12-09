import { randomUUID } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test } from 'vitest'
import { deleteUser, localSettings, query, signIn } from './local'

test('AC-001-3/6/8/9/12/15/17/20 and AC-004-1/8 real accounts, RLS and concurrent writes', async () => {
  const { endpoint, mail } = localSettings()
  const accounts = ['worker', 'witness', 'outsider'].map(role => ({
    client: createClient(endpoint, 'hpk_v1.local'),
    email: `${role}-${randomUUID()}@example.test`,
  }))
  const [, witnessAccount, outsiderAccount] = accounts
  const [{ client: worker }, { client: witness }, { client: outsider }] = accounts
  const anon = createClient(endpoint, 'hpk_v1.local')
  const ids: string[] = []
  const profile = {
    name: 'Demo', data_consent: true, is_adult: true, notice_version: '2026-12-07',
  }

  try {
    for (const { client, email } of accounts) ids.push(await signIn(client, email, mail))
    expect((await worker.rpc('create_profile', { ...profile, data_consent: false })).error?.message)
      .toBe('consent_required')
    expect((await worker.rpc('create_profile', { ...profile, is_adult: false })).error?.message)
      .toBe('adult_required')
    expect((await worker.rpc('create_profile', { ...profile, time_zone: 'Invalid/Zone' })).error?.message)
      .toBe('invalid_timezone')
    for (const [index, { client }] of accounts.entries()) {
      const created = await client.rpc('create_profile', profile)
      expect(created.error).toBeNull()
      expect(created.data).toMatchObject({
        user_id: ids[index], locale: 'en', time_zone: 'America/Bogota',
      })
    }
    expect((await worker.rpc('update_profile', {
      name: 'Demo', locale: 'es-CO', time_zone: 'America/Bogota',
    })).error).toBeNull()
    expect((await worker.rpc('my_profile')).data).toMatchObject([{ locale: 'es-CO' }])
    expect((await anon.rpc('invite_witness', { display_name: 'Witness' })).error?.code).toBe('42501')

    const links: string[] = []
    for (const { client } of [witnessAccount, outsiderAccount, witnessAccount]) {
      const invitation = await worker.rpc('invite_witness', { display_name: 'Doña Patricia' })
      expect(invitation.error).toBeNull()
      const token = invitation.data as string
      expect((await worker.rpc('accept_invitation', { token, notice_version: '2026-12-07' })).error?.message)
        .toBe('self_witness')
      const preview = await client.rpc('preview_invitation', { token })
      expect(preview.error).toBeNull()
      expect(preview.data).toMatchObject([{ display_name: 'Doña Patricia' }])
      const accepted = await client.rpc('accept_invitation', { token, notice_version: '2026-12-07' })
      expect(accepted.error).toBeNull()
      links.push(accepted.data as string)
    }
    expect(new Set(links).size).toBe(3)

    const payment = {
      link_id: links[0], amount_minor: 11_000_000,
      currency: 'COP', paid_on: '2026-01-01', method: 'cash',
    }
    const responses = await Promise.all([
      worker.rpc('record_payment', payment),
      worker.rpc('record_payment', payment),
    ])
    expect(responses.map(response => response.error)).toEqual([null, null])
    const { data: versions, error } = await witness.from('payment_version')
      .select('id,seq,hash,prev_hash,amount_minor,currency,paid_on,method,author_id,number')
      .eq('link_id', links[0]).order('seq')
    expect(error).toBeNull()
    expect(versions).toMatchObject([
      { seq: 1, prev_hash: 'GENESIS', amount_minor: 11_000_000, currency: 'COP', method: 'cash',
        author_id: 'worker', paid_on: '2026-01-01', number: 1 },
      { seq: 2, prev_hash: versions?.[0].hash },
    ])
    expect((await outsider.from('payment').select('id').eq('link_id', links[0])).data).toEqual([])
    expect((await outsider.from('payment_status').select('version_id').eq('link_id', links[0])).data).toEqual([])
    expect((await outsider.from('link').select('id').eq('id', links[0])).data).toEqual([])
    expect((await witness.from('profile').select('name,created_at').eq('user_id', ids[0])).data)
      .toMatchObject([{ name: 'Demo' }])
    expect((await witness.from('profile').select('locale').eq('user_id', ids[0])).error?.code).toBe('42501')
    expect((await anon.from('payment').select('id')).error?.code).toBe('42501')
    expect((await worker.from('payment_version').update({ amount_minor: 100 }).eq('id', versions![0].id)).error?.code)
      .toBe('42501')
    expect((await witness.from('payment').delete().eq('id', responses[0].data)).error?.code).toBe('42501')
    expect((await outsider.rpc('respond_to_version', {
      version_id: versions![0].id, seen_hash: versions![0].hash, decision: 'confirm',
    })).error?.message).toBe('active_party_link_required')
    expect((await worker.rpc('record_payment', { ...payment, note: 'outside signature' })).error)
      .not.toBeNull()
    expect((await witness.rpc('respond_to_version', {
      version_id: versions![0].id, seen_hash: versions![0].hash, decision: 'confirm', reason: 'outside signature',
    })).error).not.toBeNull()
  } finally {
    try {
      if (ids.length) {
        // Admin-only cleanup targets just the generated fixture accounts.
        const actors = ids.map(id => `'${id}'`).join(',')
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
