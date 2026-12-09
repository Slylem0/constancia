import { createHash, randomUUID } from 'node:crypto'
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test, vi } from 'vitest'
import { POST as deleteAccount } from '../../src/app/api/account/delete/route'
import { POST as finishDeletions } from '../../src/app/api/account/finish-deletions/route'
import { localSettings, query, signIn } from './local'

test('AC-3/4/5/7/24: atomic erasure, invisible audit, retry lock, and new sign-in identity', async () => {
  const { endpoint, mail } = localSettings()
  const client = createClient(endpoint, 'hpk_v1.local')
  const email = `deletion-${randomUUID()}@example.test`
  const actor = await signIn(client, email, mail)
  const name = 'Distinct Erasure Test Name'
  query(`insert into public.profile(user_id,name,demo) values ('${actor}','${name}',true);
    insert into private.consent (user_id,consent_type,notice_version) values ('${actor}','signup','2026-12-07');
    insert into private.quota_usage (user_id,action,quota_date) values ('${actor}','letter',current_date);`)
  query(`begin;
    create function private.test_erasure_abort() returns trigger language plpgsql as
      'begin raise exception ''injected erasure failure''; end;';
    create trigger test_erasure_abort before insert on private.erased_account
      for each row execute function private.test_erasure_abort();
    do $$
    begin
      begin
        perform private.erase_account('${actor}');
        raise exception 'erasure unexpectedly succeeded';
      exception when raise_exception then
        assert sqlerrm = 'injected erasure failure';
      end;
      assert exists (select from public.profile where user_id = '${actor}');
      assert exists (select from private.consent where user_id = '${actor}');
      assert exists (select from private.quota_usage where user_id = '${actor}');
    end;
    $$;
    rollback;`)
  expect((await client.rpc('delete_my_account')).error?.message).toBe('deletion_code_required')
  const session = (await client.auth.getSession()).data?.session
  const authorization = randomUUID()
  const service = createClient(endpoint, { awsCredentialsProvider: async () => {
    throw new Error('Local service client should use placeholder credentials')
  } })
  const permit = await service.rpc('authorize_account_deletion', {
    user_id: actor, code_digest: createHash('sha256').update(authorization).digest('hex'),
  })
  expect(permit.error).toBeNull()
  const authorized = createClient(endpoint, 'hpk_v1.local', {
    webTokenProvider: () => session!.access_token,
    global: { headers: { 'x-constancia-deletion-proof': authorization } },
  })
  const { data, error } = await authorized.rpc('delete_my_account')
  expect(error).toBeNull()
  expect(data).toMatchObject({ deletion_id: expect.any(String), deleted_at: expect.any(String) })
  expect((await client.rpc('my_profile')).error?.message).toBe('account_deleted')
  expect((await client.rpc('create_profile', {
    name: 'New', data_consent: true, is_adult: true, notice_version: '2026-12-07',
  })).error?.message).toBe('account_deleted')
  const { deletion_id } = data as { deletion_id: string }
  expect(query(`select consents, counts from private.deletion_record
    where deletion_id = '${deletion_id}'`)).toMatchObject([{
    consents: expect.stringContaining('2026-12-07'), counts: expect.stringContaining('"profiles": 1'),
  }])
  expect(query(`select user_id from private.erased_account where user_id = '${actor}'`)).toHaveLength(1)
  scanIdentityResidue(actor, email, name, true)

  const admin = createServerAdmin({ baseUrl: `${endpoint}/auth` })
  expect((await admin.deleteUser({ userId: actor })).error).toBeNull()
  expect(query(`select user_id from private.erased_account where user_id = '${actor}'`)).toEqual([])
  scanIdentityResidue(actor, email, name, false)
  const fresh = createClient(endpoint, 'hpk_v1.local')
  const code = await sendFreshCode(fresh, email, mail)
  const signedIn = await fresh.auth.signIn.emailOtp({ email, otp: code })
  expect(signedIn.error).toBeNull()
  const newActor = signedIn.data!.session!.user.id
  try {
    expect(newActor).not.toBe(actor)
    expect((await fresh.rpc('my_profile')).data).toEqual([])
    expect((await fresh.from('link').select('id')).data).toEqual([])
  } finally {
    await admin.deleteUser({ userId: newActor })
  }
})

test('AC-6/8/9/11/13–18/24–26: mixed-role erasure preserves the survivor chain and purges pilot events', () => {
  query(`begin;
    do $$
    declare
      owned uuid;
      owned_payment uuid;
      surviving uuid;
      other uuid;
      pay uuid;
      version public.payment_version;
      ignored jsonb;
      independent uuid;
      independent_payment uuid;
      certificate jsonb;
      unaffected jsonb;
      snapshot text;
      original_hash text;
      deleted_fixture text;
      has_residue boolean;
      relation record;
    begin
      insert into public.profile(user_id,name) values
        ('erasure-mixed', 'Name Erasure Mixed'), ('erasure-worker', 'Name Erasure Worker'),
        ('erasure-other', 'Name Erasure Other'), ('erasure-independent', 'Independent witness');
      insert into public.link(worker_id,witness_id,display_name,status,accepted_at)
        values ('erasure-mixed','erasure-other','Own witness','active',now()) returning id into owned;
      insert into public.link(worker_id,witness_id,display_name,status,accepted_at)
        values ('erasure-worker','erasure-mixed','Identity Mixed Witness','active',now()) returning id into surviving;
      insert into public.link(worker_id,witness_id,display_name,status,accepted_at)
        values ('erasure-other','erasure-mixed','Another Identity Mixed','active',now()) returning id into other;
      insert into public.link(worker_id,witness_id,display_name,status,accepted_at)
        values ('erasure-worker','erasure-independent','Independent witness','active',now()) returning id into independent;
      perform set_config('request.jwt.claims','{"sub":"erasure-worker"}',true);
      pay := public.record_payment(surviving, 1200,'COP',current_date,'cash');
      version := private.current_version_for_payment(pay);
      insert into private.pilot_event values ('confirmacion_abierta',version.id,now());
      perform set_config('request.jwt.claims','{"sub":"erasure-mixed"}',true);
      perform public.respond_to_version(version.id,version.hash,'confirm');
      owned_payment := public.record_payment(owned, 2400,'COP',current_date,'cash');
      perform public.invite_witness('Erased Pending Invitation');
      perform set_config('request.jwt.claims','{"sub":"erasure-worker"}',true);
      snapshot := private.certificate_jcs(public.prepare_certificate(current_date,current_date,array[surviving],7));
      certificate := public.issue_certificate(current_date,current_date,array[surviving],7,snapshot,
        encode(sha256(convert_to(snapshot,'UTF8')),'hex'));
      independent_payment := public.record_payment(independent, 3200,'COP',current_date,'cash');
      version := private.current_version_for_payment(independent_payment);
      perform set_config('request.jwt.claims','{"sub":"erasure-independent"}',true);
      perform public.respond_to_version(version.id,version.hash,'confirm');
      perform set_config('request.jwt.claims','{"sub":"erasure-worker"}',true);
      snapshot := private.certificate_jcs(public.prepare_certificate(current_date,current_date,array[independent],7));
      unaffected := public.issue_certificate(current_date,current_date,array[independent],7,snapshot,
        encode(sha256(convert_to(snapshot,'UTF8')),'hex'));
      version := private.current_version_for_payment(pay);
      original_hash := version.hash;

      perform private.erase_account_data('erasure-mixed');
      assert not exists (select from public.link where id = owned);
      perform set_config('request.jwt.claims','{"sub":"erasure-other"}',true);
      begin
        perform public.leave_link(owned);
        raise exception 'former link remained addressable';
      exception when sqlstate 'PT404' then
        assert sqlerrm = 'link_not_found';
      end;
      begin
        perform public.correct_payment(owned_payment,'old',2400,'COP',current_date,'cash');
        raise exception 'former payment remained addressable';
      exception when sqlstate 'PT404' then
        assert sqlerrm = 'payment_not_found';
      end;
      assert (select l.witness_id is null and l.status = 'closed' from public.link l where id = surviving);
      assert (select l.witness_id is null and l.status = 'closed' from public.link l where id = other);
      assert (select s.status = 'confirmed' and s.hash = version.hash from public.payment_status s where s.payment_id = pay);
      assert (select c.status = 'intact' and c.invalid_confirmations = '{}' from private.verify_chain(surviving) c);
      assert not exists (select from private.pilot_event where version_id = version.id);
      assert not exists (select from public.link where display_name = 'Erased Pending Invitation');
      assert public.verify_certificate(certificate->>'token')->>'status' = 'withdrawn';
      assert public.verify_certificate(certificate->>'token')->'content' is null;
      assert public.verify_certificate(unaffected->>'token')->>'status' = 'active';
      perform set_config('request.jwt.claims','{"sub":"erasure-worker"}',true);
      assert public.prepare_certificate(current_date,current_date,array[surviving],7)
        ->'witnesses'->0 = '{"former_witness":"true"}';
      assert (select hash from public.payment_version where id = version.id) = original_hash;
      for relation in select schemaname, tablename from pg_tables where schemaname in ('public','private') loop
        foreach deleted_fixture in array array['erasure-mixed','Name Erasure Mixed','Identity Mixed Witness',
          'Another Identity Mixed','Erased Pending Invitation'] loop
          execute format('select exists (select from %I.%I s where position($1 in to_jsonb(s)::text) > 0)',
            relation.schemaname,relation.tablename) into has_residue using deleted_fixture;
          assert not has_residue, relation.schemaname || '.' || relation.tablename || ' contains deleted identity';
        end loop;
      end loop;
      perform set_config('request.jwt.claims','{"sub":"erasure-worker"}',true);
      ignored := public.consume_account_notices();
      assert ignored = '{"witness_deleted":true,"worker_deleted":false}';
      assert public.consume_account_notices() = '{"witness_deleted":false,"worker_deleted":false}';
      perform private.erase_account_data('erasure-worker');
      assert not exists (select from public.payment_version v where v.link_id = surviving);
      assert (select worker_id is null and content is null from public.certificate
        where id = (unaffected->>'id')::uuid);
    end;
    $$;
    rollback;`)
})

async function sendFreshCode(client: ReturnType<typeof createClient>, email: string, mail: string) {
  const search = new URL('/api/v1/search', mail)
  search.searchParams.set('query', `to:${email}`)
  async function messages(): Promise<{ ID: string }[]> {
    const response = await fetch(search)
    expect(response.ok).toBe(true)
    return (await response.json()).messages ?? []
  }
  const priorIds = new Set((await messages()).map(message => message.ID))
  expect((await client.auth.emailOtp.sendVerificationOtp({ email })).error).toBeNull()
  let otp: string | undefined
  await expect.poll(async () => {
    const message = (await messages()).find(item => !priorIds.has(item.ID))
    if (!message) return undefined
    const response = await fetch(new URL(`/api/v1/message/${message.ID}`, mail))
    expect(response.ok).toBe(true)
    const detail = await response.json()
    otp = `${detail.Text} ${detail.Subject}`.match(/\b\d{6}\b/)?.[0]
    return otp
  }, { timeout: 8_000 }).toMatch(/^\d{6}$/)
  return otp!
}

test('AC-2/4/24: the server consumes a real OTP and the sweep finishes a deferred auth delete', async () => {
  const { endpoint, mail } = localSettings()
  const client = createClient(endpoint, 'hpk_v1.local')
  const email = `deferred-${randomUUID()}@example.test`
  const userId = await signIn(client, email, mail)
  const token = (await client.auth.getSession()).data!.session!.access_token
  const admin = createServerAdmin({ baseUrl: `${endpoint}/auth` })
  const request = (code: string) => new Request('https://constancia.example/api/account/delete', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ code }),
  })
  vi.stubEnv('AMPLIFY_BACKEND_URL', endpoint)
  vi.stubEnv('AMPLIFY_BACKEND_PUBLISHABLE_KEY', 'hpk_v1.local')
  try {
    query(`insert into public.profile(user_id,name) values ('${userId}','Deferred Erasure');
      delete from private.auth_deletion_sweep;`)
    const code = await sendFreshCode(client, email, mail)
    const wrong = await deleteAccount(request(code === '000000' ? '000001' : '000000'))
    expect(wrong.status).toBe(400)
    expect(query(`select name from public.profile where user_id = '${userId}'`))
      .toEqual([{ name: 'Deferred Erasure' }])
    const transport = globalThis.fetch
    const deferred = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input)
      return url.endsWith('/auth/admin/remove-user')
        ? Response.json({ code: 'TEST_DEFERRED', message: 'Temporarily unavailable' }, { status: 503 })
        : transport(input, init)
    })
    const result = await deleteAccount(request(code))
    deferred.mockRestore()
    expect(result.status).toBe(200)
    expect(await result.json()).toHaveProperty('deletion_id')
    expect(query(`select user_id from public.profile where user_id = '${userId}'`)).toEqual([])
    expect(query(`select user_id from private.erased_account where user_id = '${userId}'`)).toHaveLength(1)
    expect(await (await finishDeletions()).json()).toEqual({ count: 0 })
    query(`update private.auth_deletion_sweep set started_at = now() - interval '11 minutes';`)
    expect(await (await finishDeletions()).json()).toEqual({ count: 1 })
    expect(query(`select user_id from private.erased_account where user_id = '${userId}'`)).toEqual([])
    expect(query(`select id from auth."user" where id = '${userId}'`)).toEqual([])
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    await admin.deleteUser({ userId })
  }
})

function scanIdentityResidue(id: string, email: string, name: string, allowLock: boolean) {
  // Each argument is generated by this test and contains no SQL metacharacters.
  query(`do $$
    declare
      relation record;
      has_residue boolean;
      value text;
    begin
      for relation in select schemaname, tablename from pg_tables where schemaname in ('public','private') loop
        foreach value in array array['${id}', '${email}', '${name}'] loop
          if ${allowLock} and relation.schemaname = 'private' and relation.tablename = 'erased_account'
            and value = '${id}' then continue;
          end if;
          execute format('select exists (select from %I.%I s where position($1 in to_jsonb(s)::text) > 0)',
            relation.schemaname,relation.tablename) into has_residue using value;
          assert not has_residue, relation.schemaname || '.' || relation.tablename || ' contains deleted identity';
        end loop;
      end loop;
    end;
    $$;`)
}
