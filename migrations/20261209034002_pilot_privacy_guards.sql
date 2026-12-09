create table private.pilot_link_label (
  link_id uuid primary key references public.link(id) on delete cascade,
  label bigint generated always as identity unique
);
alter table private.pilot_link_label enable row level security;
revoke all on private.pilot_link_label from public, anon, authenticated, service_role;

insert into private.pilot_link_label (link_id)
  select l.id from public.link l join public.profile p on p.user_id = l.worker_id
  where not p.demo order by l.created_at, l.id;

create function private.assign_pilot_link_label() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into private.pilot_link_label (link_id)
    select new.id from public.profile p where p.user_id = new.worker_id and not p.demo;
  return null;
end;
$$;

create trigger assign_pilot_link_label after insert on public.link
  for each row execute function private.assign_pilot_link_label();

revoke execute on function private.assign_pilot_link_label() from public, anon, authenticated, service_role;

create or replace function private.pilot_links(worker_ids uuid[])
returns table (id uuid, time_zone text, link_label text)
language sql stable set search_path = '' as $$
  select l.id, w.time_zone, 'L' || label.label
  from public.link l
  join private.pilot_link_label label on label.link_id = l.id
  join public.profile w on w.user_id = l.worker_id
  join public.profile witness on witness.user_id = l.witness_id
  where not w.demo and not witness.demo and private.pilot_worker_uuid(w.user_id) = any(worker_ids)
$$;

create or replace function public.confirmacion_abierta(version_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  opened_at timestamptz := clock_timestamp();
  worker text;
begin
  if opened_at >= timestamptz '2027-03-01 00:00 America/Bogota' then
    return;
  end if;
  select l.worker_id into worker
    from public.payment_version v join public.link l on l.id = v.link_id
    where v.id = version_id and l.witness_id = actor and l.status = 'active'
      and l.witness_closed_at is null;
  if not found then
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
  insert into private.pilot_event values ('confirmacion_abierta', version_id, opened_at) on conflict do nothing;
end;
$$;
