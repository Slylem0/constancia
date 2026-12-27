import { randomUUID } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test } from 'vitest'

import { deleteUser, localSettings, query, signIn } from './local'

test('application security-definer routines have a fixed empty search_path', () => {
  const routines = query(`select n.nspname, p.proname,
      coalesce('search_path=""' = any(p.proconfig), false) as fixed
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosecdef`)
  expect(routines).toEqual(expect.arrayContaining([
    { nspname: 'public', proname: 'record_payment', fixed: 't' },
    { nspname: 'private', proname: 'my_links', fixed: 't' },
  ]))
  expect(routines).toEqual(routines.filter((routine: { fixed: string }) => routine.fixed === 't'))
})

test('heartbeat, live_room and verify_certificate are the only anonymous application RPCs', () => {
  expect(query(`select n.nspname, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and has_function_privilege('anon', p.oid, 'EXECUTE')
    order by p.proname`))
    .toEqual([
      { nspname: 'public', proname: 'heartbeat' },
      // Spec 014: the practice room holds synthetic receipts only. Approved by the product owner on 2026-12-25.
      { nspname: 'public', proname: 'live_room' },
      // Spec 006: the static verifier reads certificate aggregates without a session.
      { nspname: 'public', proname: 'verify_certificate' },
    ])
})

test('anonymous heartbeat purges only invitations expired for at least 30 days', async () => {
  const anon = createClient(localSettings().endpoint, 'hpk_v1.local')
  const worker = randomUUID()
  query(`begin;
    insert into public.profile(user_id, name) values ('${worker}', 'Worker');
    insert into public.link(worker_id, display_name, status) values
      ('${worker}', 'Expired', 'invited'),
      ('${worker}', 'Recent', 'invited');
    insert into private.invitation(token_hash, link_id, expires_at)
      select encode(sha256(convert_to('${worker}/expired', 'UTF8')), 'hex'), id, now() - interval '31 days' from public.link where worker_id = '${worker}' and display_name = 'Expired';
    insert into private.invitation(token_hash, link_id, expires_at)
      select encode(sha256(convert_to('${worker}/recent', 'UTF8')), 'hex'), id, now() - interval '29 days' from public.link where worker_id = '${worker}' and display_name = 'Recent';
    commit;`)
  const heartbeat = await anon.rpc('heartbeat')
  expect(heartbeat.error).toBeNull()
  query(`begin;
    do $check$
    begin
      if exists (select from public.link where worker_id = '${worker}' and display_name = 'Expired') then
        raise exception 'expired invitation link remains';
      end if;
      if not exists (select from public.link where worker_id = '${worker}' and display_name = 'Recent') then
        raise exception 'recently expired invitation was purged';
      end if;
    end;
    $check$;
    rollback;`)
  expect(query(`select has_function_privilege('anon', 'private.purge_invitations()', 'EXECUTE') as allowed`))
    .toEqual([{ allowed: 'f' }])
})

test('application roles cannot directly change ledger state or write into application schemas', () => {
  expect(query(`select r.rolname, n.nspname, c.relname
    from pg_roles r cross join pg_class c join pg_namespace n on n.oid = c.relnamespace
    where r.rolname in ('anon', 'authenticated', 'service_role')
      and n.nspname in ('public', 'private')
      and (
        (c.relkind in ('r', 'p', 'v') and (
          has_table_privilege(r.oid, c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
          or has_any_column_privilege(r.oid, c.oid, 'INSERT,UPDATE')
          or pg_has_role(r.oid, c.relowner, 'MEMBER')
        ))
        or (c.relkind = 'S' and has_sequence_privilege(r.oid, c.oid, 'USAGE,UPDATE'))
      )`)).toEqual([])
  expect(query(`select r.rolname, n.nspname
    from pg_roles r cross join pg_namespace n
    where r.rolname in ('anon', 'authenticated', 'service_role')
      and n.nspname in ('public', 'private')
      and has_schema_privilege(r.oid, n.oid, 'CREATE')`)).toEqual([])
})

test('anonymous roles cannot read application data and profile grants expose only documented fields', () => {
  expect(query(`select n.nspname, c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v')
      and has_any_column_privilege('anon', c.oid, 'SELECT')`)).toEqual([])
  expect(query(`select attname from pg_attribute
    where attrelid = 'public.profile'::regclass and attnum > 0 and not attisdropped
      and has_column_privilege('authenticated', attrelid, attnum, 'SELECT')
    order by attname`)).toEqual([
    { attname: 'created_at' }, { attname: 'name' }, { attname: 'user_id' },
  ])
  expect(query(`select c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'private' and c.relkind in ('r', 'p', 'v')
      and has_any_column_privilege('authenticated', c.oid, 'SELECT')`)).toEqual([])
})

test('an authenticated witness sees only their link through the Data API', async () => {
  const { endpoint, mail } = localSettings()
  const witness = createClient(endpoint, 'hpk_v1.local')
  const email = `security-witness-${randomUUID()}@example.test`
  const [worker, otherWorker, otherWitness, ownLink, foreignLink] =
    Array.from({ length: 5 }, () => randomUUID())
  let witnessId: string | undefined

  try {
    witnessId = await signIn(witness, email, mail)
    query(`begin;
      insert into public.profile (user_id, name) values
        ('${witnessId}', 'Witness'), ('${worker}', 'Worker'),
        ('${otherWorker}', 'Other worker'), ('${otherWitness}', 'Other witness');
      insert into public.link (id, worker_id, witness_id, display_name, status, accepted_at) values
        ('${ownLink}', '${worker}', '${witnessId}', 'Witness', 'active', now()),
        ('${foreignLink}', '${otherWorker}', '${otherWitness}', 'Other witness', 'active', now());
      commit;`)
    const result = await witness.from('link').select('id').in('id', [ownLink, foreignLink])
    expect(result.error).toBeNull()
    expect(result.data).toEqual([{ id: ownLink }])
    expect(await witness.from('profile').select('user_id').eq('user_id', otherWorker))
      .toMatchObject({ data: [], error: null })
  } finally {
    try {
      if (witnessId) {
        query(`begin;
          delete from public.link where id in ('${ownLink}', '${foreignLink}');
          delete from public.profile where user_id in
            ('${witnessId}', '${worker}', '${otherWorker}', '${otherWitness}');
          commit;`)
      }
    } finally {
      deleteUser(email)
    }
  }
})

test('the worker cannot accept her invitation and consumed tokens cannot be accepted again', () => {
  query(`begin;
    do $test$
    declare
      token text;
    begin
      perform set_config('request.jwt.claims',
        '{"sub":"security-worker","email":"security-worker@example.test","email_verified":true}', true);
      perform public.create_profile('Worker', true, true, '2026-12-07');
      token := public.invite_witness('Witness');
      assert token ~ '^[0-9a-f]{64}$', 'expected an opaque 64-character hex token';
      begin
        perform public.accept_invitation(token, '2026-12-07');
        raise exception 'worker accepted her own invitation';
      exception when insufficient_privilege then
        assert sqlerrm = 'self_witness';
      end;
      perform set_config('request.jwt.claims',
        '{"sub":"security-witness","email":"security-witness@example.test","email_verified":true}', true);
      perform public.create_profile('Witness', true, true, '2026-12-07');
      perform public.accept_invitation(token, '2026-12-07');
      begin
        perform public.accept_invitation(token, '2026-12-07');
        raise exception 'consumed invitation accepted again';
      exception when invalid_parameter_value then
        assert sqlerrm = 'invalid_invitation';
      end;
    end;
    $test$;
    rollback;`)
})

test('consent validation rejects an unpublished notice identifier', () => {
  expect(query(`do $test$
    begin
      perform private.validate_notice('unpublished-test-notice');
      raise exception 'unpublished notice identifier was accepted';
    exception when invalid_parameter_value then
      assert sqlerrm = 'invalid_notice_version';
    end;
    $test$;`)).toEqual([])
})

test('013 AC-29: unique RPC signatures and restricted execution', () => {
  expect(query(`select p.proname, p.oid::regprocedure::text as signature,
      has_function_privilege('authenticated',p.oid,'execute')
        and not has_function_privilege('anon',p.oid,'execute')
        and not has_function_privilege('service_role',p.oid,'execute') as allowed
    from pg_proc p where p.pronamespace='public'::regnamespace
      and p.proname in ('record_payment','correct_payment','prepare_certificate','issue_certificate')
    order by p.proname`).map((row: { signature: string; allowed: string }) => row.allowed === 't' && row.signature))
    .toEqual([
      'correct_payment(uuid,text,numeric,text,date,text,text,text)',
      'issue_certificate(date,date,uuid[],integer,text,text,boolean)',
      'prepare_certificate(date,date,uuid[],integer,boolean)',
      'record_payment(uuid,numeric,text,date,text,text,text,uuid)',
    ])
  expect(query(`select proname from pg_proc p, unnest(array['anon','authenticated','service_role']) r
    where pronamespace='private'::regnamespace and proname in
      ('normalize_reference','insert_version','certificate_references','certificate_content')
      and has_function_privilege(r,p.oid,'execute')`)).toEqual([])
})
