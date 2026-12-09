-- Gen 3 grants service_role direct access by default. Core data is RPC-only.
revoke all on public.profile, public.link, public.payment, public.payment_version,
  public.confirmation, public.certificate, public.payment_status from service_role;
revoke all on all tables in schema private from service_role;
revoke execute on all functions in schema private from service_role;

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
  from service_role;

-- A fixed quota zone prevents changing a profile's time zone to gain another daily bucket.
create or replace function public.invite_witness(display_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  token text;
  link_row uuid;
begin
  if display_name is null or char_length(btrim(display_name)) not between 1 and 40
    or display_name ~ '[[:digit:]@]' then
    raise invalid_parameter_value using message = 'invalid_witness_name';
  end if;

  -- Serialize invitations per worker, including the non-inactive link limit.
  perform 1 from public.profile where user_id = actor for update;
  if not found then
    raise insufficient_privilege using message = 'profile_required';
  end if;
  if not private.consume_quota(actor, 'invitation', (now() at time zone 'America/Bogota')::date, 5) then
    raise sqlstate 'PT429' using message = 'invitation_daily_limit';
  end if;
  if (select count(*) from public.link v
    where v.worker_id = actor and v.status <> 'inactive') >= 10 then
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

create or replace function private.validate_version(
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
  if not private.consume_quota(actor, 'payment_version', (now() at time zone 'America/Bogota')::date, 60) then
    raise sqlstate 'PT429' using message = 'payment_daily_limit';
  end if;
end;
$$;
