import { expect, it } from 'vitest'
import { query } from './local'

it('AC-2/3/5/13/16/23 restricts letter writes, reviews, quota and erasure to their intended paths', () => {
  expect(query(`select
    not has_table_privilege('anon', 'public.letter', 'SELECT') as anonymous_denied,
    has_table_privilege('authenticated', 'public.letter', 'SELECT') as owner_read,
    not has_table_privilege('authenticated', 'public.letter', 'INSERT') as browser_write_denied,
    not has_table_privilege('service_role', 'public.letter', 'DELETE') as service_delete_denied,
    not has_function_privilege('authenticated', 'public.consume_letter_quota(uuid,text)', 'EXECUTE') as quota_denied,
    not has_function_privilege('authenticated', 'private.erase_certificate_letters(uuid)', 'EXECUTE') as purge_denied,
    (select relrowsecurity from pg_class where oid = 'public.letter'::regclass) as rls`))
    .toEqual([{ anonymous_denied: 't', owner_read: 't', browser_write_denied: 't',
      service_delete_denied: 't', quota_denied: 't', purge_denied: 't', rls: 't' }])
})

it('AC-3/4/5/6/13/16/21/23 binds letters, enforces limits, and erases drafts and reviews at withdrawal', () => {
  query(`begin;
  do $test$
  declare
    cert uuid;
    second_cert uuid;
    letter_id uuid;
    witness_link uuid;
    reviewed timestamptz;
    draft jsonb;
    letter_digest text := repeat('a', 64);
    bogota_day date := (clock_timestamp() at time zone 'America/Bogota')::date;
    utc_day date := (clock_timestamp() at time zone 'UTC')::date;
  begin
    insert into public.profile (user_id, name, time_zone) values
      ('letter-worker', 'Letter Unique Worker', 'Pacific/Auckland'),
      ('letter-witness', 'Letter Unique Witness', 'America/Bogota');
    insert into public.certificate (worker_id, token_hash, content, digest, expires_at)
      values ('letter-worker', 'letter-test-hash', '{}', letter_digest, now() + interval '1 hour') returning id into cert;
    insert into public.certificate (worker_id, token_hash, content, digest, expires_at)
      values ('letter-worker', 'letter-test-revoked-hash', '{}', letter_digest, now() + interval '1 hour') returning id into second_cert;
    insert into public.link (worker_id, witness_id, display_name, status, accepted_at)
      values ('letter-worker', 'letter-witness', 'Letter Unique Witness', 'active', now()) returning id into witness_link;
    insert into private.certificate_link (certificate_id, link_id) values (cert, witness_link);
    draft := jsonb_build_object('constancia_id', cert, 'constancia_digest', letter_digest, 'language', 'en',
      'purpose', 'rent', 'origin', 'template', 'input_tokens', 0, 'output_tokens', 0, 'final_text',
      'Letter Unique Worker and Letter Unique Witness', 'notice', 'disabled');
    begin
      perform public.store_letter('letter-worker', false, draft || jsonb_build_object('constancia_digest', repeat('b',64)));
      raise exception 'accepted incorrect digest';
    exception when check_violation then assert sqlerrm = 'letter_digest_mismatch'; end;
    letter_id := (public.store_letter('letter-worker', false, draft)->>'id')::uuid;
    assert (public.store_letter('letter-worker', false, draft)->>'id')::uuid = letter_id;
    begin
      update public.letter set final_text = 'changed' where id = letter_id;
      raise exception 'allowed update';
    exception when insufficient_privilege then null; end;
    begin
      delete from public.letter where id = letter_id;
      raise exception 'allowed delete';
    exception when insufficient_privilege then null; end;

    perform set_config('request.jwt.claims', '{"sub":"letter-witness"}', true);
    assert public.find_letter(cert, 'en', 'rent') is null;
    begin
      perform public.review_letter(letter_id);
      raise exception 'allowed third-party review';
    exception when sqlstate 'PT404' then null; end;
    perform set_config('request.jwt.claims', '{"sub":"letter-worker"}', true);
    reviewed := public.review_letter(letter_id);
    assert reviewed = public.review_letter(letter_id);
    assert public.find_letter(cert, 'en', 'rent')->>'reviewed_at' is not null;

    begin
      perform public.consume_letter_quota(cert, 'letter-witness');
      raise exception 'allowed third-party quota request';
    exception when sqlstate 'PT404' then null; end;
    insert into private.quota_usage values ('*', 'letter', utc_day, 99)
      on conflict (user_id, action, quota_date) do update set used_count = 99;
    assert public.consume_letter_quota(cert, 'letter-worker');
    assert not public.consume_letter_quota(cert, 'letter-worker');
    assert (select used_count from private.quota_usage where user_id = 'letter-worker' and action = 'letter'
      and quota_date = bogota_day) = 1;
    update private.quota_usage set used_count = 0 where user_id = '*' and action = 'letter' and quota_date = utc_day;
    assert public.consume_letter_quota(cert, 'letter-worker');
    assert public.consume_letter_quota(cert, 'letter-worker');
    update public.profile set time_zone = 'Pacific/Honolulu' where user_id = 'letter-worker';
    assert not public.consume_letter_quota(cert, 'letter-worker');
    assert (select count(*) from private.quota_usage where user_id = 'letter-worker' and action = 'letter') = 1;

    for n in 2..20 loop
      perform public.store_letter('letter-worker', true, draft);
    end loop;
    assert public.store_letter('letter-worker', false, draft)->>'id' is not null;
    begin
      perform public.store_letter('letter-worker', true, draft);
      raise exception 'allowed the twenty-first letter';
    exception when sqlstate 'PT429' then
      assert sqlerrm = 'letter_row_daily_limit';
    end;
    assert (select count(*) from public.letter where constancia_id = cert) = 20;
    -- Simulate the next quota day before checking erasure of the revoked certificate.
    update private.quota_usage set quota_date = bogota_day - 1 where user_id = 'letter-worker' and action = 'letter_row';

    perform public.store_letter('letter-worker', false, draft || jsonb_build_object('constancia_id', second_cert));
    perform public.revoke_certificate(second_cert);
    assert public.find_letter(second_cert, 'en', 'rent') is not null;
    begin
      perform public.consume_letter_quota(second_cert, 'letter-worker');
      raise exception 'allowed quota on revoked certificate';
    exception when sqlstate 'PT409' then null; end;
    perform private.withdraw_account_certificates('letter-witness');
    assert not exists(select from public.letter where constancia_id = cert);
    assert exists(select from public.letter where constancia_id = second_cert);
    perform private.withdraw_account_certificates('letter-worker');
    assert not exists(select from public.letter where constancia_id in (cert, second_cert));
    assert not exists(select from private.letter_review where letter_review.reviewed_at = reviewed);
    assert not exists(select from public.letter l where to_jsonb(l)::text like '%Letter Unique%');
  end;
  $test$;
  rollback;`)
})
