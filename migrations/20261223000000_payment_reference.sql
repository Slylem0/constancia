-- 1. Nullable column, no default: existing rows stay null and keep their v1 hashes.
alter table public.payment_version add column reference text;
alter table public.payment_version add constraint payment_version_reference check (
  reference is null or (method in ('wallet', 'transfer')
    and reference collate pg_catalog."C" ~ '^[0-9A-Z]{4}$'
    and reference collate pg_catalog."C" ~ '[0-9]'));

-- 2. Same signature, so grants stay. The v1 text is byte-identical when reference is null.
create or replace function private.hash_version(version public.payment_version) returns text
language sql stable set search_path = '' as $$
  select encode(sha256(convert_to(
    '{"amount_minor":' || to_json(version.amount_minor::text)::text ||
    ',"author_id":' || to_json(version.author_id)::text ||
    ',"created_at":' || to_json(to_char(version.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))::text ||
    ',"currency":' || to_json(version.currency)::text ||
    ',"method":' || to_json(version.method)::text ||
    ',"number":' || to_json(version.number::text)::text ||
    ',"paid_on":' || to_json(to_char(version.paid_on, 'YYYY-MM-DD'))::text ||
    ',"payment_id":' || to_json(version.payment_id::text)::text ||
    ',"prev_hash":' || to_json(version.prev_hash)::text ||
    case when version.reference is null then ',"v":"constancia/payment_version/1"}'
      else ',"reference":' || to_json(version.reference)::text ||
        ',"v":"constancia/payment_version/2"}' end, 'UTF8')), 'hex')
$$;

-- 3. Validation shared by both write RPCs.
create function private.normalize_reference(method text, reference text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  trimmed text := btrim(reference);
begin
  if trimmed is null or trimmed = '' then
    return null;
  end if;
  if method is null or method not in ('wallet', 'transfer') then
    raise invalid_parameter_value using message = 'reference_not_allowed';
  end if;
  if trimmed collate pg_catalog."C" !~ '^[0-9A-Za-z]{4}$'
    or trimmed collate pg_catalog."C" !~ '[0-9]' then
    raise invalid_parameter_value using message = 'invalid_reference';
  end if;
  return upper(trimmed collate pg_catalog."C");
end;
$$;

-- Replace signatures without leaving ambiguous overloads.
drop function public.record_payment(uuid,numeric,text,date,text,text);
drop function public.correct_payment(uuid,text,numeric,text,date,text,text);
drop function private.insert_version(uuid,public.link,int,text,bigint,text,date,text,text);

create or replace function private.insert_version(
  payment uuid, link_row public.link, number int, actor text,
  amount bigint, currency text, paid_on date, method text, origin text, reference text
) returns uuid
language plpgsql set search_path = '' as $$
declare
  version public.payment_version;
  author_role text := case when actor = link_row.worker_id then 'worker' else 'witness' end;
begin
  insert into public.payment_version (payment_id, link_id, number, amount_minor, currency,
    paid_on, method, origin, author_id, reference)
    values (payment, link_row.id, number, amount, currency, paid_on, method, origin, author_role, reference)
    returning * into version;
  insert into public.confirmation (version_id, signer_id, role, decision, seen_hash)
    values (version.id, author_role, author_role, 'confirm', version.hash);
  return version.id;
end;
$$;

create or replace function public.record_payment(
  link_id uuid, amount_minor numeric, currency text, paid_on date, method text, origin text default 'manual', reference text default null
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
    if not exists (select from public.link l where l.id = record_payment.link_id) then
      raise sqlstate 'PT404' using message = 'link_not_found';
    end if;
    raise insufficient_privilege using message = 'active_worker_link_required';
  end if;
  perform private.validate_version(actor, amount_minor, currency, paid_on, method, origin);
  reference := private.normalize_reference(method, reference);
  insert into public.payment (link_id) values (link_row.id) returning id into payment;
  perform private.insert_version(payment, link_row, 1, actor, amount_minor::bigint, currency, paid_on, method, origin, reference);
  return payment;
end;
$$;

create function public.correct_payment(
  payment_id uuid, current_hash text, amount_minor numeric, currency text, paid_on date, method text,
  origin text default 'manual', reference text default null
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
  reference := private.normalize_reference(method, reference);
  return private.insert_version(payment_id, link_row, current_version.number + 1, actor,
    amount_minor::bigint, currency, paid_on, method, origin, reference);
end;
$$;

create or replace view public.payment_status with (security_invoker = true) as
select p.id as payment_id, v.id as version_id, v.link_id, p.recorded_at,
  v.number, v.seq, v.amount_minor, v.currency, v.paid_on, v.method, v.origin,
  v.author_id, v.created_at, v.hash, l.display_name,
  case
    when v.number < max(v.number) over (partition by p.id) then 'superseded'
    when decisions.disputed then 'disputed'
    when decisions.confirmed = 2 then 'confirmed'
    else 'declared'
  end as status, v.reference
from public.payment p
join public.payment_version v on v.payment_id = p.id
join public.link l on l.id = p.link_id
cross join lateral (
  select bool_or(c.role = 'witness' and c.decision = 'unrecognized') as disputed,
    count(*) filter (where c.decision = 'confirm') as confirmed
  from public.confirmation c where c.version_id = v.id and c.seen_hash = v.hash
) decisions;

create or replace function public.export_my_data() returns jsonb
language sql security invoker set search_path = '' as $$
  with caller as (
    select auth.uid() as id, public.my_data_export_identity() as identity
  ), own_links as (
    select l.*, case when l.worker_id = caller.id then 'worker' else 'witness' end as own_role,
      case when l.status = 'closed' then 'Former witness (account deleted)'
        when l.worker_id = caller.id then l.display_name
        when position('@' in worker.name) = 0 then worker.name end as other_name
    from public.link l
    cross join caller
    left join public.profile worker on worker.user_id = l.worker_id
    where caller.id in (l.worker_id, l.witness_id)
  ), certificates as (
    select c.id, c.issued_at, c.expires_at, c.revoked_at, c.withdrawn_at, c.digest, c.content, summary.value as summary from public.certificate c
    cross join caller
    join jsonb_array_elements(public.list_certificates()) summary(value)
      on summary.value->>'id' = c.id::text
    where c.worker_id = caller.id
  )
  select jsonb_build_object(
    'profile', jsonb_build_object(
      'email', caller.identity->'email', 'signed_up_at', caller.identity->'signed_up_at',
      'name', profile.name, 'language', profile.locale, 'time_zone', profile.time_zone
    ),
    'consents', caller.identity->'consents',
    'links', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'display_name', l.display_name, 'other_party_name', l.other_name,
        'role', l.own_role, 'status', l.status, 'created_at', l.created_at,
        'accepted_at', l.accepted_at, 'payments', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', p.id, 'recorded_at', p.recorded_at, 'status', current_payment.status,
            'versions', coalesce((
              select jsonb_agg(jsonb_build_object(
                'version_number', v.number, 'amount_minor', v.amount_minor::text,
                'currency', v.currency, 'payment_date', v.paid_on, 'method', v.method,
                'reference', v.reference,
                'origin', v.origin, 'created_at', v.created_at, 'status', v.status,
                'author', case when v.author_id = l.own_role then 'you' else l.other_name end,
                'confirmations', coalesce((
                  select jsonb_agg(jsonb_build_object(
                    'role', c.role, 'decision', c.decision, 'created_at', c.created_at,
                    'author', case when c.role = l.own_role then 'you' else l.other_name end
                  ) order by c.created_at, c.role)
                  from public.confirmation c where c.version_id = v.version_id
                ), '[]'::jsonb)
              ) order by v.number)
              from public.payment_status v where v.payment_id = p.id
            ), '[]'::jsonb)
          ) order by p.recorded_at, p.id)
          from public.payment p
          join public.payment_status current_payment on current_payment.payment_id = p.id
            and current_payment.status <> 'superseded'
          where p.link_id = l.id
        ), '[]'::jsonb)
      ) order by l.created_at, l.id)
      from own_links l
    ), '[]'::jsonb),
    'certificates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'from_date', c.summary->'from_date', 'to_date', c.summary->'to_date',
        'short_code', c.summary->'short_code', 'status', c.summary->'status',
        'issued_at', c.issued_at, 'expires_at', c.expires_at, 'revoked_at', c.revoked_at,
        'withdrawn_at', c.withdrawn_at, 'digest', c.digest, 'content', c.content::jsonb
      ) order by c.issued_at, c.id) from certificates c
    ), '[]'::jsonb),
    'letters', '[]'::jsonb
  )
  from caller
  left join lateral public.my_profile() profile on true
  where caller.identity is not null
$$;

-- Both stable reads share the statement snapshot used for monthly totals.
create function private.certificate_references(actor text, link_ids uuid[], from_date date, to_date date)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_agg(jsonb_build_object(
    'amount_minor', p.amount_minor::text, 'currency', p.currency,
    'paid_on', to_char(p.paid_on, 'YYYY-MM-DD'), 'reference', p.reference
  ) order by p.paid_on, p.reference collate pg_catalog."C", p.currency collate pg_catalog."C", p.amount_minor)
  from public.payment_status p
  join public.link l on l.id = p.link_id and l.worker_id = actor
  where p.link_id = any(link_ids) and p.paid_on between from_date and to_date
    and p.status = 'confirmed' and p.reference is not null
$$;

create function private.certificate_content(
  actor text, from_date date, to_date date, link_ids uuid[], validity_days int, include_references boolean
) returns jsonb language plpgsql stable set search_path = '' as $$
declare
  snapshot jsonb := private.certificate_snapshot(actor, from_date, to_date, link_ids, validity_days);
  entries jsonb;
begin
  if include_references is true then
    entries := private.certificate_references(actor, link_ids, from_date, to_date);
    if entries is not null then
      return snapshot || jsonb_build_object('references', entries);
    end if;
  end if;
  return snapshot;
end;
$$;

drop function public.prepare_certificate(date,date,uuid[],int);
drop function public.issue_certificate(date,date,uuid[],int,text,text);

create or replace function public.prepare_certificate(from_date date, to_date date, link_ids uuid[], validity_days int, include_references boolean default false)
returns jsonb language sql security definer set search_path = '' as $$
  select private.certificate_content(private.require_user(), from_date, to_date, link_ids, validity_days, include_references)
$$;

create or replace function public.issue_certificate(
  from_date date, to_date date, link_ids uuid[], validity_days int, content text, digest text,
  include_references boolean default false
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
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
  select private.certificate_jcs(private.certificate_content(actor, from_date, to_date, link_ids, validity_days, include_references)),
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

revoke execute on function private.normalize_reference(text,text),
  private.insert_version(uuid,public.link,int,text,bigint,text,date,text,text,text),
  private.certificate_references(text,uuid[],date,date),
  private.certificate_content(text,date,date,uuid[],int,boolean),
  public.record_payment(uuid,numeric,text,date,text,text,text),
  public.correct_payment(uuid,text,numeric,text,date,text,text,text),
  public.prepare_certificate(date,date,uuid[],int,boolean),
  public.issue_certificate(date,date,uuid[],int,text,text,boolean)
from public, anon, authenticated, service_role;

grant execute on function public.record_payment(uuid,numeric,text,date,text,text,text),
  public.correct_payment(uuid,text,numeric,text,date,text,text,text),
  public.prepare_certificate(date,date,uuid[],int,boolean),
  public.issue_certificate(date,date,uuid[],int,text,text,boolean)
to authenticated;
