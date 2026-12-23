import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test, vi } from 'vitest'
import { POST as deleteAccount } from '../../src/app/api/account/delete/route'
import { POST as finishDeletions } from '../../src/app/api/account/finish-deletions/route'
import { localSettings, query, signIn } from './local'

vi.mock('server-only', () => ({}))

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
      declared_payment uuid;
      declared_version public.payment_version;
      surviving uuid;
      other uuid;
      pay uuid;
      version public.payment_version;
      ignored jsonb;
      independent uuid;
      independent_payment uuid;
      certificate jsonb;
      unaffected jsonb;
      replacement jsonb;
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
      declared_payment := public.record_payment(surviving, 900,'COP',(now() at time zone 'America/Bogota')::date,'cash');
      declared_version := private.current_version_for_payment(declared_payment);
      assert (select s.status = 'declared' from public.payment_status s where s.payment_id = declared_payment);
      pay := public.record_payment(surviving, 1200,'COP',(now() at time zone 'America/Bogota')::date,'transfer',reference => 'A1B2');
      version := private.current_version_for_payment(pay);
      insert into private.pilot_event values ('confirmacion_abierta',version.id,now());
      perform set_config('request.jwt.claims','{"sub":"erasure-mixed"}',true);
      perform public.respond_to_version(version.id,version.hash,'confirm');
      owned_payment := public.record_payment(owned, 2400,'COP',(now() at time zone 'America/Bogota')::date,'cash');
      perform public.invite_witness('Erased Pending Invitation');
      perform set_config('request.jwt.claims','{"sub":"erasure-worker"}',true);
      snapshot := private.certificate_jcs(public.prepare_certificate((now() at time zone 'America/Bogota')::date,(now() at time zone 'America/Bogota')::date,array[surviving],7,true));
      certificate := public.issue_certificate((now() at time zone 'America/Bogota')::date,(now() at time zone 'America/Bogota')::date,array[surviving],7,snapshot,
        encode(sha256(convert_to(snapshot,'UTF8')),'hex'),true);
      independent_payment := public.record_payment(independent, 3200,'COP',(now() at time zone 'America/Bogota')::date,'cash');
      version := private.current_version_for_payment(independent_payment);
      perform set_config('request.jwt.claims','{"sub":"erasure-independent"}',true);
      perform public.respond_to_version(version.id,version.hash,'confirm');
      perform set_config('request.jwt.claims','{"sub":"erasure-worker"}',true);
      snapshot := private.certificate_jcs(public.prepare_certificate((now() at time zone 'America/Bogota')::date,(now() at time zone 'America/Bogota')::date,array[independent],7));
      assert snapshot = private.certificate_jcs(public.prepare_certificate(
        (now() at time zone 'America/Bogota')::date,(now() at time zone 'America/Bogota')::date,array[independent],7,true));
      unaffected := public.issue_certificate((now() at time zone 'America/Bogota')::date,(now() at time zone 'America/Bogota')::date,array[independent],7,snapshot,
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
        perform public.correct_payment(owned_payment,'old',2400,'COP',(now() at time zone 'America/Bogota')::date,'cash');
        raise exception 'former payment remained addressable';
      exception when sqlstate 'PT404' then
        assert sqlerrm = 'payment_not_found';
      end;
      assert (select l.witness_id is null and l.status = 'closed' from public.link l where id = surviving);
      assert (select l.witness_id is null and l.status = 'closed' from public.link l where id = other);
      perform set_config('request.jwt.claims','{"sub":"erasure-mixed"}',true);
      begin
        perform public.respond_to_version(declared_version.id, declared_version.hash, 'confirm');
        raise exception 'former witness could confirm a declared payment';
      exception when insufficient_privilege then
        assert sqlerrm = 'active_party_link_required';
      end;
      perform set_config('request.jwt.claims','{"sub":"erasure-worker"}',true);
      begin
        perform public.correct_payment(declared_payment, declared_version.hash, 950,'COP',(now() at time zone 'America/Bogota')::date,'cash');
        raise exception 'closed link accepted a correction';
      exception when insufficient_privilege then
        assert sqlerrm = 'active_party_link_required';
      end;
      assert (select s.status = 'declared' and s.hash = declared_version.hash
        from public.payment_status s where s.payment_id = declared_payment);
      assert (select count(*) = 1 from public.confirmation where version_id = declared_version.id);
      assert (select s.status = 'confirmed' and s.hash = version.hash from public.payment_status s where s.payment_id = pay);
      assert (select c.status = 'intact' and c.invalid_confirmations = '{}' from private.verify_chain(surviving) c);
      assert not exists (select from private.pilot_event where version_id = version.id);
      assert not exists (select from public.link where display_name = 'Erased Pending Invitation');
      assert public.verify_certificate(certificate->>'token')->>'status' = 'withdrawn';
      assert public.verify_certificate(certificate->>'token')->'content' is null;
      assert public.verify_certificate(unaffected->>'token')->>'status' = 'active';
      assert public.verify_certificate(unaffected->>'token')->>'chain_intact' = 'true';
      perform set_config('request.jwt.claims','{"sub":"erasure-worker"}',true);
      snapshot := private.certificate_jcs(public.prepare_certificate((now() at time zone 'America/Bogota')::date,(now() at time zone 'America/Bogota')::date,array[surviving],7,true));
      assert snapshot::jsonb#>>'{references,0,reference}' = 'A1B2';
      -- Rev. 7: the fixture witness joined seconds before confirming, so the flag survives.
      assert snapshot::jsonb->'witnesses' = '[{"former_witness":"true","new_account":"true"}]';
      replacement := public.issue_certificate((now() at time zone 'America/Bogota')::date,(now() at time zone 'America/Bogota')::date,array[surviving],7,snapshot,
        encode(sha256(convert_to(snapshot,'UTF8')),'hex'),true);
      assert public.verify_certificate(replacement->>'token')->>'chain_intact' = 'true';
      assert (public.verify_certificate(replacement->>'token')->>'content')::jsonb->'witnesses'
        = '[{"former_witness":"true","new_account":"true"}]';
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
      assert (select content is null from public.certificate where id = (replacement->>'id')::uuid);
      assert (select worker_id is null and content is null from public.certificate
        where id = (unaffected->>'id')::uuid);
    end;
    $$;
    rollback;`)
})

test('AC-17 (rev. 7): the new-account flag survives witness deletion as one boolean on the link', () => {
  query(`begin;
    do $$
    declare
      day date := (now() at time zone 'America/Bogota')::date;
      young uuid; edge uuid; silent uuid;
      payment uuid; version public.payment_version;
      snapshot text; issued jsonb; content jsonb; link_row jsonb;
      relation record; has_residue boolean; fixture text;
    begin
      insert into public.profile(user_id, name, created_at) values
        ('flag-worker', 'Flag Worker Name', now()),
        ('flag-young', 'Flag Young Name', now() - interval '29 days'),
        ('flag-edge', 'Flag Edge Name', now() - interval '30 days'),
        ('flag-silent', 'Flag Silent Name', now() - interval '1 day');
      insert into public.link(worker_id, witness_id, display_name, status, accepted_at)
        values ('flag-worker', 'flag-young', 'Young Label', 'active', now()) returning id into young;
      insert into public.link(worker_id, witness_id, display_name, status, accepted_at)
        values ('flag-worker', 'flag-edge', 'Edge Label', 'active', now()) returning id into edge;
      insert into public.link(worker_id, witness_id, display_name, status, accepted_at)
        values ('flag-worker', 'flag-silent', 'Silent Label', 'active', now()) returning id into silent;
      assert (select bool_and(witness_was_new is null) from public.link where worker_id = 'flag-worker'),
        'live links carry no stored flag';

      perform set_config('request.jwt.claims', '{"sub":"flag-worker"}', true);
      payment := public.record_payment(young, 1000, 'COP', day, 'cash');
      version := private.current_version_for_payment(payment);
      perform set_config('request.jwt.claims', '{"sub":"flag-young"}', true);
      perform public.respond_to_version(version.id, version.hash, 'confirm');
      perform set_config('request.jwt.claims', '{"sub":"flag-worker"}', true);
      payment := public.record_payment(edge, 2000, 'COP', day, 'cash');
      version := private.current_version_for_payment(payment);
      perform set_config('request.jwt.claims', '{"sub":"flag-edge"}', true);
      perform public.respond_to_version(version.id, version.hash, 'confirm');

      perform private.erase_account_data('flag-young');
      perform private.erase_account_data('flag-edge');
      perform private.erase_account_data('flag-silent');

      assert (select witness_was_new from public.link where id = young) is true, '29 days keeps the flag';
      assert (select witness_was_new from public.link where id = edge) is false, '30 days drops the flag';
      assert (select witness_was_new from public.link where id = silent) is false, 'no confirmation, no flag';
      assert (select count(*) from public.link where worker_id = 'flag-worker' and status = 'closed') = 3;

      perform set_config('request.jwt.claims', '{"sub":"flag-worker"}', true);
      snapshot := private.certificate_jcs(public.prepare_certificate(day, day, array[young], 7));
      assert snapshot::jsonb->'witnesses' = '[{"former_witness":"true","new_account":"true"}]', snapshot;
      issued := public.issue_certificate(day, day, array[young], 7, snapshot,
        encode(sha256(convert_to(snapshot, 'UTF8')), 'hex'));
      content := (public.verify_certificate(issued->>'token')->>'content')::jsonb;
      assert content->'witnesses' = '[{"former_witness":"true","new_account":"true"}]';
      assert public.verify_certificate(issued->>'token')->>'chain_intact' = 'true';
      assert (select digest from public.certificate where id = (issued->>'id')::uuid)
        = encode(sha256(convert_to(snapshot, 'UTF8')), 'hex'), 'the flag is part of the digest';

      snapshot := private.certificate_jcs(public.prepare_certificate(day, day, array[edge], 7));
      assert snapshot::jsonb->'witnesses' = '[{"former_witness":"true"}]', snapshot;

      select to_jsonb(l) into link_row from public.link l where l.id = young;
      assert link_row->'witness_id' = 'null' and link_row->'witness_closed_at' = 'null'
        and link_row->'accepted_at' = 'null' and link_row->>'display_name' = 'Former witness';

      for relation in select schemaname, tablename from pg_tables where schemaname in ('public','private') loop
        foreach fixture in array array['flag-young','flag-edge','flag-silent','Flag Young Name',
          'Flag Edge Name','Flag Silent Name','Young Label','Edge Label','Silent Label'] loop
          execute format('select exists (select from %I.%I s where position($1 in to_jsonb(s)::text) > 0)',
            relation.schemaname, relation.tablename) into has_residue using fixture;
          assert not has_residue, relation.schemaname || '.' || relation.tablename || ' contains ' || fixture;
        end loop;
      end loop;

      -- A live link never carries the stored flag, and clients hold no write grant on the table.
      begin
        insert into public.link(worker_id, display_name, witness_was_new) values ('flag-worker', 'Pending', true);
        raise exception 'live link accepted a stored flag';
      exception when check_violation then null;
      end;
      assert not has_table_privilege('authenticated', 'public.link', 'update')
        and not has_column_privilege('authenticated', 'public.link', 'witness_was_new', 'update');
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
    scanIdentityResidue(userId, email, 'Deferred Erasure', true)
    expect((await finishDeletions()).status).toBe(204)
    query(`update private.auth_deletion_sweep set started_at = now() - interval '11 minutes';`)
    expect((await finishDeletions()).status).toBe(204)
    expect(query(`select user_id from private.erased_account where user_id = '${userId}'`)).toEqual([])
    expect(query(`select id from auth."user" where id = '${userId}'`)).toEqual([])
    scanIdentityResidue(userId, email, 'Deferred Erasure', false)
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    await admin.deleteUser({ userId })
  }
})

function scanIdentityResidue(id: string, email: string, name: string, allowLock: boolean, labels: string[] = []) {
  // Each argument is generated by this test and contains no SQL metacharacters.
  const terms = [id, email, name, ...labels].map(term => `'${term}'`).join(', ')
  query(`do $$
    declare
      relation record;
      has_residue boolean;
      value text;
    begin
      for relation in select schemaname, tablename from pg_tables where schemaname in ('public','private') loop
        foreach value in array array[${terms}] loop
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

test.each(['worker first', 'witness first'] as const)(
  '013 AC-28: AC-24/25: scan every application column after erasure with %s',
  async (order) => {
    const { endpoint } = localSettings()
    const admin = createServerAdmin({ baseUrl: `${endpoint}/auth` })
    const service = createClient(endpoint, { awsCredentialsProvider: async () => {
      throw new Error('Local service client should use placeholder credentials')
    } })
    const accounts: { id: string; email: string; name: string }[] = []
    const suffix = randomUUID()

    try {
      for (const role of ['Erased Worker', 'Erased Witness', 'Surviving Worker']) {
        const email = `${role.toLowerCase().replaceAll(' ', '-')}-${suffix}@example.test`
        const name = `${role} ${suffix}`
        const created = await admin.createUser({ email, name, data: { emailVerified: true } })
        expect(created.error).toBeNull()
        const id = created.data.user!.id
        expect(id).toMatch(/^[a-zA-Z0-9_-]+$/)
        accounts.push({ id, email, name })
      }
      const [worker, witness, survivor] = accounts
      const firstLink = randomUUID()
      const secondLink = randomUUID()
      const firstLabel = 'Household Aloe ' + suffix.replace(/[0-9-]/g, '').slice(0, 12)
      const secondLabel = 'Household Fern ' + suffix.replace(/[0-9-]/g, '').slice(0, 12)
      query(`
        insert into public.profile(user_id, name, medicion_investigacion) values
          ('${worker.id}', '${worker.name}', false),
          ('${witness.id}', '${witness.name}', true),
          ('${survivor.id}', '${survivor.name}', false);
        insert into private.consent(user_id, consent_type, notice_version) values
          ('${worker.id}', 'signup', '2026-12-07'), ('${witness.id}', 'signup', '2026-12-07');
        insert into private.quota_usage(user_id, action, quota_date) values
          ('${worker.id}', 'letter', current_date), ('${witness.id}', 'letter', current_date);
      `)
      // Separate transactions give each link its own server timestamps.
      seedConfirmedLink(worker.id, witness.id, firstLink, firstLabel, 4300, 1, true)
      seedConfirmedLink(survivor.id, witness.id, secondLink, secondLabel, 6800, 3)

      const letters: { id: string; worker_id: string }[] = query(`
        select c.worker_id, public.store_letter(c.worker_id, false, jsonb_build_object(
          'constancia_id', c.id, 'constancia_digest', c.digest, 'language', 'en', 'purpose', 'rent',
          'origin', 'template', 'input_tokens', 0, 'output_tokens', 0, 'notice', 'disabled',
          'final_text', concat(c.content::jsonb->>'worker_name', ' · ', c.content::jsonb#>>'{witnesses,0,display_name}')
        ))->>'id' as id
        from public.certificate c join private.certificate_link cl on cl.certificate_id = c.id
        where cl.link_id in ('${firstLink}', '${secondLink}')
      `)
      expect(letters).toHaveLength(2)
      const workerLetter = letters.find(letter => letter.worker_id === worker.id)!.id
      const survivorLetter = letters.find(letter => letter.worker_id === survivor.id)!.id

      if (order === 'witness first') {
        expect(linkColumnMatches(firstLink, secondLink)).toEqual(expect.arrayContaining([
          expect.objectContaining({ first_table: 'link', first_column: 'witness_id',
            second_table: 'link', second_column: 'witness_id' }),
        ]))
      }
      const deletionOrder = order === 'worker first' ? [worker, witness] : [witness, worker]
      let workerDeleted = false
      for (const deleted of deletionOrder) {
        const result = await service.rpc('operator_delete_account', { user_id: deleted.id })
        expect(result.error).toBeNull()
        expect(result.data).toHaveProperty('deletion_id')
        expect((await admin.deleteUser({ userId: deleted.id })).error).toBeNull()
        expect(query(`select id from auth."user" where id = '${deleted.id}'`)).toEqual([])
        scanIdentityResidue(deleted.id, deleted.email, deleted.name, false,
          deleted === witness ? [firstLabel, secondLabel] : [])
        expect(query(`select id from public.letter where id in ('${workerLetter}', '${survivorLetter}')`))
          .toEqual(order === 'worker first' && deleted === worker ? [{ id: survivorLetter }] : [])
        if (order === 'witness first' && deleted === witness) {
          expect(linkColumnMatches(firstLink, secondLink)).toEqual([])
        }
        workerDeleted ||= deleted === worker
        expect(query(`select reference from public.payment_version where link_id='${firstLink}'`))
          .toEqual(workerDeleted ? [] : [{ reference: 'A1B2' }, { reference: 'A1B2' }])
        expect(query(`select id from public.link where id in ('${firstLink}', '${secondLink}') order by id`))
          .toEqual((workerDeleted ? [secondLink] : [firstLink, secondLink].sort()).map(id => ({ id })))
        expect(query(`
          select l.id from public.link l cross join lateral private.verify_chain(l.id) proof
          where proof.status <> 'intact' or cardinality(proof.invalid_confirmations) <> 0
        `)).toEqual([])
      }

      scanIdentityResidue(worker.id, worker.email, worker.name, false)
      scanIdentityResidue(witness.id, witness.email, witness.name, false, [firstLabel, secondLabel])
    } finally {
      for (const account of accounts) {
        await service.rpc('operator_delete_account', { user_id: account.id })
        await admin.deleteUser({ userId: account.id })
      }
    }
  },
  45_000,
)

function seedConfirmedLink(worker: string, witness: string, link: string, label: string, amount: number, day: number, referenced = false) {
  const method = referenced ? "'transfer', 'manual', 'A1B2'" : "'cash'"
  query(`do $$
    declare
      paid date := (now() at time zone 'America/Bogota')::date - ${day};
      payment_id uuid;
      version public.payment_version;
      payload text;
    begin
      insert into public.link(id, worker_id, witness_id, display_name, status, accepted_at)
        values ('${link}', '${worker}', '${witness}', '${label}', 'active', now());
      insert into private.consent(user_id, consent_type, notice_version, link_id)
        values ('${witness}', 'witness_link', '2026-12-07', '${link}');
      perform set_config('request.jwt.claims', jsonb_build_object('sub', '${worker}')::text, true);
      payment_id := public.record_payment('${link}', ${amount}, 'COP', paid, ${method});
      version := private.current_version_for_payment(payment_id);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', '${witness}')::text, true);
      perform public.confirmacion_abierta(version.id);
      perform public.confirmacion_abierta(version.id);
      if clock_timestamp() < timestamptz '2027-03-01 00:00 America/Bogota' then
        assert (select count(*) = 1 from private.pilot_event e where e.version_id = version.id);
      end if;
      perform public.respond_to_version(version.id, version.hash, 'confirm');
      perform public.correct_payment(payment_id, version.hash, ${amount + 100}, 'COP', paid, ${method});
      version := private.current_version_for_payment(payment_id);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', '${worker}')::text, true);
      perform public.respond_to_version(version.id, version.hash, 'confirm');
      payload := private.certificate_jcs(public.prepare_certificate(paid, paid, array['${link}'::uuid], 7, true));
      perform public.issue_certificate(paid, paid, array['${link}'::uuid], 7, payload,
        encode(sha256(convert_to(payload, 'UTF8')), 'hex'), true);
    end;
    $$;`)
}

function linkColumnMatches(first: string, second: string) {
  // Flatten complete rows, so newly added columns participate automatically.
  // Exclude only documented constants and counters in their expected columns.
  return query(`
    with pair(id) as (values ('${first}'::uuid), ('${second}'::uuid)),
    ledger_rows as (
      select keys.id, rows.kind, rows.body
      from pair keys
      cross join lateral (
        select 'link', to_jsonb(l) from public.link l where l.id = keys.id
        union all select 'payment', to_jsonb(p) from public.payment p where p.link_id = keys.id
        union all select 'payment_version', to_jsonb(v) from public.payment_version v where v.link_id = keys.id
        union all select 'confirmation', to_jsonb(c) from public.confirmation c
          join public.payment_version v on v.id = c.version_id where v.link_id = keys.id
        union all select 'invitation', to_jsonb(i) from private.invitation i where i.link_id = keys.id
        union all select 'consent', to_jsonb(c) from private.consent c where c.link_id = keys.id
        union all select 'pilot_event', to_jsonb(e) from private.pilot_event e
          join public.payment_version v on v.id = e.version_id where v.link_id = keys.id
        union all select 'pilot_link_label', to_jsonb(p) from private.pilot_link_label p where p.link_id = keys.id
        union all select 'certificate_link', to_jsonb(cl) from private.certificate_link cl where cl.link_id = keys.id
      ) rows(kind, body)
    ), cells as (
      select r.id, r.kind, cell.key, cell.value
      from ledger_rows r cross join lateral jsonb_each(r.body) cell
    ), constants(kind, key, value) as (
      values
        ('link', 'display_name', '"Former witness"'::jsonb),
        ('link', 'status', '"closed"'),
        ('link', 'witness_id', 'null'),
        ('link', 'accepted_at', 'null'),
        ('link', 'witness_closed_at', 'null'),
        ('link', 'witness_was_new', 'true'),
        ('link', 'witness_was_new', 'false'),
        ('link', 'last_seq', '2'),
        ('payment_version', 'author_id', '"worker"'),
        ('payment_version', 'author_id', '"witness"'),
        ('payment_version', 'prev_hash', '"GENESIS"'),
        ('payment_version', 'currency', '"COP"'),
        ('payment_version', 'reference', null),
        ('payment_version', 'method', '"cash"'),
        ('payment_version', 'origin', '"manual"'),
        ('payment_version', 'seq', '1'),
        ('payment_version', 'seq', '2'),
        ('payment_version', 'number', '1'),
        ('payment_version', 'number', '2'),
        ('confirmation', 'decision', '"confirm"'),
        ('confirmation', 'role', '"worker"'),
        ('confirmation', 'role', '"witness"'),
        ('confirmation', 'signer_id', '"worker"'),
        ('confirmation', 'signer_id', '"witness"')
    ), identifying_cells as (
      select * from cells
      except
      select c.id, c.kind, c.key, c.value from cells c join constants k using (kind, key, value)
    )
    select a.kind as first_table, a.key as first_column, b.kind as second_table, b.key as second_column, a.value
    from identifying_cells a join identifying_cells b using (value)
    where a.id = '${first}' and b.id = '${second}'
  `)
}

const key = 'hpk_v1.local'

test('deletion counts bad codes across sessions and stops verifying after five attempts', async () => {
  const { endpoint, mail } = localSettings()
  const client = createClient(endpoint, key)
  const email = `otp-limit-${randomUUID()}@example.test`
  const id = await signIn(client, email, mail)
  const token = (await client.auth.getSession()).data!.session!.access_token
  const second = createClient(endpoint, key)
  const secondCode = await sendFreshCode(second, email, mail)
  const secondSession = await second.auth.signIn.emailOtp({ email, otp: secondCode })
  expect(secondSession.error).toBeNull()
  const secondToken = secondSession.data!.session!.access_token
  expect(secondToken).not.toBe(token)
  const admin = createServerAdmin({ baseUrl: `${endpoint}/auth` })
  const transport = globalThis.fetch
  const calls = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input)
    if (url.endsWith('/auth/sign-in/email-otp')) {
      return Response.json({ code: 'INVALID_OTP', message: 'Invalid OTP' }, { status: 400 })
    }
    return transport(input, init)
  })
  try {
    vi.stubEnv('AMPLIFY_BACKEND_URL', endpoint)
    vi.stubEnv('AMPLIFY_BACKEND_PUBLISHABLE_KEY', key)
    const request = (jwt: string) => deleteAccount(new Request('http://localhost/api/account/delete', {
      method: 'POST', headers: { Authorization: `Bearer ${jwt}` }, body: JSON.stringify({ code: '123456' }),
    }))
    const authVerifications = () => calls.mock.calls.filter(([input]) =>
      (input instanceof Request ? input.url : String(input)).endsWith('/auth/sign-in/email-otp'))
    const responses = await Promise.all(Array.from({ length: 8 }, (_, index) =>
      request(index % 2 ? secondToken : token)))
    expect(responses.map(response => response.status).sort()).toEqual([400, 400, 400, 400, 400, 429, 429, 429])
    expect(authVerifications()).toHaveLength(5)
    expect(query(`select count(*)::text as count from private.account_deletion_attempt where user_id = '${id}'`))
      .toEqual([{ count: '5' }])
    expect((await client.rpc('reserve_account_deletion_attempt', { user_id: id })).error).toBeTruthy()
    query(`update private.account_deletion_attempt set attempted_at = now() - interval '10 minutes 1 second'
      where user_id = '${id}'`)
    expect((await request(secondToken)).status).toBe(400)
    expect(authVerifications()).toHaveLength(6)
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    await admin.deleteUser({ userId: id })
  }
})

test('sweep rotates failed IDs behind unattempted IDs and returns an empty 204', async () => {
  const { endpoint } = localSettings()
  const admin = createServerAdmin({ baseUrl: `${endpoint}/auth` })
  const fixture = randomUUID()
  const accounts: string[] = []
  const transport = globalThis.fetch
  try {
    for (const position of Array.from({ length: 21 }, (_, index) => index)) {
      const email = `sweep-${position}-${fixture}@example.test`
      const created = await admin.createUser({ email, name: 'Sweep fixture' })
      expect(created.error).toBeNull()
      accounts.push(created.data.user!.id)
    }
    const [first] = accounts
    const last = accounts.at(-1)!
    const values = accounts.map((id, index) => `('${id}', now() + ${index} * interval '1 second')`).join(',')
    query(`insert into private.erased_account (user_id, erased_at) values ${values};
      delete from private.auth_deletion_sweep;`)
    const called: string[] = []
    vi.stubEnv('AMPLIFY_BACKEND_URL', endpoint)
    vi.stubEnv('AMPLIFY_BACKEND_PUBLISHABLE_KEY', key)
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input)
      if (url.endsWith('/auth/admin/remove-user')) {
        const body = input instanceof Request ? await input.clone().json() : JSON.parse(String(init?.body))
        called.push(body.userId)
        if (body.userId !== last) {
          return Response.json({ code: 'TEST_DEFERRED', message: 'Unavailable' }, { status: 503 })
        }
      }
      return transport(input, init)
    })
    const response = await finishDeletions()
    expect(response.status).toBe(204)
    expect(await response.text()).toBe('')
    expect(called).toHaveLength(20)
    expect(called).toContain(first)
    expect(called).not.toContain(last)
    expect((await finishDeletions()).status).toBe(204)
    expect(called).toHaveLength(20)
    query(`update private.auth_deletion_sweep set started_at = now() - interval '11 minutes'`)
    expect((await finishDeletions()).status).toBe(204)
    expect(called.slice(20)).toContain(last)
    expect(query(`select id from auth."user" where id = '${last}'`)).toEqual([])
    expect(query(`select attempts::text as attempts, (last_attempt_at is not null) as dated
      from private.erased_account where user_id = '${first}'`)).toEqual([{ attempts: '2', dated: 't' }])
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    await Promise.all(accounts.map(userId => admin.deleteUser({ userId })))
  }
}, 45_000)

test('role rewrite preflight rejects a legacy signer that does not hold the recorded role', () => {
  const preflight = readFileSync('migrations/20261209034059_validate_legacy_confirmation_roles.sql', 'utf8')
  const fixture = `
    begin;
    alter table public.confirmation drop constraint confirmation_signer_role;
    alter table public.confirmation disable trigger prevent_changes;
    do $$
    declare
      link_key uuid;
      payment_key uuid;
    begin
      insert into public.profile(user_id, name) values ('preflight-worker','Worker'), ('preflight-witness','Witness');
      insert into public.link(worker_id,witness_id,display_name,status,accepted_at)
        values ('preflight-worker','preflight-witness','Witness','active',now()) returning id into link_key;
      perform set_config('request.jwt.claims','{"sub":"preflight-worker"}',true);
      payment_key := public.record_payment(link_key, 10000, 'COP',
        (now() at time zone 'America/Bogota')::date, 'cash');
      update public.confirmation set signer_id = '$signer'
        where version_id = (select id from public.payment_version where payment_id = payment_key);
    end;
    $$;
  `
  expect(() => query(fixture.replace('$signer', 'preflight-worker') + preflight + '\nrollback;')).not.toThrow()
  expect(() => query(fixture.replace('$signer', 'preflight-witness') + preflight + '\nrollback;'))
    .toThrow(/legacy_confirmation_signer_role_mismatch/)
})

test('failed erasure revokes only the new OTP session', async () => {
  const { endpoint, mail } = localSettings()
  const client = createClient(endpoint, key)
  const email = `failed-erasure-${randomUUID()}@example.test`
  const id = await signIn(client, email, mail)
  const token = (await client.auth.getSession()).data!.session!.access_token
  const admin = createServerAdmin({ baseUrl: `${endpoint}/auth` })
  const transport = globalThis.fetch
  try {
    vi.stubEnv('AMPLIFY_BACKEND_URL', endpoint)
    vi.stubEnv('AMPLIFY_BACKEND_PUBLISHABLE_KEY', key)
    const before = await admin.listUserSessions({ userId: id })
    expect(before.error).toBeNull()
    expect(before.data?.sessions).toHaveLength(1)
    const code = await sendFreshCode(client, email, mail)
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input)
      if (url.endsWith('/rest/rpc/delete_my_account')) {
        return Response.json({ code: 'TEST_ERASURE_FAILURE', message: 'Erasure failed' }, { status: 500 })
      }
      return transport(input, init)
    })
    const response = await deleteAccount(new Request('http://localhost/api/account/delete', {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ code }),
    }))
    expect(response.status).toBe(500)
    const after = await admin.listUserSessions({ userId: id })
    expect(after.error).toBeNull()
    expect(after.data?.sessions.map(session => session.id)).toEqual(before.data?.sessions.map(session => session.id))
    expect(query(`select count(*)::text as count from private.account_deletion_attempt where user_id = '${id}'`))
      .toEqual([{ count: '0' }])
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    await admin.deleteUser({ userId: id })
  }
})
