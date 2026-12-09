create function private.is_pilot_demo_address(email text) returns boolean
language sql stable set search_path = '' as $$
  select email ~* '^[^@]+[+]constancia-demo@[^@]+$' or exists (
    select from private.pilot_demo_seed seed
    join auth."user" u on u.id = any(seed.accounts)
    where seed.singleton and lower(u.email) = lower(is_pilot_demo_address.email)
  )
$$;

revoke execute on function private.is_pilot_demo_address(text) from public, anon, authenticated, service_role;

create or replace function private.seed_pilot_demo(emails text[]) returns jsonb
language plpgsql set search_path = '' as $$
declare
  accounts text[];
  worker text;
  witness text;
  seed private.pilot_demo_seed;
  link_key uuid;
  payment_key uuid;
  version_row public.payment_version;
  issued jsonb;
  snapshot text;
  previous_claims text := current_setting('request.jwt.claims', true);
  position int;
begin
  perform pg_advisory_xact_lock(hashtext('constancia/pilot-demo-seed'));
  if exists (select from unnest(emails) as input(email)
    where private.is_pilot_demo_address(input.email) is not true) then
    raise invalid_parameter_value using message = 'demo_seed_requires_reserved_addresses';
  end if;
  select array_agg(u.id order by input.ordinality) into accounts
    from unnest(emails) with ordinality input(email, ordinality)
    join auth."user" u on lower(u.email) = lower(input.email) and u."emailVerified";
  if cardinality(emails) is distinct from 3 or cardinality(accounts) is distinct from 3
    or (select count(distinct id) from unnest(accounts) as ids(id)) <> 3 then
    raise invalid_parameter_value using message = 'demo_accounts_must_be_verified';
  end if;
  worker := accounts[1];
  select * into seed from private.pilot_demo_seed where singleton;
  if found and seed.accounts is distinct from accounts then
    raise invalid_parameter_value using message = 'demo_seed_accounts_changed';
  end if;

  insert into public.profile (user_id, name, demo)
    select id, label, true from unnest(accounts, array['Demo Worker','Demo Witness Alba','Demo Witness Luz']) users(id, label)
    on conflict (user_id) do nothing;
  if (select count(*) from public.profile where user_id = any(accounts)
    and demo and certificate_closed_at is null) <> 3 then
    raise insufficient_privilege using message = 'demo_seed_requires_demo_profiles';
  end if;
  if seed.certificate_id is not null and exists (
    select from public.certificate c where c.id = seed.certificate_id
      and private.certificate_status(c) = 'active'
  ) then
    return jsonb_build_object('id', seed.certificate_id, 'token', seed.token);
  end if;

  if seed.certificate_id is null then
    seed.links := '{}'::uuid[];
    seed.to_date := (now() at time zone 'America/Bogota')::date;
    seed.from_date := seed.to_date - 60;
    for position in 2..3 loop
      witness := accounts[position];
      insert into public.link (worker_id, witness_id, display_name, status, accepted_at)
        values (worker, witness, case position when 2 then 'Demo household Alba' else 'Demo household Luz' end,
          'active', now())
        returning id into link_key;
      seed.links := array_append(seed.links, link_key);

      for payment_number in 1..3 loop
        perform set_config('request.jwt.claims', jsonb_build_object('sub', worker)::text, true);
        payment_key := public.record_payment(link_key, 9000000 + position * 500000, 'COP',
          seed.to_date - (payment_number - 1) * 25, 'transfer');
        version_row := private.current_version_for_payment(payment_key);
        if position = 2 and payment_number = 2 then
          perform public.correct_payment(payment_key, version_row.hash, 11000000, 'COP', version_row.paid_on, 'transfer');
          version_row := private.current_version_for_payment(payment_key);
        end if;
        perform set_config('request.jwt.claims', jsonb_build_object('sub', witness)::text, true);
        perform public.respond_to_version(version_row.id, version_row.hash,
          case when position = 3 and payment_number = 3 then 'unrecognized' else 'confirm' end);
      end loop;
    end loop;
  end if;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', worker)::text, true);
  snapshot := private.certificate_jcs(public.prepare_certificate(seed.from_date, seed.to_date, seed.links, 90));
  issued := public.issue_certificate(seed.from_date, seed.to_date, seed.links, 90,
    snapshot, encode(sha256(convert_to(snapshot, 'UTF8')), 'hex'));
  insert into private.pilot_demo_seed (accounts, links, from_date, to_date, certificate_id, token)
    values (accounts, seed.links, seed.from_date, seed.to_date, (issued->>'id')::uuid, issued->>'token')
    on conflict (singleton) do update set certificate_id = excluded.certificate_id, token = excluded.token;
  perform set_config('request.jwt.claims', coalesce(previous_claims, ''), true);
  return issued;
end;
$$;


create or replace function public.confirmacion_abierta(version_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  event_time timestamptz := clock_timestamp();
  worker text;
begin
  if event_time >= timestamptz '2027-03-01 00:00 America/Bogota' then
    return;
  end if;
  select l.worker_id into worker
    from public.payment_version v join public.link l on l.id = v.link_id
    where v.id = version_id and l.witness_id = actor and l.status = 'active'
      and l.witness_closed_at is null;
  if not found then
    return;
  end if;
  -- Requests without consent must never acquire row locks.
  if not exists (select from public.profile
    where user_id = actor and medicion_investigacion and not demo and certificate_closed_at is null) then
    return;
  end if;
  -- Lock both profiles in the same order as certificate issuance so a
  -- concurrent closure cannot finish before this event has been purged.
  perform from public.profile
    where user_id in (actor, worker) order by user_id for share;
  if not exists (select from public.profile
    where user_id = actor and medicion_investigacion and not demo and certificate_closed_at is null)
    or not exists (select from public.profile where user_id = worker and certificate_closed_at is null) then
    return;
  end if;
  -- Serialize the rolling-window check without locking a payment version.
  perform pg_advisory_xact_lock(hashtextextended('constancia/pilot-opening/' || version_id::text, 0));
  event_time := clock_timestamp();
  if event_time >= timestamptz '2027-03-01 00:00 America/Bogota' or exists (
    select from private.pilot_event e where e.version_id = confirmacion_abierta.version_id
      and e.opened_at > event_time - interval '60 seconds'
  ) then
    return;
  end if;
  insert into private.pilot_event values ('confirmacion_abierta', version_id, event_time) on conflict do nothing;
end;
$$;

create function private.purge_pilot_events(as_of timestamptz) returns void
language sql set search_path = '' as $$
  delete from private.pilot_event where as_of >= timestamptz '2027-03-01 00:00 America/Bogota'
$$;

revoke execute on function private.purge_pilot_events(timestamptz) from public, anon, authenticated, service_role;

create or replace function public.heartbeat() returns timestamptz
language plpgsql security definer set search_path = '' as $$
begin
  perform private.purge_invitations();
  perform private.purge_pilot_events(now());
  return now();
end;
$$;
