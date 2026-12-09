create function private.require_user() returns text
language plpgsql stable set search_path = '' as $$
declare
  actor text := auth.uid();
begin
  if nullif(actor, '') is null then
    raise insufficient_privilege using message = 'sign_in_required';
  end if;
  return actor;
end;
$$;

create function private.validate_profile(name text, locale text, time_zone text) returns void
language plpgsql stable set search_path = '' as $$
begin
  if name is null or char_length(btrim(name)) not between 1 and 80 then
    raise invalid_parameter_value using message = 'invalid_profile_name';
  end if;
  if locale is null or locale not in ('en', 'es-CO') then
    raise invalid_parameter_value using message = 'invalid_locale';
  end if;
  if time_zone like 'posix/%' or time_zone like 'right/%' or not exists (
    select from pg_timezone_names z where z.name = time_zone
  ) then
    raise invalid_parameter_value using message = 'invalid_timezone';
  end if;
end;
$$;

create function private.validate_notice(notice_version text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if notice_version is null or notice_version !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise invalid_parameter_value using message = 'invalid_notice_version';
  end if;
end;
$$;

create function public.create_profile(
  name text, data_consent boolean, is_adult boolean, notice_version text,
  locale text default 'en', time_zone text default 'America/Bogota'
) returns public.profile
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  profile_row public.profile;
begin
  if data_consent is distinct from true then
    raise invalid_parameter_value using message = 'consent_required';
  end if;
  if is_adult is distinct from true then
    raise invalid_parameter_value using message = 'adult_required';
  end if;
  perform private.validate_profile(name, locale, time_zone);
  perform private.validate_notice(notice_version);

  insert into public.profile (user_id, name, locale, time_zone)
    values (actor, btrim(name), locale, time_zone)
    on conflict (user_id) do nothing returning * into profile_row;
  if not found then
    raise sqlstate 'PT409' using message = 'profile_exists';
  end if;
  insert into private.consent (user_id, consent_type, notice_version)
    values (actor, 'signup', notice_version);
  return profile_row;
end;
$$;

create function public.my_profile() returns setof public.profile
language sql stable security definer set search_path = '' as $$
  select * from public.profile where user_id = (select auth.uid())
$$;

create function public.update_profile(name text, locale text, time_zone text)
returns public.profile
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  profile_row public.profile;
begin
  perform private.validate_profile(name, locale, time_zone);
  update public.profile p set name = btrim(update_profile.name),
    locale = update_profile.locale, time_zone = update_profile.time_zone
    where p.user_id = actor returning * into profile_row;
  if not found then
    raise insufficient_privilege using message = 'profile_required';
  end if;
  return profile_row;
end;
$$;

create function private.consume_quota(actor text, action text, quota_day date, cap int)
returns boolean
language sql volatile set search_path = '' as $$
  with consumed as (
    insert into private.quota_usage as quota (user_id, action, quota_date, used_count)
      values (actor, action, quota_day, 1)
      on conflict (user_id, action, quota_date) do update
        set used_count = quota.used_count + 1 where quota.used_count < cap
      returning used_count
  )
  select exists (select from consumed)
$$;

create function private.hash_token(token text) returns text
language sql immutable strict set search_path = '' as $$
  select encode(sha256(convert_to(token, 'UTF8')), 'hex')
$$;

create function public.invite_witness(display_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  zone text;
  token text;
  link_row uuid;
begin
  if display_name is null or char_length(btrim(display_name)) not between 1 and 40
    or display_name ~ '[[:digit:]@]' then
    raise invalid_parameter_value using message = 'invalid_witness_name';
  end if;

  -- Serialize invitations per worker, including the non-inactive link limit.
  select time_zone into zone from public.profile where user_id = actor for update;
  if not found then
    raise insufficient_privilege using message = 'profile_required';
  end if;
  if not private.consume_quota(actor, 'invitation', (now() at time zone zone)::date, 5) then
    raise sqlstate 'PT429' using message = 'invitation_daily_limit';
  end if;
  if (select count(*) from public.link v where v.worker_id = actor and
    (v.status = 'active' or (v.status = 'invited' and exists (
      select from private.invitation i where i.link_id = v.id and i.expires_at > now()
    )))) >= 10 then
    raise sqlstate 'PT429' using message = 'invitation_link_limit';
  end if;

  token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.link (worker_id, display_name)
    values (actor, btrim(display_name)) returning id into link_row;
  insert into private.invitation (token_hash, link_id, expires_at)
    values (private.hash_token(token), link_row, now() + interval '7 days');
  return token;
end;
$$;

create function private.validate_invitee(worker text) returns void
language plpgsql stable set search_path = '' as $$
declare
  actor text := private.require_user();
  email_claim text := auth.email();
begin
  if actor = worker or exists (
    select from auth."user" u where u.id = worker and lower(u.email) = lower(email_claim)
  ) then
    raise insufficient_privilege using message = 'self_witness';
  end if;
  -- Auth user data supplies verification when the gateway JWT omits the claim.
  if nullif(email_claim, '') is null or not (
    coalesce(auth.jwt()->>'email_verified' = 'true', false) or exists (
      select from auth."user" u where u.id = actor and u."emailVerified"
        and lower(u.email) = lower(email_claim)
    )
  ) then
    raise insufficient_privilege using message = 'verified_email_required';
  end if;
end;
$$;

create function public.preview_invitation(token text)
returns table (worker_name text, display_name text, expires_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  worker text;
begin
  perform private.require_user();
  select v.worker_id into worker
    from private.invitation i join public.link v on v.id = i.link_id
    where i.token_hash = private.hash_token(token) and i.used_at is null
      and i.expires_at > now() and v.status = 'invited';
  if not found then
    raise invalid_parameter_value using message = 'invalid_invitation';
  end if;
  perform private.validate_invitee(worker);
  return query
    select p.name, v.display_name, i.expires_at
    from private.invitation i join public.link v on v.id = i.link_id
    join public.profile p on p.user_id = v.worker_id
    where i.token_hash = private.hash_token(token);
end;
$$;

create function public.accept_invitation(token text, notice_version text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  hashed_token text := private.hash_token(token);
  link_row public.link;
begin
  perform private.validate_notice(notice_version);
  select v.* into link_row from public.link v join private.invitation i on i.link_id = v.id
    where i.token_hash = hashed_token and v.status = 'invited' for update of v;
  if not found or not exists (
    select from private.invitation i where i.token_hash = hashed_token
      and i.used_at is null and i.expires_at > now()
  ) then
    raise invalid_parameter_value using message = 'invalid_invitation';
  end if;
  perform private.validate_invitee(link_row.worker_id);
  if not exists (select from public.profile where user_id = actor) then
    raise insufficient_privilege using message = 'profile_required';
  end if;
  update public.link set witness_id = actor, status = 'active', accepted_at = now()
    where id = link_row.id;
  update private.invitation set used_at = now() where token_hash = hashed_token;
  insert into private.consent (user_id, consent_type, notice_version, link_id)
    values (actor, 'witness_link', notice_version, link_row.id);
  return link_row.id;
end;
$$;

create function public.leave_link(link_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
begin
  update public.link set status = 'inactive'
    where id = link_id and witness_id = actor and status = 'active';
  if not found then
    raise insufficient_privilege using message = 'active_witness_link_required';
  end if;
  return link_id;
end;
$$;

create function private.purge_invitations() returns bigint
language sql set search_path = '' as $$
  with purged as (
    delete from public.link v where v.status = 'invited' and exists (
      select from private.invitation i where i.link_id = v.id
        and i.used_at is null and i.expires_at <= now() - interval '30 days'
    ) returning v.id
  )
  select count(*) from purged
$$;

create function private.validate_version(
  actor text, amount_minor numeric, currency text, paid_on date, method text, origin text
) returns void
language plpgsql set search_path = '' as $$
declare
  today date;
  cap bigint;
begin
  cap := case currency
    when 'CLP' then 20000000
    when 'COP' then 2000000000
    when 'ARS' then 2000000000
    when 'PEN' then 10000000
    when 'MXN' then 10000000
    when 'USD' then 10000000
  end;
  if cap is null then
    raise invalid_parameter_value using message = 'invalid_currency';
  end if;
  if amount_minor is null or amount_minor <= 0 or amount_minor > cap
    or trunc(amount_minor) <> amount_minor or (currency = 'COP' and mod(amount_minor, 100) <> 0) then
    raise invalid_parameter_value using message = 'invalid_amount';
  end if;
  if method is null or method not in ('cash', 'wallet', 'transfer', 'other') then
    raise invalid_parameter_value using message = 'invalid_method';
  end if;
  if origin is null or origin not in ('manual', 'ai_suggested') then
    raise invalid_parameter_value using message = 'invalid_origin';
  end if;
  select (now() at time zone time_zone)::date into strict today
    from public.profile where user_id = actor;
  if paid_on is null or not isfinite(paid_on) or paid_on > today or paid_on < date '0001-01-01' then
    raise invalid_parameter_value using message = 'invalid_payment_date';
  end if;
  if not private.consume_quota(actor, 'payment_version', today, 60) then
    raise sqlstate 'PT429' using message = 'payment_daily_limit';
  end if;
end;
$$;

create function private.insert_version(
  payment uuid, link_row public.link, number int, actor text,
  amount bigint, currency text, paid_on date, method text, origin text
) returns uuid
language plpgsql set search_path = '' as $$
declare
  version public.payment_version;
begin
  insert into public.payment_version (payment_id, link_id, number, amount_minor, currency,
    paid_on, method, origin, author_id)
    values (payment, link_row.id, number, amount, currency, paid_on, method, origin, actor)
    returning * into version;
  insert into public.confirmation (version_id, signer_id, role, decision, seen_hash)
    values (version.id, actor, case when actor = link_row.worker_id
      then 'worker' else 'witness' end, 'confirm', version.hash);
  return version.id;
end;
$$;

create function public.record_payment(
  link_id uuid, amount_minor numeric, currency text, paid_on date, method text, origin text default 'manual'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  link_row public.link;
  payment uuid;
begin
  select * into link_row from public.link
    where id = link_id and worker_id = actor and status = 'active' for update;
  if not found then
    raise insufficient_privilege using message = 'active_worker_link_required';
  end if;
  perform private.validate_version(actor, amount_minor, currency, paid_on, method, origin);
  insert into public.payment (link_id) values (link_row.id) returning id into payment;
  perform private.insert_version(payment, link_row, 1, actor, amount_minor::bigint, currency, paid_on, method, origin);
  return payment;
end;
$$;

create function private.lock_payment_link(payment uuid, actor text) returns public.link
language plpgsql set search_path = '' as $$
declare
  link_row public.link;
begin
  select v.* into link_row from public.link v join public.payment p on p.link_id = v.id
    where p.id = payment and actor in (v.worker_id, v.witness_id)
      and v.status = 'active' for update of v;
  if not found then
    raise insufficient_privilege using message = 'active_party_link_required';
  end if;
  return link_row;
end;
$$;

create function private.current_version_for_payment(payment uuid) returns public.payment_version
language sql stable set search_path = '' as $$
  select v.* from public.payment_version v where v.payment_id = payment order by v.number desc limit 1
$$;

create function public.correct_payment(
  payment_id uuid, current_hash text, amount_minor numeric, currency text, paid_on date, method text,
  origin text default 'manual'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  link_row public.link := private.lock_payment_link(payment_id, actor);
  current_version public.payment_version := private.current_version_for_payment(payment_id);
begin
  if current_hash is distinct from current_version.hash then
    raise sqlstate 'PT409' using message = 'payment_changed';
  end if;
  perform private.validate_version(actor, amount_minor, currency, paid_on, method, origin);
  return private.insert_version(payment_id, link_row, current_version.number + 1, actor,
    amount_minor::bigint, currency, paid_on, method, origin);
end;
$$;

create function public.respond_to_version(version_id uuid, seen_hash text, decision text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  payment uuid;
  link_row public.link;
  current_version public.payment_version;
  signer_role text;
  previous public.confirmation;
  response uuid;
begin
  select v.payment_id into payment from public.payment_version v where v.id = version_id;
  link_row := private.lock_payment_link(payment, actor);
  current_version := private.current_version_for_payment(payment);
  if actor = current_version.author_id and version_id = current_version.id then
    raise insufficient_privilege using message = 'other_party_required';
  end if;
  if version_id is distinct from current_version.id or seen_hash is distinct from current_version.hash then
    raise sqlstate 'PT409' using message = 'payment_changed';
  end if;

  signer_role := case when actor = link_row.witness_id then 'witness' else 'worker' end;
  if decision is null or (decision <> 'confirm' and not (decision = 'unrecognized' and signer_role = 'witness')) then
    raise invalid_parameter_value using message = 'invalid_decision';
  end if;
  select c.* into previous from public.confirmation c
    where c.version_id = current_version.id and c.role = signer_role;
  if found then
    if previous.decision is distinct from decision or previous.seen_hash is distinct from seen_hash then
      raise sqlstate 'PT409' using message = 'decision_already_recorded';
    end if;
    return previous.id;
  end if;
  insert into public.confirmation (version_id, signer_id, role, decision, seen_hash)
    values (current_version.id, actor, signer_role, decision, seen_hash) returning id into response;
  return response;
end;
$$;

create function public.heartbeat() returns timestamptz
language sql stable set search_path = '' as $$
  select now()
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_links() to authenticated;

revoke execute on function
  public.create_profile(text, boolean, boolean, text, text, text),
  public.my_profile(),
  public.update_profile(text, text, text),
  public.invite_witness(text),
  public.preview_invitation(text),
  public.accept_invitation(text, text),
  public.leave_link(uuid),
  public.record_payment(uuid, numeric, text, date, text, text),
  public.correct_payment(uuid, text, numeric, text, date, text, text),
  public.respond_to_version(uuid, text, text),
  public.heartbeat()
  from public, anon, authenticated;
grant execute on function
  public.create_profile(text, boolean, boolean, text, text, text),
  public.my_profile(),
  public.update_profile(text, text, text),
  public.invite_witness(text),
  public.preview_invitation(text),
  public.accept_invitation(text, text),
  public.leave_link(uuid),
  public.record_payment(uuid, numeric, text, date, text, text),
  public.correct_payment(uuid, text, numeric, text, date, text, text),
  public.respond_to_version(uuid, text, text)
  to authenticated;
grant execute on function public.heartbeat() to anon;
