alter table public.profile
  add column demo boolean not null default false,
  add column medicion_investigacion boolean not null default false;

create function private.guard_pilot_link() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.witness_id is not null and (
    (select demo from public.profile where user_id = new.worker_id) is distinct from
    (select demo from public.profile where user_id = new.witness_id)
  ) then
    raise insufficient_privilege using message = 'demo_link_mismatch';
  end if;
  return new;
end;
$$;

create trigger guard_pilot_link before insert or update of worker_id, witness_id on public.link
  for each row execute function private.guard_pilot_link();

create function private.guard_demo_flag() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise insufficient_privilege using message = 'demo_flag_immutable';
end;
$$;

create trigger guard_demo_flag before update on public.profile for each row
  when (old.demo is distinct from new.demo) execute function private.guard_demo_flag();

alter function private.certificate_snapshot(text,date,date,uuid[],int) rename to certificate_snapshot_base;

create function private.certificate_snapshot(
  actor text, from_date date, to_date date, link_ids uuid[], validity_days int
) returns jsonb language sql stable set search_path = '' as $$
  select private.certificate_snapshot_base(actor, from_date, to_date, link_ids, validity_days)
    || case when (select demo from public.profile where user_id = actor)
         then '{"demo":"true"}'::jsonb else '{}'::jsonb end
$$;

create table private.pilot_event (
  event_type text not null check (event_type = 'confirmacion_abierta'),
  version_id uuid not null references public.payment_version(id) on delete cascade,
  opened_at timestamptz not null,
  primary key (version_id, opened_at)
);
alter table private.pilot_event enable row level security;
revoke all on private.pilot_event from public, anon, authenticated, service_role;

create function public.confirmacion_abierta(version_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  opened_at timestamptz := clock_timestamp();
begin
  if opened_at >= timestamptz '2027-03-01 00:00 America/Bogota' then
    return;
  end if;
  -- Serialize with consent withdrawal and the account closure hook.
  perform from public.profile
    where user_id = actor and medicion_investigacion and not demo and certificate_closed_at is null
    for share;
  if not found then
    return;
  end if;
  insert into private.pilot_event
    select 'confirmacion_abierta', v.id, opened_at
    from public.payment_version v join public.link l on l.id = v.link_id
    where v.id = version_id and l.witness_id = actor and l.status = 'active'
      and l.witness_closed_at is null
    on conflict do nothing;
end;
$$;

create function private.purge_closed_account_events() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from private.pilot_event e using public.payment_version v, public.link l
    where e.version_id = v.id and v.link_id = l.id and old.user_id in (l.worker_id, l.witness_id);
  return null;
end;
$$;

create trigger purge_closed_account_events after update of certificate_closed_at on public.profile
  for each row when (old.certificate_closed_at is null and new.certificate_closed_at is not null)
  execute function private.purge_closed_account_events();

create or replace function public.heartbeat() returns timestamptz
language plpgsql security definer set search_path = '' as $$
begin
  perform private.purge_invitations();
  if now() >= timestamptz '2027-03-01 00:00 America/Bogota' then
    delete from private.pilot_event;
  end if;
  return now();
end;
$$;

-- The CLI's SQL operator (the migration owner) is the only caller. Match
-- native UUID subjects and deterministically map opaque Better Auth subjects.
create function private.pilot_worker_uuid(subject text) returns uuid
language sql immutable strict set search_path = '' as $$
  select case when subject ~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then subject::uuid
    else md5('constancia/pilot-worker/' || subject)::uuid end
$$;

create function private.pilot_links(worker_ids uuid[])
returns table (id uuid, time_zone text, link_label text)
language sql stable set search_path = '' as $$
  select l.id, w.time_zone,
    'L' || row_number() over (order by l.created_at, l.id)
  from public.link l
  join public.profile w on w.user_id = l.worker_id
  join public.profile witness on witness.user_id = l.witness_id
  where not w.demo and not witness.demo and private.pilot_worker_uuid(w.user_id) = any(worker_ids)
$$;

create function public.metricas_piloto(worker_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  with details as (
    select p.id as payment_id, l.link_label, first.paid_on, first.created_at as declarado_en,
      (first.created_at at time zone l.time_zone)::date = first.paid_on as same_day,
      history.first_confirmed_at, history.version_count, current.status
    from private.pilot_links(worker_ids) l
    join public.payment p on p.link_id = l.id
    join public.payment_version first on first.payment_id = p.id and first.number = 1
    join public.payment_status current on current.payment_id = p.id and current.status <> 'superseded'
    cross join lateral (
      select count(*) as version_count, min(decisions.confirmed_at) as first_confirmed_at
      from public.payment_version v
      left join lateral (
        select max(c.created_at) as confirmed_at from public.confirmation c
        where c.version_id = v.id and c.seen_hash = v.hash and c.decision = 'confirm'
        having count(*) = 2
      ) decisions on true
      where v.payment_id = p.id
    ) history
  ), report as (
    select details.*, extract(epoch from first_confirmed_at - declarado_en) / 3600 as hours_to_confirm
    from details
  ), totals as (
    select count(*) as recorded, count(*) filter (where same_day) as same_day,
      count(*) filter (where not same_day) as after_the_fact,
      count(*) filter (where declarado_en > now() - interval '48 hours') as too_recent,
      count(*) filter (where declarado_en <= now() - interval '48 hours') as m2_denominator,
      count(*) filter (where declarado_en <= now() - interval '48 hours'
        and hours_to_confirm between 0 and 48) as m2_numerator
    from report
  )
  select jsonb_build_object('rows', coalesce(
    (select jsonb_agg(to_jsonb(r) order by declarado_en, payment_id) from report r), '[]'::jsonb),
    'summary', to_jsonb(totals) || jsonb_build_object('m2_share', m2_numerator::numeric / nullif(m2_denominator, 0)))
  from totals
$$;

create function public.m3_piloto(worker_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  with timings as (
    select c.id as confirmation_id, v.id as version_id,
      extract(epoch from c.created_at - event.opened_at) as seconds
    from private.pilot_links(worker_ids) l
    join public.payment_version v on v.link_id = l.id
    join public.confirmation c on c.version_id = v.id
    left join lateral (
      select max(e.opened_at) as opened_at from private.pilot_event e
      where e.version_id = v.id and e.opened_at < c.created_at
    ) event on true
    where c.role = 'witness' and c.decision = 'confirm' and c.seen_hash = v.hash
      and c.signer_id <> v.author_id
  )
  select jsonb_build_object(
    'rows', coalesce(jsonb_agg(to_jsonb(timings) order by confirmation_id), '[]'::jsonb),
    'summary', jsonb_build_object('n', count(seconds), 'no_event', count(*) - count(seconds),
      'median_seconds', percentile_cont(0.5) within group (order by seconds)))
  from timings
$$;

revoke execute on function private.guard_pilot_link(), private.guard_demo_flag(),
  private.certificate_snapshot(text,date,date,uuid[],int), private.purge_closed_account_events(),
  private.pilot_worker_uuid(text), private.pilot_links(uuid[])
  from public, anon, authenticated, service_role;
revoke execute on function public.confirmacion_abierta(uuid), public.metricas_piloto(uuid[]), public.m3_piloto(uuid[])
  from public, anon, authenticated, service_role;
grant execute on function public.confirmacion_abierta(uuid) to authenticated;
