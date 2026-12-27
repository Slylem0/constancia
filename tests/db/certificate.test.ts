import { createHash } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test } from 'vitest'
import { canonicalize } from '../../src/lib/verifier/integrity'
import { localSettings, query } from './local'

test('006 AC-8: anonymous readers can only access certificates via the verifier RPC', () => {
  const [grants] = query(`
    select has_function_privilege('anon', 'public.verify_certificate(text)', 'EXECUTE') as verify,
      (select bool_or(has_table_privilege('anon', 'public.' || name, 'SELECT'))
       from unnest(array['profile','link','payment','payment_version','confirmation','certificate']) as names(name)) as direct
  `)
  expect(grants).toMatchObject({ verify: 't', direct: 'f' })
})

test('006 AC-7: missing and malformed tokens use the same response', () => {
  expect(query(`select public.verify_certificate('bad') as malformed,
    public.verify_certificate(repeat('a', 42) || 'A') as missing`)).toEqual([
    { malformed: '{"status": "not_found"}', missing: '{"status": "not_found"}' },
  ])
})

test('013 AC-14/15/16/17/20: 005 AC-1–5, AC-7–13, AC-15–17 and 006 AC-5/6/13: selective issuance and lifecycle', () => {
  query(`begin;
  do $test$
  declare
    witness_link uuid;
    payment_key uuid;
    confirmed_payment uuid;
    version_key uuid;
    version_hash text;
    snapshot jsonb;
    enriched jsonb;
    candidate jsonb;
    ending text;
    bytes text;
    digest text;
    issued jsonb;
    revoked jsonb;
    from_day date := (now() at time zone 'America/Bogota')::date;
    to_day date := from_day;
  begin
    insert into public.profile (user_id, name, created_at) values
      ('certificate-worker', 'Worker', now()), ('certificate-witness', 'Witness', now() - interval '29 days');
    insert into public.link(worker_id, witness_id, display_name, status, accepted_at)
      values ('certificate-worker', 'certificate-witness', 'Witness', 'active', now()) returning id into witness_link;
    perform set_config('request.jwt.claims', '{"sub":"certificate-worker"}', true);
    begin
      perform public.prepare_certificate(from_day, to_day, '{}'::uuid[], 7);
      raise exception 'allowed zero selected witnesses';
    exception when invalid_parameter_value then
      assert sqlerrm = 'invalid_certificate_selection';
    end;
    begin
      perform public.prepare_certificate(from_day, (from_day + interval '12 months')::date, array[witness_link], 7);
      raise exception 'allowed more than twelve month buckets';
    exception when invalid_parameter_value then
      assert sqlerrm = 'invalid_certificate_selection';
    end;
    begin
      perform public.prepare_certificate(from_day, to_day, array[witness_link], 7);
      raise exception 'allowed an empty period';
    exception when invalid_parameter_value then
      assert sqlerrm = 'no_confirmed_payments';
    end;
    for n in 1..4 loop
      perform set_config('request.jwt.claims', '{"sub":"certificate-worker"}', true);
      payment_key := public.record_payment(witness_link, case when n = 1 then 77000000 else 100 end,
        case when n = 2 then 'USD' else 'COP' end, from_day, 'wallet', reference => case when n=2 then '1234' else '4821' end);
      if n = 1 then confirmed_payment := payment_key; end if;
      select id, hash into version_key, version_hash from public.payment_version where payment_id = payment_key;
      perform set_config('request.jwt.claims', '{"sub":"certificate-witness"}', true);
      if n <> 3 then
        perform public.respond_to_version(version_key, version_hash, case when n = 4 then 'unrecognized' else 'confirm' end);
      end if;
    end loop;
    begin
      perform public.prepare_certificate(from_day, to_day, array[witness_link], 7);
      raise exception 'allowed another account to issue';
    exception when insufficient_privilege then null;
    end;
    perform set_config('request.jwt.claims', '{"sub":"certificate-worker"}', true);
    snapshot := public.prepare_certificate(from_day, to_day, array[witness_link], 7);
    assert array(select jsonb_object_keys(snapshot) order by 1) = array[
      'declared_count','disputed_count','expires_on','from_date','issued_on','months',
      'to_date','witness_count','witnesses','worker_name'];
    assert array(select jsonb_object_keys(snapshot->'months'->0) order by 1) =
      array['confirmed_count','month','totals_minor'];
    assert snapshot = public.prepare_certificate(from_day,to_day,array[witness_link],7,false);
    enriched := public.prepare_certificate(from_day,to_day,array[witness_link],7,true);
    assert enriched - 'references' = snapshot;
    assert enriched->'references' = jsonb_build_array(
      jsonb_build_object('amount_minor','100','currency','USD','paid_on',from_day,'reference','1234'),
      jsonb_build_object('amount_minor','77000000','currency','COP','paid_on',from_day,'reference','4821'));
    foreach candidate in array array[snapshot, enriched, enriched #- '{references,0}',
      jsonb_set(enriched,'{references}',jsonb_build_array(enriched#>'{references,1}',enriched#>'{references,0}')),
      jsonb_set(enriched,'{references}',(enriched->'references') || (enriched->'references'))] loop
      bytes := private.certificate_jcs(candidate);
      begin
        perform public.issue_certificate(from_day,to_day,array[witness_link],7,bytes,
          encode(sha256(convert_to(bytes,'UTF8')),'hex'),candidate <> enriched);
        raise exception 'accepted mismatched list';
      exception when invalid_parameter_value then assert sqlerrm='certificate_content_mismatch';
      end;
    end loop;
    assert not exists(select from public.certificate where worker_id='certificate-worker');
    assert snapshot->'months'->0->'totals_minor' = '{"COP":"77000000","USD":"100"}';
    assert snapshot->>'declared_count' = '1' and snapshot->>'disputed_count' = '1';
    assert snapshot->'witnesses'->0->>'new_account' = 'true';
    assert snapshot::text !~ 'certificate-worker|certificate-witness|@|payment_id';
    update public.profile set created_at = now() - interval '30 days' where user_id = 'certificate-witness';
    assert public.prepare_certificate(from_day, to_day, array[witness_link], 7)->'witnesses'->0->>'new_account' = 'false';
    update public.profile set created_at = now() - interval '29 days' where user_id = 'certificate-witness';
    bytes := private.certificate_jcs(snapshot);
    digest := encode(sha256(convert_to(bytes, 'UTF8')), 'hex');
    begin
      perform public.issue_certificate(from_day, to_day, array[witness_link], 7, bytes, repeat('0',64));
      raise exception 'accepted a mismatched digest';
    exception when invalid_parameter_value then assert sqlerrm = 'certificate_content_mismatch';
    end;
    begin
      perform public.issue_certificate(from_day, to_day, array[witness_link], 7, ' ' || bytes,
        encode(sha256(convert_to(' ' || bytes, 'UTF8')), 'hex'));
      raise exception 'accepted noncanonical bytes';
    exception when invalid_parameter_value then assert sqlerrm = 'certificate_content_mismatch';
    end;
    begin
      perform public.issue_certificate(from_day, to_day, array[witness_link], 7, '{}',
        encode(sha256(convert_to('{}', 'UTF8')), 'hex'));
      raise exception 'accepted mismatched aggregates';
    exception when invalid_parameter_value then assert sqlerrm = 'certificate_content_mismatch';
    end;
    issued := public.issue_certificate(from_day, to_day, array[witness_link], 7, bytes, digest);
    assert issued->>'token' ~ '^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$';
    assert exists (select from public.certificate where token_hash = encode(sha256(convert_to(issued->>'token','UTF8')),'hex'));
    assert public.verify_certificate(issued->>'token')->>'chain_intact' = 'true';
    begin
      update public.certificate set content = null, withdrawn_at = now() where id = (issued->>'id')::uuid;
      raise exception 'allowed direct purge';
    exception when insufficient_privilege then null;
    end;
    foreach ending in array array[null,'9999'] loop
      begin
        alter table public.payment_version disable trigger prevent_changes;
        update public.payment_version set reference=ending where payment_id=confirmed_payment;
        assert exists(select from private.verify_chain(witness_link)
          where status='broken' and seq=1 and cardinality(invalid_confirmations)=2);
        assert public.verify_certificate(issued->>'token')->>'chain_intact'='false';
        raise exception 'undo tamper';
      exception when raise_exception then assert sqlerrm='undo tamper';
      end;
    end loop;
    update public.link set last_hash = 'broken' where id = witness_link;
    assert public.verify_certificate(issued->>'token')->>'chain_intact' = 'false';
    update public.link set last_hash = version_hash where id = witness_link;
    revoked := public.issue_certificate(from_day, to_day, array[witness_link], 7, bytes, digest);
    perform public.issue_certificate(from_day, to_day, array[witness_link], 7, bytes, digest);
    -- Insert an expired fixture using a fresh token hash because issued dates are immutable.
    insert into public.certificate (worker_id, token_hash, content, digest, issued_at, expires_at)
      values ('certificate-worker', encode(sha256(convert_to(repeat('b',42)||'A','UTF8')),'hex'),
        bytes, digest, now()-interval '8 days', now()-interval '1 day');
    assert public.verify_certificate(repeat('b',42)||'A') - 'date' = '{"status":"expired"}';
    insert into public.certificate (worker_id, token_hash, content, digest, issued_at, expires_at)
      values ('certificate-worker', encode(sha256(convert_to(repeat('c',42)||'A','UTF8')),'hex'),
        bytes, digest, now(), now()+interval '7 days');
    assert public.verify_certificate(repeat('c',42)||'A')->>'chain_intact' = 'false';

    for n in 1..2 loop
      perform public.issue_certificate(from_day, to_day, array[witness_link], 7, bytes, digest);
    end loop;
    begin
      perform public.issue_certificate(from_day, to_day, array[witness_link], 7, bytes, digest);
      raise exception 'allowed sixth certificate';
    exception when sqlstate 'PT429' then assert sqlerrm = 'certificate_daily_limit';
    end;
    select hash into version_hash from public.payment_version where payment_id = confirmed_payment;
    version_key := public.correct_payment(confirmed_payment, version_hash, 80000000, 'COP', from_day, 'cash');
    select hash into version_hash from public.payment_version where id = version_key;
    perform set_config('request.jwt.claims', '{"sub":"certificate-witness"}', true);
    perform public.respond_to_version(version_key, version_hash, 'confirm');
    perform set_config('request.jwt.claims', '{"sub":"certificate-worker"}', true);
    perform public.record_payment(witness_link, 100, 'COP', from_day, 'cash');
    assert jsonb_array_length(public.prepare_certificate(from_day,to_day,array[witness_link],7,true)->'references') = 1;
    assert public.verify_certificate(issued->>'token')->>'content' = bytes;
    assert public.verify_certificate(issued->>'token')->>'digest' = digest;
    perform set_config('request.jwt.claims', '{"sub":"certificate-witness"}', true);
    begin
      perform public.revoke_certificate((revoked->>'id')::uuid);
      raise exception 'allowed another account to revoke';
    exception when insufficient_privilege then null;
    end;
    assert public.list_certificates() = '[]';
    perform set_config('request.jwt.claims', '{"sub":"certificate-worker"}', true);
    perform public.revoke_certificate((revoked->>'id')::uuid);
    assert public.verify_certificate(revoked->>'token') - 'date' = '{"status":"revoked"}';
    assert jsonb_array_length(public.list_certificates()) = 7;
    assert public.list_certificates()::text !~ 'token|certificate-worker';
    perform private.withdraw_account_certificates('certificate-witness');
    assert public.verify_certificate(issued->>'token') - 'date' = '{"status":"withdrawn"}';
    assert public.verify_certificate(revoked->>'token') - 'date' = '{"status":"revoked"}';
    assert exists (select from jsonb_array_elements(public.list_certificates()) item
      where item->>'id' = issued->>'id' and item->>'from_date' = from_day::text
        and item->>'witness_withdrawal' = 'true' and item->'witnesses' = 'null');
    assert exists (select from public.certificate where id = (revoked->>'id')::uuid and content is null);
    snapshot := public.prepare_certificate(from_day, to_day, array[witness_link], 7);
    assert snapshot->'witnesses'->0 = jsonb_build_object('closed_on', to_char(now() at time zone 'UTC','YYYY-MM-DD'));
    assert snapshot->>'declared_count' = '2';
  end;
  $test$;
  rollback;`)
})


test('006 AC-7/8: the anonymous Data API enforces the certificate read boundary', async () => {
  const anon = createClient(localSettings().endpoint, 'hpk_v1.local')
  for (const table of ['profile', 'link', 'payment', 'payment_version', 'confirmation', 'certificate']) {
    const { data, error } = await anon.from(table).select('*')
    if (error) expect(error.code).toBe('42501')
    else expect(data).toEqual([])
  }
  const response = await anon.rpc('verify_certificate', { token: 'not a token' })
  expect(response.error).toBeNull()
  expect(response.data).toEqual({ status: 'not_found' })
})

test('005 AC-1/9/12: SQL and TypeScript agree on a non-ASCII JCS vector', () => {
  const payload = { worker_name: 'Doña Patricia Núñez', witnesses: [{ display_name: 'Zoë', new_account: 'false' }], declared_count: '0' }
  const jcs = '{"declared_count":"0","witnesses":[{"display_name":"Zoë","new_account":"false"}],"worker_name":"Doña Patricia Núñez"}'
  expect(canonicalize(payload)).toBe(jcs)
  const expected = createHash('sha256').update(jcs).digest('hex')
  expect(query(`select encode(sha256(convert_to(private.certificate_jcs(
    $vector$${JSON.stringify(payload)}$vector$::jsonb), 'UTF8')), 'hex') as digest`)).toEqual([{ digest: expected }])
})

test('013 AC-18: SQL canonical certificate bytes with and without references', () => {
  const vector = '{"declared_count":"0","disputed_count":"0","expires_on":"2027-02-08","from_date":"2026-12-01","issued_on":"2027-01-09","months":[{"confirmed_count":"2","month":"2026-12","totals_minor":{"COP":"20000000"}},{"confirmed_count":"1","month":"2027-01","totals_minor":{"COP":"10000000"}}],"references":[{"amount_minor":"10000000","currency":"COP","paid_on":"2026-12-05","reference":"4821"},{"amount_minor":"10000000","currency":"COP","paid_on":"2027-01-09","reference":"M7K2"}],"to_date":"2027-01-09","witness_count":"1","witnesses":[{"display_name":"Margaret Collins","new_account":"false","signed_up_on":"2026-11-02"}],"worker_name":"Emily Carter"}'
  const { references, ...legacy } = JSON.parse(vector)
  expect(references).toHaveLength(2)
  expect(query(`select canonical, encode(sha256(convert_to(canonical,'UTF8')),'hex') as digest
    from (select private.certificate_jcs(value) canonical
      from jsonb_array_elements('[${vector},${JSON.stringify(legacy)}]'::jsonb)) vectors`)).toEqual([
    { canonical: vector, digest: '361a65b4f2de23430098a112c11b19dbb0912ba176ad511fc60d0097a8b8ad13' },
    { canonical: JSON.stringify(legacy), digest: '0a6cac77e68176bf5a250b6f16b19c851ee42d062cc15685072c57e5ac713d99' },
  ])
})
