create table private.pilot_demo_seed (
  singleton boolean primary key default true check (singleton),
  accounts text[] not null,
  links uuid[] not null,
  from_date date not null,
  to_date date not null,
  certificate_id uuid not null references public.certificate(id),
  token text not null
);
alter table private.pilot_demo_seed enable row level security;
revoke all on private.pilot_demo_seed from public, anon, authenticated, service_role;

create function private.seed_pilot_demo(emails text[]) returns jsonb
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

revoke execute on function private.seed_pilot_demo(text[]) from public, anon, authenticated, service_role;
