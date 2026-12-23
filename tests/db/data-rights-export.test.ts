import { randomUUID } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test } from 'vitest'
import { deleteUser, localSettings, query, signIn } from './local'

test('013 AC-27: AC-19/20 exports own consent and complete related history without unrelated identities', async () => {
  const { endpoint, mail } = localSettings()
  const accounts = ['worker', 'witness', 'outsider'].map(role => ({
    client: createClient(endpoint, 'hpk_v1.local'),
    email: `${role}-${randomUUID()}@example.test`,
  }))
  const [worker, witness, outsider] = accounts
  const ids: string[] = []
  try {
    for (const { client, email } of accounts) ids.push(await signIn(client, email, mail))
    query(`insert into public.profile(user_id, name) values
      ('${ids[0]}', 'Export Worker'), ('${ids[1]}', 'Export Witness'), ('${ids[2]}', 'Unrelated Worker');
      insert into private.consent(user_id, consent_type, notice_version)
        values ('${ids[0]}', 'signup', '2026-12-07');
      insert into public.link(worker_id, witness_id, display_name, status, accepted_at) values
        ('${ids[0]}', '${ids[1]}', 'My Witness', 'active', now()),
        ('${ids[2]}', '${ids[1]}', 'Unrelated Witness Label', 'active', now());`)
    const links = await worker.client.from('link').select('id')
    expect(links.error).toBeNull()
    const { data: payment, error } = await worker.client.rpc('record_payment', {
      link_id: links.data![0].id, amount_minor: 4000, currency: 'COP', paid_on: '2026-01-01', method: 'cash',
    })
    expect(error).toBeNull()
    const version = await worker.client.from('payment_version').select('id,hash').eq('payment_id', payment).single()
    expect((await witness.client.rpc('respond_to_version', {
      version_id: version.data!.id, seen_hash: version.data!.hash, decision: 'confirm',
    })).error).toBeNull()

    expect((await witness.client.rpc('correct_payment', {
      payment_id: payment, current_hash: version.data!.hash, amount_minor: 4500,
      currency: 'COP', paid_on: '2026-01-02', method: 'transfer', reference: 'A1B2',
    })).error).toBeNull()

    expect((await witness.client.rpc('export_my_data')).data).toMatchObject({
      links: expect.arrayContaining([expect.objectContaining({
        payments: [expect.objectContaining({
          versions: [expect.objectContaining({ reference: null }), expect.objectContaining({ reference: 'A1B2' })],
        })],
      })]),
    })
    const exported = await worker.client.rpc('export_my_data')
    expect(exported.error).toBeNull()
    expect(exported.data).toMatchObject({
      profile: { email: worker.email, name: 'Export Worker', language: 'en' },
      consents: [{ notice_version: '2026-12-07' }],
      links: [{ display_name: 'My Witness', role: 'worker', payments: [{
        status: 'declared', versions: [{
          author: 'you', amount_minor: '4000', version_number: 1, reference: null, status: 'superseded',
          confirmations: expect.arrayContaining([{ author: 'My Witness', role: 'witness',
            decision: 'confirm', created_at: expect.any(String) }]),
        }, {
          author: 'My Witness', amount_minor: '4500', version_number: 2, reference: 'A1B2', status: 'declared',
        }],
      }] }],
    })
    const serialized = JSON.stringify(exported.data)
    for (const forbidden of [...ids, witness.email, outsider.email, 'Unrelated Witness Label']) {
      expect(serialized).not.toContain(forbidden)
    }
    expect((await createClient(endpoint, 'hpk_v1.local').rpc('export_my_data')).error).toBeTruthy()
  } finally {
    if (ids.length) {
      const actors = ids.map(id => `'${id}'`).join(',')
      const links = `select id from public.link where worker_id in (${actors})`
      query(`begin;
        alter table public.confirmation disable trigger prevent_changes;
        alter table public.payment_version disable trigger prevent_changes;
        alter table public.payment disable trigger prevent_changes;
        alter table private.consent disable trigger prevent_changes;
        delete from public.confirmation where version_id in
          (select id from public.payment_version where link_id in (${links}));
        delete from public.payment_version where link_id in (${links});
        delete from public.payment where link_id in (${links});
        delete from private.consent where user_id in (${actors});
        delete from private.quota_usage where user_id in (${actors});
        delete from public.link where id in (${links});
        delete from public.profile where user_id in (${actors});
        alter table public.confirmation enable trigger prevent_changes;
        alter table public.payment_version enable trigger prevent_changes;
        alter table public.payment enable trigger prevent_changes;
        alter table private.consent enable trigger prevent_changes;
        commit;`)
    }
    for (const { email } of accounts) deleteUser(email)
  }
})
