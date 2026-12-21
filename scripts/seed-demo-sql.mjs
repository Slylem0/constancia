// Run in one database session without installing a permanent privileged RPC.
export const seedSql = `
create function pg_temp.seed_sample(emails text[]) returns text
language plpgsql set search_path = '' as $seed$
declare
  ids text[];
  labels constant text[] := array['Demo Marisol', 'Demo Alba', 'Demo Doña Luz'];
  first_day constant date := '2026-06-01';
  last_day constant date := '2026-11-30';
  dates constant date[] := array[
    '2026-06-05','2026-06-15','2026-06-25',
    '2026-07-04','2026-07-11','2026-07-18','2026-07-25',
    '2026-08-05','2026-08-15','2026-08-25',
    '2026-09-05','2026-09-15','2026-09-25',
    '2026-10-04','2026-10-11','2026-10-18','2026-10-25',
    '2026-11-05','2026-11-15','2026-11-25']::date[];
  fixture private.pilot_demo_seed;
  client int;
  link_key uuid;
  payment_key uuid;
  version_row public.payment_version;
  snapshot text;
  issued jsonb;
  previous_claims text := current_setting('request.jwt.claims', true);
begin
  perform pg_advisory_xact_lock(hashtext('constancia/pilot-demo-seed'));
  select * into fixture from private.pilot_demo_seed where singleton for update;
  select array_agg(u.id order by e.ordinality) into ids
    from unnest(emails) with ordinality e(address, ordinality)
    join auth."user" u on lower(u.email) = e.address and u."emailVerified"
    where private.is_pilot_demo_address(e.address);
  if cardinality(emails) is distinct from 3 or cardinality(ids) is distinct from 3
    or (select count(distinct id) from unnest(ids) x(id)) <> 3
    or (fixture.accounts is not null and fixture.accounts <> ids)
    or exists(select from public.profile where user_id = any(ids) and (not demo or certificate_closed_at is not null)) then
    raise insufficient_privilege using message = 'demo_profiles_required';
  end if;

  -- The legacy period spans 61 days, so it can never match this six-month range.
  if fixture.from_date = first_day and fixture.to_date = last_day then
    if exists(select from public.certificate c where c.id = fixture.certificate_id
      and private.certificate_status(c) = 'active') then
      return fixture.token;
    end if;
  else
    insert into public.profile(user_id, name, demo)
      select id, label, true from unnest(ids, labels) users(id, label)
      on conflict(user_id) do update set name = excluded.name
        where profile.demo and profile.certificate_closed_at is null;
    if (select count(*) from public.profile where user_id = any(ids) and demo and certificate_closed_at is null) <> 3 then
      raise insufficient_privilege using message = 'demo_profiles_required';
    end if;

    -- Keep legacy chains intact even when their payment dates overlap the new period.
    fixture.links := array[]::uuid[];
    for i in 2..3 loop
      insert into public.link(worker_id, witness_id, display_name, status, accepted_at)
        values(ids[1], ids[i], labels[i], 'active', now()) returning id into link_key;
      fixture.links := array_append(fixture.links, link_key);
    end loop;
    for i in 1..cardinality(dates) loop
      client := 2 + (i - 1) % 2;
      perform set_config('request.jwt.claims', jsonb_build_object('sub', ids[1])::text, true);
      payment_key := public.record_payment(fixture.links[client - 1],
        case when i = 2 then 11000000 else 10000000 end, 'COP', dates[i], 'transfer');
      version_row := private.current_version_for_payment(payment_key);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', ids[client])::text, true);
      if i = 2 then
        perform public.correct_payment(payment_key, version_row.hash, 10000000, 'COP', dates[i], 'transfer');
        version_row := private.current_version_for_payment(payment_key);
        perform set_config('request.jwt.claims', jsonb_build_object('sub', ids[1])::text, true);
      end if;
      perform public.respond_to_version(version_row.id, version_row.hash, 'confirm');
    end loop;
  end if;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', ids[1])::text, true);
  snapshot := private.certificate_jcs(public.prepare_certificate(first_day, last_day, fixture.links, 90));
  issued := public.issue_certificate(first_day, last_day, fixture.links, 90,
    snapshot, encode(sha256(convert_to(snapshot, 'UTF8')), 'hex'));
  insert into private.pilot_demo_seed(accounts, links, from_date, to_date, certificate_id, token)
    values(ids, fixture.links, first_day, last_day, (issued->>'id')::uuid, issued->>'token')
    on conflict(singleton) do update set links = excluded.links, from_date = excluded.from_date,
      to_date = excluded.to_date, certificate_id = excluded.certificate_id, token = excluded.token;
  perform set_config('request.jwt.claims', coalesce(previous_claims, ''), true);
  return issued->>'token';
end;
$seed$;`
