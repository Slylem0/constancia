create table private.deletion_record (
  deletion_id uuid primary key default gen_random_uuid(),
  deleted_at timestamptz not null default now(),
  roles text[] not null,
  counts jsonb not null,
  consents jsonb not null
);
alter table public.profile
  add column worker_deleted_notice boolean not null default false,
  add column witness_deleted_notice boolean not null default false;
create table private.auth_deletion_sweep (
  singleton boolean primary key default true check (singleton),
  started_at timestamptz not null
);
alter table private.deletion_record enable row level security;
alter table private.auth_deletion_sweep enable row level security;
revoke all on private.deletion_record, private.auth_deletion_sweep
  from public, anon, authenticated, service_role;

create or replace function private.require_user() returns text
language plpgsql security definer set search_path = '' as $$
declare
  actor text := auth.uid();
begin
  if nullif(actor, '') is null then
    raise insufficient_privilege using message = 'sign_in_required';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(actor, 391243));
  if exists (select from private.erased_account e where e.user_id = actor)
    or (current_setting('role', true) = 'authenticated'
      and not exists (select from auth."user" u where u.id = actor)) then
    raise insufficient_privilege using message = 'account_deleted';
  end if;
  return actor;
end;
$$;

create or replace function public.my_profile() returns setof public.profile
language sql security definer set search_path = '' as $$
  select * from public.profile where user_id = (select private.require_user())
$$;

create or replace function private.prevent_changes() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and current_setting('constancia.erasing_account', true) = 'on' then
    return old;
  end if;
  raise insufficient_privilege using message = 'immutable_record';
end;
$$;

alter table public.certificate alter column worker_id drop not null;

create or replace function private.guard_certificate() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if current_setting('constancia.erasing_account', true) = 'on'
      and old.worker_id is not null and new.worker_id is null and old.content is null
      and (to_jsonb(old) - 'worker_id') = (to_jsonb(new) - 'worker_id') then
      return new;
    end if;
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

create function private.erase_account_data(actor text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  roles text[];
  consents jsonb;
  counts jsonb;
  record private.deletion_record;
  affected bigint;
  previous_guard text := current_setting('constancia.erasing_account', true);
begin
  -- Lock profiles before links: certificate issuance and pilot events also
  -- lock profiles first, so neither can publish old identity after erasure.
  perform from public.profile p where p.user_id = actor or p.user_id in (
    select l.worker_id from public.link l where l.witness_id = actor
  ) or p.user_id in (
    select l.witness_id from public.link l where l.worker_id = actor
  ) order by p.user_id for update;
  perform from public.link l where actor in (l.worker_id, l.witness_id) order by l.id for update;
  select array_remove(array[
    case when exists (select from public.link l where l.worker_id = actor)
      or exists (select from public.certificate c where c.worker_id = actor) then 'worker' end,
    case when exists (select from public.link l where l.witness_id = actor) then 'witness' end
  ], null) into roles;
  select coalesce(jsonb_agg(jsonb_build_object('kind', consent_type,
    'notice_version', notice_version, 'accepted_at', created_at) order by created_at,id), '[]')
    into consents from private.consent where user_id = actor;
  select jsonb_build_object(
    'witness_links', (select count(*) from public.link where witness_id = actor),
    'research_events', (select count(*) from private.pilot_event e
      join public.payment_version v on v.id = e.version_id
      join public.link l on l.id = v.link_id where actor in (l.worker_id,l.witness_id))
  ) into counts;

  perform set_config('constancia.erasing_account', 'on', true);
  -- This hook also purges events before the witness identity is detached.
  perform private.withdraw_account_certificates(actor);
  delete from private.pilot_event e using public.payment_version v, public.link l
    where e.version_id = v.id and v.link_id = l.id and actor in (l.worker_id,l.witness_id);

  update public.profile p set worker_deleted_notice = true where exists (
    select from public.link l where l.worker_id = actor and l.witness_id = p.user_id
  );
  update public.profile p set witness_deleted_notice = true where exists (
    select from public.link l where l.witness_id = actor and l.worker_id = p.user_id
  );

  delete from private.pilot_demo_seed where actor = any(accounts);
  delete from private.certificate_link cl
    where exists (select from public.certificate c where c.id = cl.certificate_id and c.worker_id = actor)
       or exists (select from public.link l where l.id = cl.link_id and actor in (l.worker_id,l.witness_id));
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('certificate_links', affected);

  delete from private.certificate_summary s using public.certificate c
    where s.certificate_id = c.id and c.worker_id = actor;
  update public.certificate set worker_id = null where worker_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('owned_certificates', affected);

  delete from public.confirmation c using public.payment_version v, public.link l
    where c.version_id = v.id and v.link_id = l.id and l.worker_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('confirmations', affected);
  delete from public.payment_version v using public.link l where v.link_id = l.id and l.worker_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('payment_versions', affected);
  delete from public.payment p using public.link l where p.link_id = l.id and l.worker_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('payments', affected);
  delete from private.consent c where c.user_id = actor or exists (
    select from public.link l where l.id = c.link_id and l.worker_id = actor
  );
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('consents', affected);
  delete from private.invitation i using public.link l
    where i.link_id = l.id and actor in (l.worker_id,l.witness_id);
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('invitations', affected);
  delete from public.link where worker_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('worker_links', affected);
  update public.link set witness_id = null, display_name = 'Former witness',
    status = 'closed', accepted_at = null, witness_closed_at = null where witness_id = actor;
  delete from private.quota_usage where user_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('quota_counters', affected);
  delete from public.profile where user_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('profiles', affected);
  perform set_config('constancia.erasing_account', coalesce(previous_guard,''), true);

  insert into private.deletion_record (roles, counts, consents)
    values (roles, counts, consents) returning * into record;
  return jsonb_build_object('deletion_id', record.deletion_id, 'deleted_at', record.deleted_at);
end;
$$;

create function private.erase_account(actor text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  receipt jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(actor, 391243));
  if exists (select from private.erased_account where user_id = actor)
    or not exists (select from auth."user" where id = actor) then
    return '{"already_deleted":true}';
  end if;
  receipt := private.erase_account_data(actor);
  insert into private.erased_account (user_id) values (actor);
  return receipt;
end;
$$;

create function public.delete_my_account() returns jsonb
language sql security definer set search_path = '' as $$
  select private.erase_account(private.require_user())
$$;

create function public.operator_delete_account(user_id text) returns jsonb
language sql security definer set search_path = '' as $$
  select private.erase_account(user_id)
$$;

create function public.pending_auth_deletions() returns setof text
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.auth_deletion_sweep as sweep (started_at) values (now())
    on conflict (singleton) do update set started_at = excluded.started_at
    where sweep.started_at <= excluded.started_at - interval '10 minutes';
  if found then
    return query select user_id from private.erased_account order by erased_at, user_id limit 20;
  end if;
end;
$$;

create function public.consume_account_notices(notice_kind text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  profile public.profile;
  worker_deleted boolean := false;
  witness_deleted boolean := false;
begin
  select * into profile from public.profile where user_id = actor for update;
  if found then
    worker_deleted := profile.worker_deleted_notice and (notice_kind is null or notice_kind = 'worker_deleted');
    witness_deleted := profile.witness_deleted_notice and (notice_kind is null or notice_kind = 'witness_deleted');
    if worker_deleted or witness_deleted then
      update public.profile set worker_deleted_notice = worker_deleted_notice and not worker_deleted,
        witness_deleted_notice = witness_deleted_notice and not witness_deleted where user_id = actor;
    end if;
  end if;
  return jsonb_build_object('worker_deleted', worker_deleted, 'witness_deleted', witness_deleted);
end;
$$;

revoke execute on function private.erase_account_data(text), private.erase_account(text),
  public.delete_my_account(), public.operator_delete_account(text), public.pending_auth_deletions(),
  public.consume_account_notices(text) from public, anon, authenticated, service_role;
grant execute on function public.delete_my_account(), public.consume_account_notices(text) to authenticated;
grant execute on function public.operator_delete_account(text), public.pending_auth_deletions() to service_role;

create or replace function private.certificate_snapshot_base(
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
    where not exists (select from public.link l where l.id = ids.id and l.worker_id = actor and (l.witness_id is not null or l.status = 'closed'))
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
    select l.id, l.witness_id, l.display_name, l.witness_closed_at, l.status, first_confirmation.at,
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
    select distinct on (coalesce(witness_id, id::text))
      display_name, witness_closed_at, status, at, signed_up_at
    from witness_links order by coalesce(witness_id, id::text), at, id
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
        case when status = 'closed' then jsonb_build_object('former_witness', 'true')
        when witness_closed_at is null then jsonb_build_object(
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

create or replace function public.prepare_certificate(from_date date, to_date date, link_ids uuid[], validity_days int)
returns jsonb language sql security definer set search_path = '' as $$
  select private.certificate_snapshot(private.require_user(), from_date, to_date, link_ids, validity_days)
$$;

create or replace function public.list_certificates() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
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

create or replace function public.my_data_export_identity() returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'email', u.email,
    'signed_up_at', u."createdAt",
    'consents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'type', c.consent_type, 'notice_version', c.notice_version,
        'accepted_at', c.created_at, 'link_id', c.link_id
      ) order by c.created_at, c.id)
      from private.consent c where c.user_id = u.id
    ), '[]'::jsonb)
  )
  from auth."user" u where u.id = (select private.require_user())
$$;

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

create or replace function public.issue_certificate(
  from_date date, to_date date, link_ids uuid[], validity_days int, content text, digest text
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

create or replace function public.revoke_certificate(id uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  certificate public.certificate;
begin
  select * into certificate from public.certificate c
    where c.id = revoke_certificate.id and c.worker_id = private.require_user() for update;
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
