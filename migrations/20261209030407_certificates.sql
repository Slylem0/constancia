alter table public.profile add column certificate_closed_at timestamptz;
alter table public.link add column witness_closed_at timestamptz;
alter table public.certificate alter column content drop not null,
  add column withdrawn_at timestamptz;

create table private.certificate_link (
  certificate_id uuid not null references public.certificate(id),
  link_id uuid not null,
  primary key (certificate_id, link_id)
);
create index on private.certificate_link (link_id);

-- Non-identifying list metadata survives when the shareable content is purged.
create table private.certificate_summary (
  certificate_id uuid primary key references public.certificate(id),
  from_date date not null,
  to_date date not null,
  witness_withdrawal boolean not null default false
);
alter table private.certificate_summary enable row level security;
revoke all on private.certificate_summary from public, anon, authenticated, service_role;
alter table private.certificate_link enable row level security;
revoke all on private.certificate_link from public, anon, authenticated, service_role;

-- Preserve owner reads without exposing the bearer token hash.
revoke select on public.certificate from authenticated;
grant select (id, worker_id, content, digest, issued_at, expires_at, revoked_at, withdrawn_at)
  on public.certificate to authenticated;

drop trigger prevent_changes on public.certificate;
drop trigger prevent_certificate_edits on public.certificate;
drop trigger prevent_certificate_deletion on public.certificate;

create function private.guard_certificate() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if row(new.id, new.worker_id, new.token_hash, new.digest, new.issued_at, new.expires_at)
        is not distinct from
        row(old.id, old.worker_id, old.token_hash, old.digest, old.issued_at, old.expires_at)
      and (
        (old.revoked_at is null and old.withdrawn_at is null and old.expires_at > now()
          and new.revoked_at = now() and new.withdrawn_at is null
          and new.content is not distinct from old.content and old.content is not null)
        or
        (current_setting('constancia.withdrawing_certificates', true) = 'on'
          and old.content is not null and new.content is null and new.revoked_at is not distinct from old.revoked_at
          and new.withdrawn_at is not distinct from
            case when old.revoked_at is null and old.expires_at > now() then now() else old.withdrawn_at end)
      ) then
      return new;
    end if;
  end if;
  raise insufficient_privilege using message = 'immutable_record';
end;
$$;
create trigger guard_certificate before update or delete on public.certificate
  for each row execute function private.guard_certificate();

-- This payload uses only ASCII keys and strings, objects and arrays. No numeric
-- serialization is required. Order of array elements is part of the snapshot.
create function private.certificate_jcs(value jsonb) returns text
language sql immutable strict set search_path = '' as $$
  select case jsonb_typeof(value)
    when 'object' then (
      select '{' || coalesce(string_agg(to_jsonb(key)::text || ':' || private.certificate_jcs(item),
        ',' order by key collate "C"), '') || '}' from jsonb_each(value) as entries(key, item)
    )
    when 'array' then (
      select '[' || coalesce(string_agg(private.certificate_jcs(item), ',' order by position), '') || ']'
      from jsonb_array_elements(value) with ordinality as entries(item, position)
    )
    else value::text
  end
$$;

create function private.certificate_day(instant timestamptz) returns text
language sql stable strict set search_path = '' as $$
  select to_char(instant at time zone 'UTC', 'YYYY-MM-DD')
$$;

create function private.certificate_snapshot(
  actor text, from_date date, to_date date, link_ids uuid[], validity_days int
) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  worker_name text;
  snapshot jsonb;
begin
  if actor is null then
    raise insufficient_privilege using message = 'sign_in_required';
  end if;
  select name into worker_name from public.profile where user_id = actor and certificate_closed_at is null;
  if not found then
    raise insufficient_privilege using message = 'profile_required';
  end if;
  if position('@' in worker_name) > 0 then
    raise invalid_parameter_value using message = 'certificate_worker_name_required';
  end if;
  if from_date is null or to_date is null or not isfinite(from_date) or not isfinite(to_date)
    or from_date < date '0001-01-01' or to_date > date '9999-12-31' or to_date < from_date
    or to_date >= date_trunc('month', from_date::timestamp) + interval '12 months'
    or validity_days is null or validity_days not in (7,30,90)
    or coalesce(cardinality(link_ids), 0) = 0 then
    raise invalid_parameter_value using message = 'invalid_certificate_selection';
  end if;
  if exists (
    select from unnest(link_ids) as ids(id)
    where not exists (select from public.link l where l.id = ids.id and l.worker_id = actor and l.witness_id is not null)
  ) then
    raise insufficient_privilege using message = 'owned_witness_link_required';
  end if;

  with current_payments as materialized (
    select p.link_id, p.paid_on, p.amount_minor, p.currency, p.status,
      date_trunc('month', p.paid_on::timestamp)::date as month
    from public.payment_status p
    where p.link_id = any(link_ids) and p.status <> 'superseded' and p.paid_on between from_date and to_date
  ), monthly_totals as (
    select month, currency, sum(amount_minor)::text as amount
    from current_payments where status = 'confirmed' group by month, currency
  ), totals_by_month as (
    select month, jsonb_object_agg(currency, amount) as totals from monthly_totals group by month
  ), month_counts as (
    select month, count(*) filter (where status = 'confirmed') as confirmed
    from current_payments group by month
  ), witness_links as (
    select l.id, l.witness_id, l.display_name, l.witness_closed_at, first_confirmation.at,
      coalesce(u."createdAt", p.created_at) as signed_up_at
    from public.link l
    left join public.profile p on p.user_id = l.witness_id
    left join auth."user" u on u.id = l.witness_id
    cross join lateral (
      select min(c.created_at) as at
      from public.confirmation c join public.payment_version v on v.id = c.version_id
      where v.link_id = l.id and c.role = 'witness' and c.decision = 'confirm' and c.seen_hash = v.hash
    ) first_confirmation
    where l.id in (select link_id from current_payments where status = 'confirmed')
  ), witnesses as (
    select distinct on (witness_id) display_name, witness_closed_at, at, signed_up_at
    from witness_links order by witness_id, at, id
  )
  select jsonb_build_object(
    'worker_name', worker_name,
    'from_date', to_char(from_date, 'YYYY-MM-DD'), 'to_date', to_char(to_date, 'YYYY-MM-DD'),
    'issued_on', private.certificate_day(now()),
    'expires_on', private.certificate_day(now() + validity_days * interval '24 hours'),
    'declared_count', (select count(*)::text from current_payments where status = 'declared'),
    'disputed_count', (select count(*)::text from current_payments where status = 'disputed'),
    'months', (select jsonb_agg(jsonb_build_object(
        'month', to_char(period.month, 'YYYY-MM'), 'confirmed_count', coalesce(c.confirmed, 0)::text,
        'totals_minor', coalesce(t.totals, '{}'::jsonb)) order by period.month)
      from generate_series(date_trunc('month', from_date::timestamp),
        date_trunc('month', to_date::timestamp), interval '1 month') period(month)
      left join month_counts c using (month)
      left join totals_by_month t using (month)),
    'witness_count', (select count(*)::text from witnesses),
    'witnesses', (select jsonb_agg(
        case when witness_closed_at is null then jsonb_build_object(
          'display_name', display_name, 'signed_up_on', private.certificate_day(signed_up_at),
          'new_account', coalesce(at < signed_up_at + interval '720 hours', false)::text)
        else jsonb_build_object('closed_on', private.certificate_day(witness_closed_at)) end
        order by witness_closed_at nulls first, display_name collate "C", signed_up_at, at)
      from witnesses)
  ) into snapshot;
  if snapshot->>'witness_count' = '0' then
    raise invalid_parameter_value using message = 'no_confirmed_payments';
  end if;
  return snapshot;
end;
$$;

create function public.prepare_certificate(from_date date, to_date date, link_ids uuid[], validity_days int)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.certificate_snapshot(auth.uid(), from_date, to_date, link_ids, validity_days)
$$;

create function public.issue_certificate(
  from_date date, to_date date, link_ids uuid[], validity_days int, content text, digest text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor text := auth.uid();
  certificate_id uuid;
  token text;
  expires timestamptz := now() + validity_days * interval '24 hours';
  canonical text;
  confirmed_links uuid[];
begin
  -- The deletion hook locks the same profiles before withdrawing snapshots.
  perform from public.profile p where p.user_id = actor or p.user_id in (
    select l.witness_id from public.link l where l.worker_id = actor and l.id = any(link_ids)
  ) order by p.user_id for update;

  -- Keep the linkage and snapshot on the same statement snapshot.
  select private.certificate_jcs(private.certificate_snapshot(actor, from_date, to_date, link_ids, validity_days)),
    array(select distinct p.link_id from public.payment_status p where p.link_id = any(link_ids)
      and p.status = 'confirmed' and p.paid_on between from_date and to_date)
    into canonical, confirmed_links;
  if content is distinct from canonical or digest is distinct from encode(sha256(convert_to(canonical, 'UTF8')), 'hex') then
    raise invalid_parameter_value using message = 'certificate_content_mismatch';
  end if;
  if not private.consume_quota(actor, 'certificate', (now() at time zone 'America/Bogota')::date, 5) then
    raise sqlstate 'PT429' using message = 'certificate_daily_limit';
  end if;
  -- Two v4 UUIDs yield 244 random bits before base64url encoding.
  token := translate(encode(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()), 'base64'), '+/=', '-_');
  insert into public.certificate(worker_id, token_hash, content, digest, expires_at)
    values (actor, encode(sha256(convert_to(token,'UTF8')), 'hex'), content, digest, expires)
    returning id into certificate_id;
  insert into private.certificate_link select certificate_id, unnest(confirmed_links);
  insert into private.certificate_summary(certificate_id, from_date, to_date)
    values (certificate_id, from_date, to_date);
  return jsonb_build_object('id', certificate_id, 'token', token, 'expires_at', expires);
end;
$$;

create function public.revoke_certificate(id uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  certificate public.certificate;
begin
  select * into certificate from public.certificate c
    where c.id = revoke_certificate.id and c.worker_id = auth.uid() for update;
  if not found then
    raise insufficient_privilege using message = 'owned_certificate_required';
  end if;
  if certificate.revoked_at is not null then
    return certificate.revoked_at;
  end if;
  if certificate.withdrawn_at is not null or certificate.expires_at <= now() then
    raise invalid_parameter_value using message = 'certificate_not_active';
  end if;
  update public.certificate c set revoked_at = now() where c.id = certificate.id;
  return now();
end;
$$;

create function private.certificate_status(certificate public.certificate) returns text
language sql stable set search_path = '' as $$
  select case when certificate.revoked_at is not null then 'revoked'
    when certificate.withdrawn_at is not null then 'withdrawn'
    when certificate.expires_at <= now() then 'expired' else 'active' end
$$;

create function public.list_certificates() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'sign_in_required';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'status', private.certificate_status(c),
    'short_code', upper(regexp_replace(left(c.digest,16), '(.{4})(.{4})(.{4})(.{4})', '\1-\2-\3-\4')),
    'from_date', coalesce(s.from_date::text, c.content::jsonb->>'from_date'),
    'to_date', coalesce(s.to_date::text, c.content::jsonb->>'to_date'),
    'witnesses', c.content::jsonb->'witnesses', 'expires_at', c.expires_at,
    'witness_withdrawal', coalesce(s.witness_withdrawal, false)
  ) order by c.issued_at desc, c.id), '[]'::jsonb) from public.certificate c
  left join private.certificate_summary s on s.certificate_id = c.id
  where c.worker_id = auth.uid());
end;
$$;

-- Invoke in the account deletion transaction, before scrubbing profile/link data.
create function private.withdraw_account_certificates(account_id text) returns void
language plpgsql set search_path = '' as $$
declare
  previous_guard text := current_setting('constancia.withdrawing_certificates', true);
begin
  update public.profile set certificate_closed_at = now()
    where user_id = account_id and certificate_closed_at is null;
  perform set_config('constancia.withdrawing_certificates', 'on', true);
  with affected as (
    update public.certificate c
      set content = null, withdrawn_at = case when private.certificate_status(c) = 'active' then now() else c.withdrawn_at end
      where c.content is not null and (c.worker_id = account_id or exists (
        select from private.certificate_link cl join public.link l on l.id = cl.link_id
        where cl.certificate_id = c.id and l.witness_id = account_id and l.witness_closed_at is null
      ))
      returning c.id, c.worker_id, c.withdrawn_at
  )
  update private.certificate_summary s set witness_withdrawal = true
    from affected a where s.certificate_id = a.id and a.worker_id <> account_id and a.withdrawn_at = now();
  perform set_config('constancia.withdrawing_certificates', coalesce(previous_guard, ''), true);
  update public.link set witness_closed_at = now()
    where witness_id = account_id and witness_closed_at is null;
end;
$$;

create function public.verify_certificate(token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  certificate public.certificate;
  status text;
begin
  if token is null or length(token) <> 43 or token !~ '^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$' then
    return '{"status":"not_found"}';
  end if;
  select * into certificate from public.certificate
    where token_hash = encode(sha256(convert_to(token,'UTF8')), 'hex');
  if not found then
    return '{"status":"not_found"}';
  end if;
  status := private.certificate_status(certificate);
  if status <> 'active' then
    return jsonb_build_object('status', status, 'date', private.certificate_day(
      coalesce(certificate.revoked_at, certificate.withdrawn_at, certificate.expires_at)));
  end if;
  return jsonb_build_object('status', status, 'content', certificate.content, 'digest', certificate.digest,
    'chain_intact', coalesce((
      select bool_and(exists (
        select from public.link l cross join lateral private.verify_chain(l.id) chain
        where l.id = cl.link_id and chain.status = 'intact' and cardinality(chain.invalid_confirmations) = 0
      ))
      from private.certificate_link cl where cl.certificate_id = certificate.id
    ), false));
end;
$$;

revoke execute on function private.guard_certificate(), private.certificate_day(timestamptz),
  private.certificate_jcs(jsonb), private.certificate_snapshot(text,date,date,uuid[],int),
  private.certificate_status(public.certificate), private.withdraw_account_certificates(text)
  from public, anon, authenticated, service_role;
revoke execute on function public.prepare_certificate(date,date,uuid[],int),
  public.issue_certificate(date,date,uuid[],int,text,text), public.revoke_certificate(uuid),
  public.list_certificates(), public.verify_certificate(text)
  from public, anon, authenticated, service_role;
grant execute on function public.prepare_certificate(date,date,uuid[],int),
  public.issue_certificate(date,date,uuid[],int,text,text), public.revoke_certificate(uuid),
  public.list_certificates() to authenticated;
grant execute on function public.verify_certificate(text) to anon;
