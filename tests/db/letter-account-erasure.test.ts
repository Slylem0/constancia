import { createHash, randomUUID } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, it } from 'vitest'
import { deleteUser, localSettings, query, signIn } from './local'

const [{ available }] = query(`select to_regprocedure('public.delete_my_account()') is not null as available`)

it.skipIf(available !== 't')('009 AC-24 removes letter text, reviews, and reservations through the account deletion RPC', async () => {
  const { endpoint, mail } = localSettings()
  const client = createClient(endpoint, 'hpk_v1.local', {
    auth: { authMode: 'token', sessionStore: 'memory', crossTabSync: false },
  })
  const email = `letter-erasure-${randomUUID()}@example.test`
  const name = `Distinct Letter Name ${randomUUID()}`
  const certificate = randomUUID()
  const worker = await signIn(client, email, mail)
  try {
    query(`insert into public.profile (user_id, name) values ('${worker}', '${name}');
      insert into public.certificate (id, worker_id, token_hash, content, digest, expires_at)
        values ('${certificate}', '${worker}', '${certificate}', '{}', repeat('a',64), now() + interval '1 day');
      select public.store_letter('${worker}', false, jsonb_build_object('constancia_id','${certificate}',
        'constancia_digest',repeat('a',64),'language','en','purpose','rent','origin','template',
        'input_tokens',0,'output_tokens',0,'final_text','${name}','notice','disabled'));`)
    expect(query(`select public.reserve_letter_open('${certificate}', '${worker}', 'en', 'school') as reservation`))
      .toEqual([{ reservation: 'allowed' }])
    const letter = await client.rpc('find_letter', { certificate_id: certificate, letter_language: 'en', letter_purpose: 'rent' })
    expect(letter.error).toBeNull()
    const { id } = letter.data as { id: string }
    expect((await client.rpc('review_letter', { id })).error).toBeNull()
    const proof = randomUUID()
    const digest = createHash('sha256').update(proof).digest('hex')
    query(`select public.authorize_account_deletion('${worker}', '${digest}');`)
    const session = (await client.auth.getSession()).data?.session
    const authorized = createClient(endpoint, 'hpk_v1.local', {
      webTokenProvider: () => session!.access_token,
      global: { headers: { 'x-constancia-deletion-proof': proof } },
    })
    expect((await authorized.rpc('delete_my_account')).error).toBeNull()
    expect(query(`select
      (select count(*) from public.letter where constancia_id = '${certificate}') as letters,
      (select count(*) from private.letter_review where letter_id = '${id}') as reviews,
      (select count(*) from private.letter_open_reservation where certificate_id = '${certificate}') as reservations,
      (select count(*) from private.quota_usage where user_id = '${worker}') as quotas`))
      .toEqual([{ letters: '0', reviews: '0', reservations: '0', quotas: '0' }])
  } finally {
    deleteUser(email)
  }
}, 45_000)
