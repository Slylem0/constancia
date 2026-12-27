import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'

import { query } from './local'

test('AC-001-3/15/17/20 profile authorization and settings are explicit', () => {
  expect(query(`select column_name from information_schema.columns
    where table_name = 'profile' and column_name in ('locale','time_zone')
    order by column_name`)).toEqual([{ column_name: 'locale' }, { column_name: 'time_zone' }])
  expect(query(`select to_regclass('private.consent')::text as consent`))
    .toEqual([{ consent: 'private.consent' }])
})

test('013 AC-12: AC-004-3/4/10 canonical version hashes match independent UTF-8 vectors', () => {
  let previous = 'GENESIS'
  const firstPayment = '10000000-0000-4000-8000-000000000001'
  const secondPayment = '10000000-0000-4000-8000-000000000002'
  const vectors = [
    ['worker', '1', '45000', firstPayment, 'e3bdce6634e2b254831cee7aec08c3a2a3932af91aee72ac6a1e2055c1f591e8'],
    ['worker', '1', '1200', secondPayment, 'b90cb7e64854cb1e6bd76590058a255e0e87a7a7b4b827d2acff33a98bb4857e'],
    ['witness', '2', '42000', firstPayment, '6bf6669ba6fc725ad62754142888117dd0ee201e1b83ce1f937941da17dd85ae'],
  ]
  for (const [author, number, amount, paymentId, expected] of vectors) {
    const payload = {
      amount_minor: amount, author_id: author, created_at: '2027-01-09T23:00:00.123456Z',
      currency: 'COP', method: 'cash', number, paid_on: '2027-01-09',
      payment_id: paymentId, prev_hash: previous,
      v: 'constancia/payment_version/1',
    }
    expect(createHash('sha256').update(JSON.stringify(payload)).digest('hex')).toBe(expected)
    expect(query(`select private.hash_version(row(
      null, '${payload.payment_id}', null, ${number}, null, ${amount}, 'COP', '2027-01-09',
      'cash', 'manual', $author$${author}$author$, '2027-01-09 18:00:00.123456-05',
      '${previous}', null, null)::public.payment_version) as hash`)).toEqual([{ hash: expected }])
    previous = expected
  }
})

test('013 AC-12: AC-004-4 hashes UTF-8 and escaped bytes in the previous hash field', () => {
  const previousHash = 'ñ漢"\\\n'
  const expected = '719dacce417011b6bf04a97fa87218313ffacf08042c186ebbe2cf8236616fdf'
  const payload = {
    amount_minor: '45000', author_id: 'worker', created_at: '2027-01-09T23:00:00.123456Z',
    currency: 'COP', method: 'cash', number: '1', paid_on: '2027-01-09',
    payment_id: '10000000-0000-4000-8000-000000000001', prev_hash: previousHash,
    v: 'constancia/payment_version/1',
  }
  expect(createHash('sha256').update(JSON.stringify(payload)).digest('hex')).toBe(expected)
  expect(query(`select private.hash_version(row(
    null, '${payload.payment_id}', null, 1, null, 45000, 'COP', '2027-01-09',
    'cash', 'manual', 'worker', '2027-01-09 18:00:00.123456-05',
    $previous$${previousHash}$previous$, null, null)::public.payment_version) as hash`)).toEqual([{ hash: expected }])
})

test('AC-004-1/2 app roles have read-only ledger access and owner triggers enforce immutability', () => {
  for (const table of ['payment', 'payment_version', 'confirmation', 'certificate']) {
    expect(query(`select has_table_privilege('authenticated', 'public.${table}', 'INSERT,UPDATE,DELETE,TRUNCATE')
      or has_table_privilege('anon', 'public.${table}', 'INSERT,UPDATE,DELETE,TRUNCATE')
      or has_table_privilege('service_role', 'public.${table}', 'INSERT,UPDATE,DELETE,TRUNCATE') as writable,
      exists (select from pg_trigger where tgrelid = 'public.${table}'::regclass
        and not tgisinternal and tgtype & 24 = 24) as guarded`))
      .toEqual([{ writable: 'f', guarded: 't' }])
  }
  expect(query(`select has_function_privilege('service_role',
    'public.record_payment(uuid,numeric,text,date,text,text,text,uuid)', 'EXECUTE') as callable`))
    .toEqual([{ callable: 'f' }])
})

test('AC-002-15 and AC-003-13 the schema and RPC signatures exclude free text', () => {
  expect(query(`select table_name,column_name from information_schema.columns
    where table_name in ('payment_version','confirmation') and column_name in ('note','reason','nota','motivo')`)).toEqual([])
  expect(query(`select count(*)::text as total from pg_proc
    where pronamespace = 'public'::regnamespace
      and proname in ('record_payment','correct_payment','respond_to_version')
      and not (proargnames && array['note','reason','nota','motivo'])`)).toEqual([{ total: '3' }])
})

test('AC-001-4/5/6/7/8/10/11/12/13/18/19 invitation lifecycle, limits and purge', () => {
  query(`begin;
  do $test$
  declare
    token text;
    bad_name text;
    link_key uuid;
  begin
    perform set_config('request.jwt.claims', '{"sub":"core-worker","email":"w@example.test","email_verified":true}', true);
    perform public.create_profile('Worker', true, true, '2026-12-07');
    for bad_name in select unnest(array['', E'  \t ', 'Patricia 123', 'Patricia １', 'Patricia ١', 'Patricia@', repeat('a', 41)])
    loop
      begin
        perform public.invite_witness(bad_name);
        raise exception 'invalid display name accepted';
      exception when invalid_parameter_value then null;
      end;
    end loop;
    token := public.invite_witness('Doña Patricia');
    assert length(token) = 64;
    select link_id into strict link_key from private.invitation
      where token_hash = encode(sha256(convert_to(token,'UTF8')), 'hex') and expires_at = now() + interval '7 days';
    begin
      perform public.accept_invitation(token, '2026-12-07');
      raise exception 'self-witnessing accepted';
    exception when insufficient_privilege then null;
    end;
    perform set_config('request.jwt.claims', '{}', true);
    begin
      perform public.accept_invitation(token, '2026-12-07');
      raise exception 'anonymous acceptance allowed';
    exception when insufficient_privilege then null;
    end;
    perform set_config('request.jwt.claims', '{"sub":"core-witness","email":"t@example.test","email_verified":true}', true);
    perform public.create_profile('Witness', true, true, '2026-12-07');
    assert public.accept_invitation(token, '2026-12-07') = link_key;
    assert exists (select from public.link where id = link_key and status = 'active' and accepted_at = now());
    assert exists (select from private.consent where user_id = 'core-witness'
      and consent_type = 'witness_link' and notice_version = '2026-12-07' and created_at = now());
    begin
      perform public.accept_invitation(token, '2026-12-07');
      raise exception 'invitation reused';
    exception when invalid_parameter_value then null;
    end;
    perform public.leave_link(link_key);
    assert exists (select from public.link where id = link_key and status = 'inactive');
    perform set_config('request.jwt.claims', '{"sub":"core-worker","email":"w@example.test","email_verified":true}', true);
    for n in 1..4 loop
      token := public.invite_witness('Sr. Luis');
    end loop;
    perform public.update_profile('Worker', 'en', 'Pacific/Kiritimati');
    begin
      perform public.invite_witness('Sixth');
      raise exception 'invitation quota exceeded';
    exception when sqlstate 'PT429' then null;
    end;
    update private.invitation set expires_at = now() - interval '29 days'
      where used_at is null and link_id in (select id from public.link where worker_id = 'core-worker');
    update private.invitation set expires_at = now() - interval '31 days'
      where token_hash = (select min(token_hash) from private.invitation i join public.link v
        on v.id = i.link_id where used_at is null and v.worker_id = 'core-worker');
    perform set_config('request.jwt.claims', '{"sub":"core-witness","email":"t@example.test","email_verified":true}', true);
    begin
      perform public.accept_invitation(token, '2026-12-07');
      raise exception 'expired invitation accepted';
    exception when invalid_parameter_value then null;
    end;
    assert private.purge_invitations() >= 1;
    assert (select count(*) from public.link where worker_id = 'core-worker' and status = 'invited') = 3;
  end;
  $test$;
  rollback;`)
})

test('AC-002-1/2/3/4/5/7/8/9/10/11/12/13 and AC-003-1/2/3/4/5/6/7/8/9/10/11/12 ledger transitions', () => {
  query(`begin;
  do $test$
  declare
    link_key uuid;
    payment_key uuid;
    amount numeric;
    v1 public.payment_version;
    v2 public.payment_version;
    today date := (now() at time zone 'America/Bogota')::date;
  begin
    insert into public.profile(user_id,name) values ('ledger-worker','Worker'), ('ledger-witness','Witness');
    insert into public.link(worker_id,witness_id,display_name,status,accepted_at)
      values ('ledger-worker','ledger-witness','Witness','active',now()) returning id into link_key;
    perform set_config('request.jwt.claims', '{"sub":"ledger-worker"}', true);
    begin
      perform public.record_payment(link_key, 10000, 'COP', today + 1, 'cash');
      raise exception 'future date accepted';
    exception when invalid_parameter_value then null;
    end;
    begin
      perform public.record_payment(link_key, 10001, 'COP', today, 'cash');
      raise exception 'fractional COP accepted';
    exception when invalid_parameter_value then null;
    end;
    begin
      perform public.record_payment(link_key, 10000, 'EUR', today, 'cash');
      raise exception 'unsupported currency accepted';
    exception when invalid_parameter_value then null;
    end;
    begin
      perform public.record_payment(link_key, 10000, 'COP', today, 'cheque');
      raise exception 'unsupported method accepted';
    exception when invalid_parameter_value then null;
    end;
    for amount in select unnest(array[0, -100, 2000000100, 10000.1, 'NaN'::numeric])
    loop
      begin
        perform public.record_payment(link_key, amount, 'COP', today, 'cash');
        raise exception 'out-of-range amount accepted';
      exception when invalid_parameter_value then null;
      end;
    end loop;
    insert into private.quota_usage (user_id, action, quota_date, used_count)
      values ('ledger-worker', 'payment_version', today, 60);
    begin
      perform public.record_payment(link_key, 10000, 'COP', today, 'cash');
      raise exception 'quota exceeded';
    exception when sqlstate 'PT429' then null;
    end;
    assert (select count(*) from public.payment where link_id = link_key) = 0;
    update private.quota_usage set used_count = 0 where user_id = 'ledger-worker';
    payment_key := public.record_payment(link_key, 10000, 'COP', today, 'cash');
    assert payment_key <> public.record_payment(link_key, 10000, 'COP', today, 'cash');
    select * into strict v1 from public.payment_version where payment_id = payment_key;
    assert v1.number = 1 and v1.author_id = 'worker' and v1.created_at = now();
    assert (select recorded_at from public.payment where id = payment_key) = now();
    assert (select status from public.payment_status where version_id = v1.id) = 'declared';
    begin
      perform public.respond_to_version(v1.id, v1.hash, 'confirm');
      raise exception 'author confirmed as other party';
    exception when insufficient_privilege then null;
    end;
    perform set_config('request.jwt.claims', '{"sub":"ledger-witness"}', true);
    begin
      perform public.record_payment(link_key, 10000, 'COP', today, 'cash');
      raise exception 'non-worker registered a payment';
    exception when insufficient_privilege then null;
    end;
    perform public.respond_to_version(v1.id, v1.hash, 'confirm');
    perform public.respond_to_version(v1.id, v1.hash, 'confirm');
    assert (select count(*) from public.confirmation where version_id = v1.id) = 2;
    assert (select status from public.payment_status where version_id = v1.id) = 'confirmed';
    perform public.correct_payment(payment_key, v1.hash, 20000, 'COP', today, 'cash');
    select * into strict v2 from public.payment_version where payment_id = payment_key and number = 2;
    assert v2.author_id = 'witness';
    assert (select status from public.payment_status where version_id = v1.id) = 'superseded';
    assert (select status from public.payment_status where version_id = v2.id) = 'declared';
    perform set_config('request.jwt.claims', '{"sub":"ledger-worker"}', true);
    begin
      perform public.respond_to_version(v1.id, v1.hash, 'confirm');
      raise exception 'stale version accepted';
    exception when sqlstate 'PT409' then null;
    end;
    perform public.respond_to_version(v2.id, v2.hash, 'confirm');
    assert (select status from public.payment_status where version_id = v2.id) = 'confirmed';
    perform public.correct_payment(payment_key, v2.hash, 30000, 'COP', today, 'cash');
    select * into strict v2 from public.payment_version where payment_id = payment_key and number = 3;
    perform set_config('request.jwt.claims', '{"sub":"ledger-witness"}', true);
    perform public.respond_to_version(v2.id, v2.hash, 'unrecognized');
    assert (select status from public.payment_status where version_id = v2.id) = 'disputed';
    perform public.leave_link(link_key);
    begin
      perform public.correct_payment(payment_key, v2.hash, 40000, 'COP', today, 'cash');
      raise exception 'inactive link allowed correction';
    exception when insufficient_privilege then null;
    end;
    assert exists (select from private.verify_chain(link_key) where status = 'intact' and seq = 4);
    assert exists (select from public.confirmation where version_id = v1.id and seen_hash = v1.hash);
    begin
      update public.payment_version set amount_minor = 100 where id = v1.id;
      raise exception 'owner bypassed append-only trigger';
    exception when insufficient_privilege then null;
    end;
    alter table public.payment_version disable trigger prevent_changes;
    update public.payment_version set amount_minor = 100 where id = v1.id;
    assert exists (select from private.verify_chain(link_key)
      where status = 'broken' and seq = 1 and cardinality(invalid_confirmations) = 2);
  end;
  $test$;
  rollback;`)
})

test('013 AC-13: canonical vectors A, A0, B, C and D', () => {
  const a = '66c9e96803b9941abc62e7a4ace42371b474f1a32f505e841ea7564fafe8f07c'
  const b = '59e2872bdf9760096cb66ed8c5c9c9f0e2cb4aca34d4c61a08b4f95c04b34531'
  for (const [number, reference, prev_hash, expected] of [
    ['1', '4821', 'GENESIS', a],
    ['1', null, 'GENESIS', '50bab1a075bcbf81fed01218b962928c6e8e3a956f6f4ce453a0a9b15edf1d3c'],
    ['2', '4812', a, b],
    ['3', null, b, '22b3eda3217548021fcf254dc32230ae37c6dda2762d3c92b9f10750f147ea89'],
    ['1', 'M7K2', 'GENESIS', 'f827cfa39264656b1fc0536281115607530d240ad4a8130b3315037640fed082'],
  ] as const) {
    const author_id = number === '2' ? 'witness' : 'worker'
    const method = reference === 'M7K2' ? 'transfer' : 'wallet'
    const payment_id = '10000000-0000-4000-8000-00000000000' + (method === 'wallet' ? 3 : 4)
    const canonical = JSON.stringify({
      amount_minor: '10000000', author_id, created_at: '2027-01-09T23:00:00.123456Z',
      currency: 'COP', method, number, paid_on: '2027-01-09', payment_id, prev_hash,
      reference: reference ?? undefined, v: 'constancia/payment_version/' + (reference ? 2 : 1),
    })
    expect(createHash('sha256').update(canonical).digest('hex')).toBe(expected)
    expect(query(`select private.hash_version(row(null, '${payment_id}', null, ${number}, null,
      10000000, 'COP', '2027-01-09', '${method}', 'manual', '${author_id}',
      '2027-01-09 18:00:00.123456-05', '${prev_hash}', null,
      ${reference ? "'"+reference+"'" : 'null'})::public.payment_version) as hash`)).toEqual([{ hash: expected }])
  }
})

test('013 AC-3/4/7/8/9: validation, confirmation and reference-only corrections', () => {
  const versions = query(`begin;
  do $test$
  declare
    l uuid;
    p uuid;
    v public.payment_version;
    control public.payment_version;
    day date := (now() at time zone 'America/Bogota')::date;
    r text;
    m text;
    expected text;
  begin
    insert into public.profile(user_id,name) values ('ref-worker','Worker'), ('ref-client','Client');
    insert into public.link(worker_id,witness_id,display_name,status,accepted_at)
      values ('ref-worker','ref-client','Client','active',now()) returning id into l;
    perform set_config('request.jwt.claims','{"sub":"ref-worker"}',true);
    p := public.record_payment(l,10000,'COP',day,'wallet',reference => '4821');
    v := private.current_version_for_payment(p);
    assert v.reference = '4821' and v.hash = private.hash_version(v);
    assert (select reference from public.payment_status where version_id=v.id) = '4821';
    assert exists(select from public.confirmation where version_id=v.id and seen_hash=v.hash);
    foreach m in array array['wallet','transfer','cash','other'] loop
      expected := case when m in ('wallet','transfer') then 'invalid_reference' else 'reference_not_allowed' end;
      foreach r in array array['ABC','ABCDE','AB-1','12 34','ABCD','ÄB12','ß123','ab1٣','4821X'] loop
        begin
          perform public.record_payment(l,10000,'COP',day,m,reference => r);
          raise exception 'accepted invalid record';
        exception when invalid_parameter_value then assert sqlerrm = expected;
        end;
        begin
          perform public.correct_payment(p,v.hash,10000,'COP',day,m,reference => r);
          raise exception 'accepted invalid correction';
        exception when invalid_parameter_value then assert sqlerrm = expected;
        end;
      end loop;
    end loop;
    assert (select used_count from private.quota_usage where user_id='ref-worker' and action='payment_version') = 1;
    assert (select count(*) from public.payment where link_id=l) = 1;
    assert (select count(*) from public.payment_version where link_id=l) = 1;
    foreach r in array array['ab12','4821X','','ABCD','AB12'] loop
      begin
        insert into public.payment_version(payment_id,link_id,number,amount_minor,currency,paid_on,method,author_id,reference)
          values(p,l,2,10000,'COP',day,case when r='AB12' then 'cash' else 'wallet' end,'worker',r);
        raise exception 'accepted invalid insert';
      exception when check_violation then assert sqlerrm like '%payment_version_reference%';
      end;
    end loop;
    control := v;
    control.reference := null;
    perform set_config('request.jwt.claims','{"sub":"ref-client"}',true);
    begin
      perform public.respond_to_version(v.id,private.hash_version(control),'confirm');
      raise exception 'accepted downgrade';
    exception when sqlstate 'PT409' then assert sqlerrm='payment_changed';
    end;
    assert (select count(*) from public.confirmation where version_id=v.id)=1;
    perform public.respond_to_version(v.id,v.hash,'confirm');
    assert (select count(*) from public.confirmation where version_id=v.id and seen_hash=v.hash)=2;
    foreach r in array array['4812',null,' ab12 ','','   '] loop
      perform public.correct_payment(p,v.hash,10000,'COP',day,'wallet',reference => r);
      assert (select status from public.payment_status where version_id=v.id)='superseded';
      v := private.current_version_for_payment(p);
      assert v.reference is not distinct from nullif(upper(trim(r)),'');
      assert v.author_id='witness' and v.amount_minor=10000 and v.paid_on=day;
      assert (select status from public.payment_status where version_id=v.id)='declared';
      perform set_config('request.jwt.claims','{"sub":"ref-worker"}',true);
      perform public.respond_to_version(v.id,v.hash,'confirm');
      assert (select status from public.payment_status where version_id=v.id)='confirmed';
      p := public.record_payment(l,10000,'COP',day,'transfer',reference => r);
      assert (private.current_version_for_payment(p)).reference is not distinct from v.reference;
      p := v.payment_id;
      perform set_config('request.jwt.claims','{"sub":"ref-client"}',true);
    end loop;
  end;
  $test$;
  select v.amount_minor, v.author_id,
    to_char(v.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as created_at,
    v.currency, v.method, v.number, v.paid_on, v.payment_id, v.prev_hash, v.reference, v.hash
    from public.payment_version v join public.link l on l.id=v.link_id
    where l.worker_id='ref-worker' order by v.seq;
  rollback;`)
  expect(versions).toHaveLength(11)
  for (const row of versions) {
    const { amount_minor, author_id, created_at, currency, method, number,
      paid_on, payment_id, prev_hash, reference } = row
    const canonical = JSON.stringify({
      amount_minor, author_id, created_at, currency, method, number, paid_on, payment_id, prev_hash,
      reference: reference ?? undefined, v: 'constancia/payment_version/' + (reference ? 2 : 1),
    })
    expect(createHash('sha256').update(canonical).digest('hex')).toBe(row.hash)
  }
})
