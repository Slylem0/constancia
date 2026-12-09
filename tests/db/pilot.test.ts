import { execFileSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test } from 'vitest'
import { deleteUser, localSettings, query, signIn } from './local'

test('010 AC-1–4 and AC-7: reports are operator-only and return empty summaries', () => {
  for (const rpc of ['metricas_piloto', 'm3_piloto']) {
    expect(query(`select role, has_function_privilege(role, 'public.${rpc}(uuid[])', 'EXECUTE')::text as allowed
      from unnest(array['anon','authenticated','service_role']) as roles(role)`))
      .toEqual(['anon', 'authenticated', 'service_role'].map(role => ({ role, allowed: 'false' })))
    expect(query(`select (public.${rpc}('{}')->'rows')::text as rows`)).toEqual([{ rows: '[]' }])
  }
})

test('010 AC-5/6/9/10: event fields are minimal and flags default off', () => {
  expect(query(`select column_name from information_schema.columns where table_schema = 'private'
    and table_name = 'pilot_event' order by ordinal_position`))
    .toEqual(['event_type', 'version_id', 'opened_at'].map(column_name => ({ column_name })))
  expect(query(`select column_default from information_schema.columns where table_schema = 'public'
    and table_name = 'profile' and column_name in ('demo','medicion_investigacion')`))
    .toEqual([{ column_default: 'false' }, { column_default: 'false' }])
})

test('010 AC-11: invitation acceptance rejects both mixed directions', () => {
  query(`begin;
  do $test$
  declare
    demo_token text;
    real_token text;
  begin
    insert into public.profile (user_id, name, demo) values
      ('pilot-demo-worker', 'Demo Worker', true), ('pilot-real-worker', 'Real Worker', false);
    perform set_config('request.jwt.claims', '{"sub":"pilot-demo-worker","email":"demo@example.test","email_verified":true}', true);
    demo_token := public.invite_witness('Demo Witness');
    perform set_config('request.jwt.claims', '{"sub":"pilot-real-worker","email":"real@example.test","email_verified":true}', true);
    real_token := public.invite_witness('Real Witness');
    begin
      perform public.accept_invitation(demo_token, '2026-12-07');
      raise exception 'real witness accepted demo invitation';
    exception when insufficient_privilege then
      if sqlerrm <> 'demo_link_mismatch' then raise; end if;
    end;
    perform set_config('request.jwt.claims', '{"sub":"pilot-demo-worker","email":"demo@example.test","email_verified":true}', true);
    begin
      perform public.accept_invitation(real_token, '2026-12-07');
      raise exception 'demo witness accepted real invitation';
    exception when insufficient_privilege then
      if sqlerrm <> 'demo_link_mismatch' then raise; end if;
    end;
    if exists (select from public.link where worker_id like 'pilot-%-worker' and witness_id is not null) then
      raise exception 'mixed link exists';
    end if;
  end $test$;
  rollback;`)
})

test('010 AC-10/12/13: seed rejects unmanaged accounts before writing', () => {
  query(`begin;
  do $test$
  begin
    begin
      perform private.seed_pilot_demo(array['absent-worker+constancia-demo@example.test','absent-a+constancia-demo@example.test','absent-b+constancia-demo@example.test']);
      raise exception 'seed accepted missing accounts';
    exception when invalid_parameter_value then
      if sqlerrm <> 'demo_accounts_must_be_verified' then raise; end if;
    end;
  end $test$;
  rollback;`)
})

test('010 AC-1/2/4/5/6/7/9: reports track the correction and the latest consented opening', () => {
  query(`begin;
  do $test$
  declare
    worker uuid := '01000000-0000-4000-8000-000000000001';
    witness text := 'pilot-metrics-witness';
    link_key uuid;
    payment_key uuid;
    version_row public.payment_version;
    confirmation_key uuid;
    metrics jsonb;
    timing jsonb;
  begin
    insert into public.profile (user_id, name) values (worker::text, 'Pilot Worker'), (witness, 'Pilot Witness');
    insert into public.link (worker_id, witness_id, display_name, status, accepted_at)
      values (worker::text, witness, 'Private label', 'active', now()) returning id into link_key;
    perform set_config('request.jwt.claims', jsonb_build_object('sub',worker)::text,true);
    payment_key := public.record_payment(link_key, 100000, 'COP', (now() at time zone 'America/Bogota')::date, 'cash');
    version_row := private.current_version_for_payment(payment_key);

    perform set_config('request.jwt.claims', jsonb_build_object('sub',witness)::text,true);
    perform public.confirmacion_abierta(version_row.id);
    if exists (select from private.pilot_event where version_id = version_row.id) then
      raise exception 'non-consenting witness was measured';
    end if;
    perform public.respond_to_version(version_row.id, version_row.hash, 'unrecognized');

    perform set_config('request.jwt.claims', jsonb_build_object('sub',worker)::text,true);
    perform public.correct_payment(payment_key, version_row.hash, 200000, 'COP', version_row.paid_on, 'cash');
    version_row := private.current_version_for_payment(payment_key);
    update public.profile set medicion_investigacion = true where user_id = witness;
    perform public.confirmacion_abierta(version_row.id);
    if exists (select from private.pilot_event where version_id = version_row.id) then
      raise exception 'worker can log a witness event';
    end if;
    perform set_config('request.jwt.claims', jsonb_build_object('sub',witness)::text,true);
    perform public.confirmacion_abierta(version_row.id);
    perform public.confirmacion_abierta(version_row.id);
    if (select count(*) from private.pilot_event where version_id = version_row.id) <> 1 then
      raise exception 'consented opening was not captured';
    end if;
    -- Age the stored event out of the deduplication window before testing withdrawal.
    update private.pilot_event set opened_at = now() - interval '61 seconds' where version_id = version_row.id;
    update public.profile set medicion_investigacion = false where user_id = witness;
    perform public.confirmacion_abierta(version_row.id);
    if (select count(*) from private.pilot_event where version_id = version_row.id) <> 1 then
      raise exception 'withdrawn consent did not stop measurement';
    end if;

    -- In this single transaction the decision RPC uses now(), which predates the
    -- clock_timestamp() in the event RPC. Add controlled events on either side of it.
    insert into private.pilot_event values
      ('confirmacion_abierta', version_row.id, now() - interval '7 seconds'),
      ('confirmacion_abierta', version_row.id, now() + interval '1 second');
    confirmation_key := public.respond_to_version(version_row.id, version_row.hash, 'confirm');

    metrics := public.metricas_piloto(array[worker]);
    if jsonb_array_length(metrics->'rows') <> 1
      or not (metrics->'rows'->0 @> jsonb_build_object('payment_id', payment_key, 'same_day', true,
        'version_count', 2, 'status', 'confirmed', 'first_confirmed_at',
        (select created_at from public.confirmation where id = confirmation_key)))
      or metrics->'rows'->0 ?| array['name','display_name','email','amount_minor','currency','method']
      or metrics->'rows'->0->>'link_label' !~ '^L[0-9]+$'
      or not (metrics->'summary' @> '{"recorded":1,"same_day":1,"after_the_fact":0,"too_recent":1,"m2_denominator":0,"m2_numerator":0}') then
      raise exception 'unexpected metrics: %', metrics;
    end if;
    timing := public.m3_piloto(array[worker]);
    if not (timing->'summary' @> '{"n":1,"median_seconds":7,"no_event":0}') then
      raise exception 'unexpected M3: %', timing;
    end if;
    perform private.withdraw_account_certificates(witness);
    if exists (select from private.pilot_event where version_id = version_row.id) then
      raise exception 'account closure left events';
    end if;
    timing := public.m3_piloto(array[worker]);
    if not (timing->'summary' @> '{"n":0,"median_seconds":null,"no_event":1}') then
      raise exception 'missing event was included: %', timing;
    end if;
  end $test$;
  rollback;`)
})

test('010 AC-3/10/12/13: demo seed is repeatable, isolated, and issues a verifiable digest', () => {
  const emails = ['worker', 'alba', 'luz'].map(role => `pilot-${role}-${randomUUID()}+constancia-demo@example.test`)
  const created: string[] = []
  try {
    for (const email of emails) {
      execFileSync('aws', ['amplifygen3', 'local', 'backend', 'user', 'create',
        '--email', email, '--email-verified'], {
        input: randomBytes(32).toString('base64') + 'Aa1!',
        stdio: ['pipe', 'pipe', 'pipe'],
      })
      created.push(email)
    }
    // Hermetic: a stack where the demo seed already ran keeps one fixture; drop it inside this
    // rolled-back transaction so the test does not depend on local state.
    query(`begin;
  delete from private.pilot_demo_seed;
  do $test$
  declare
    emails text[] := array[${emails.map(email => `'${email}'`).join(', ')}];
    issued jsonb;
    verified jsonb;
    real_counts bigint[];
    real_counts_after bigint[];
    worker text;
  begin
    select id into strict worker from auth."user" where email = emails[1];
    insert into public.profile (user_id, name) values ('pilot-real-control', 'Real Control');
    select array[
      (select count(*) from public.profile where not demo),
      (select count(*) from public.link l join public.profile p on p.user_id = l.worker_id where not p.demo),
      (select count(*) from public.payment_status v join public.link l on l.id = v.link_id
        join public.profile p on p.user_id = l.worker_id where not p.demo),
      (select count(*) from public.certificate c join public.profile p on p.user_id = c.worker_id where not p.demo)
    ] into real_counts;

    issued := private.seed_pilot_demo(emails);
    if issued->>'token' is null or issued->>'token' is distinct from private.seed_pilot_demo(emails)->>'token' then
      raise exception 'rerun did not reuse the active public certificate';
    end if;
    if (select count(*) from public.profile where demo and user_id in (
      select id from auth."user" where email = any(emails)
    )) <> 3
      or (select count(*) from public.link where worker_id = worker) <> 2
      or (select count(*) from public.payment_status v join public.link l on l.id = v.link_id
        where l.worker_id = worker and v.status = 'disputed') <> 1
      or (select count(*) from public.payment_status v join public.link l on l.id = v.link_id
        where l.worker_id = worker and v.number = 2 and v.status = 'confirmed') <> 1 then
      raise exception 'unexpected demo fixture';
    end if;

    select array[
      (select count(*) from public.profile where not demo),
      (select count(*) from public.link l join public.profile p on p.user_id = l.worker_id where not p.demo),
      (select count(*) from public.payment_status v join public.link l on l.id = v.link_id
        join public.profile p on p.user_id = l.worker_id where not p.demo),
      (select count(*) from public.certificate c join public.profile p on p.user_id = c.worker_id where not p.demo)
    ] into real_counts_after;
    if real_counts_after is distinct from real_counts then
      raise exception 'non-demo row counts changed';
    end if;

    verified := public.verify_certificate(issued->>'token');
    if not (verified @> '{"status":"active","chain_intact":true}')
      or (verified->>'content')::jsonb->>'demo' is distinct from 'true'
      or (verified->>'content')::jsonb->>'witness_count' is distinct from '2'
      or verified->>'digest' is distinct from encode(sha256(convert_to(verified->>'content', 'UTF8')), 'hex') then
      raise exception 'demo certificate content or digest is invalid';
    end if;
    if public.metricas_piloto(array[private.pilot_worker_uuid(worker)])->'rows' <> '[]'::jsonb
      or public.m3_piloto(array[private.pilot_worker_uuid(worker)])->'rows' <> '[]'::jsonb then
      raise exception 'demo worker appeared in pilot metrics';
    end if;
  end $test$;
  rollback;`)
  } finally {
    for (const email of created) deleteUser(email)
  }
})

test('010 AC-3/7: the Data API denies pilot reports to anonymous and signed-in callers', async () => {
  const { endpoint, mail } = localSettings()
  const anonymous = createClient(endpoint, 'hpk_v1.local')
  const member = createClient(endpoint, 'hpk_v1.local')
  const email = `pilot-report-${randomUUID()}@example.test`
  try {
    await signIn(member, email, mail)
    for (const client of [anonymous, member]) {
      for (const name of ['metricas_piloto', 'm3_piloto']) {
        const { data, error } = await client.rpc(name, { worker_ids: [] })
        expect(data).toBeNull()
        expect(error).toMatchObject({ code: '42501' })
      }
    }
  } finally {
    await member.auth.signOut()
    deleteUser(email)
  }
})

test('010 L1: a verified real user without a profile cannot be seeded as demo', () => {
  const emails = ['real', 'alba+constancia-demo', 'luz+constancia-demo']
    .map(role => `pilot-${randomUUID()}-${role}@example.test`)
  const missing = `pilot-${randomUUID()}+constancia-demo@example.test`
  const created: string[] = []
  try {
    for (const email of emails) {
      execFileSync('aws', ['amplifygen3', 'local', 'backend', 'user', 'create',
        '--email', email, '--email-verified'], {
        input: randomBytes(32).toString('base64') + 'Aa1!',
        stdio: ['pipe', 'pipe', 'pipe'],
      })
      created.push(email)
    }
    expect(query(`begin;
      delete from private.pilot_demo_seed;
      do $test$
      begin
        perform private.seed_pilot_demo(array[${emails.map(email => `'${email}'`).join(', ')}]);
        raise exception 'seed accepted an unreserved real user';
      exception when invalid_parameter_value then
        if sqlerrm <> 'demo_seed_requires_reserved_addresses' then raise; end if;
      end
      $test$;
      select u."emailVerified"::text as verified, p.user_id as profile_id
      from auth."user" u left join public.profile p on p.user_id = u.id
      where u.email = '${emails[0]}';
      rollback;`)).toEqual([{ verified: 'true', profile_id: null }])
    expect(() => execFileSync(process.execPath, ['scripts/seed-demo.mjs', 'local', 'http://localhost:3000', emails[0], emails[1], missing],
      { stdio: 'pipe' })).toThrow(/reserved demo address/)
    expect(query(`select id from auth."user" where email = '${missing}'`)).toEqual([])
  } finally {
    for (const email of [...created, missing]) deleteUser(email)
  }
})

test('010 AC-2: a payment exactly 48 hours old and confirmed at 48 hours counts in M2', () => {
  query(`begin;
  do $test$
  declare
    worker text := '01000000-0000-4000-8000-000000000002';
    witness text := 'pilot-boundary-witness';
    link_key uuid;
    payment_key uuid;
    version_row public.payment_version;
    metrics jsonb;
  begin
    insert into public.profile (user_id, name) values (worker, 'Worker'), (witness, 'Witness');
    insert into public.link (worker_id, witness_id, display_name, status, accepted_at)
      values (worker, witness, 'Witness', 'active', now()) returning id into link_key;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', worker)::text, true);
    payment_key := public.record_payment(link_key, 100000, 'COP', (now() at time zone 'America/Bogota')::date - 2, 'cash');
    version_row := private.current_version_for_payment(payment_key);
    -- Freeze the declaration time in the fixture without changing the application clock.
    alter table public.payment_version disable trigger prevent_changes;
    update public.payment_version set created_at = now() - interval '48 hours' where id = version_row.id;
    alter table public.payment_version enable trigger prevent_changes;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', witness)::text, true);
    perform public.respond_to_version(version_row.id, version_row.hash, 'confirm');
    metrics := public.metricas_piloto(array[worker::uuid]);
    if not (metrics->'summary' @> '{"too_recent":0,"m2_denominator":1,"m2_numerator":1,"m2_share":1}')
      or (metrics->'rows'->0->>'hours_to_confirm')::numeric is distinct from 48 then
      raise exception '48-hour boundary was excluded: %', metrics;
    end if;
  end $test$;
  rollback;`)
})

test('010 AC-9: heartbeat retention crosses midnight on March 1 in Bogotá', () => {
  query(`begin;
  do $test$
  declare
    link_key uuid;
    payment_key uuid;
    version_key uuid;
    cutoff timestamptz := '2027-03-01 05:00:00+00';
  begin
    insert into public.profile (user_id, name) values
      ('pilot-cutoff-worker', 'Worker'), ('pilot-cutoff-witness', 'Witness');
    insert into public.link (worker_id, witness_id, display_name, status, accepted_at)
      values ('pilot-cutoff-worker', 'pilot-cutoff-witness', 'Witness', 'active', now()) returning id into link_key;
    perform set_config('request.jwt.claims', '{"sub":"pilot-cutoff-worker"}', true);
    payment_key := public.record_payment(link_key, 100000, 'COP', (now() at time zone 'America/Bogota')::date, 'cash');
    version_key := (private.current_version_for_payment(payment_key)).id;
    insert into private.pilot_event values ('confirmacion_abierta', version_key, cutoff - interval '1 second');

    perform public.heartbeat();
    if exists (select from private.pilot_event where version_id = version_key) is distinct from (now() < cutoff) then
      raise exception 'heartbeat did not apply retention at its current time';
    end if;
    insert into private.pilot_event values ('confirmacion_abierta', version_key, cutoff - interval '1 second')
      on conflict do nothing;
    perform private.purge_pilot_events(cutoff - interval '1 microsecond');
    if not exists (select from private.pilot_event where version_id = version_key) then
      raise exception 'event was purged before the Bogotá cutoff';
    end if;
    perform private.purge_pilot_events(cutoff);
    if exists (select from private.pilot_event) then
      raise exception 'events survived the Bogotá cutoff';
    end if;
  end $test$;
  rollback;`)
})

test('010 L4: demo is immutable and application RPCs cannot set research consent', () => {
  query(`begin;
  insert into public.profile (user_id, name, demo, medicion_investigacion) values
    ('pilot-flags', 'Pilot Flags', true, false);
  do $test$
  begin
    update public.profile set demo = false where user_id = 'pilot-flags';
    raise exception 'demo flag changed';
  exception when insufficient_privilege then
    if sqlerrm <> 'demo_flag_immutable' then raise; end if;
  end $test$;
  set local request.jwt.claims = '{"sub":"pilot-flags"}';
  select public.update_profile('Updated Pilot Flags', 'en', 'America/Bogota');
  do $test$
  begin
    if not exists (select from public.profile where user_id = 'pilot-flags' and demo and not medicion_investigacion) then
      raise exception 'updating profile changed pilot flags';
    end if;
  end $test$;
  rollback;`)
  expect(query(`select rolname from pg_roles
    where rolname in ('anon','authenticated','service_role')
      and has_column_privilege(rolname, 'public.profile', 'medicion_investigacion', 'INSERT,UPDATE')`))
    .toEqual([])
  // Guard the whole application RPC surface, including helpers called by definer RPCs.
  expect(query(`select proname from pg_proc p join pg_namespace n on p.pronamespace = n.oid
    where n.nspname in ('public','private') and p.prokind = 'f'
      and p.prosrc ilike '%medicion_investigacion%' order by proname`))
    .toEqual([{ proname: 'confirmacion_abierta' }])
})
