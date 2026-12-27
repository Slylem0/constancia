-- Disposable synthetic COP receipts. No foreign keys into the ledger.
create table private.live_room (
  worker bytea primary key,
  invitation bytea unique,
  witness bytea unique,
  original integer check (original in (45000,50000)),
  correction integer check (correction in (45000,50000) and correction <> original),
  confirmed boolean not null default false,
  expires_at timestamptz not null default now() + interval '30 minutes',
  check ((invitation is null) <> (witness is null))
);
alter table private.live_room enable row level security;
revoke all on private.live_room from public, anon, authenticated, service_role;

-- The first credential belongs to the host. Reversal swaps who may record.
alter table private.live_room
  add column reversed boolean not null default false,
  add column active_at timestamptz not null default now(),
  add column joined_at timestamptz,
  add column recorded_at timestamptz,
  add column corrected_at timestamptz,
  add column confirmed_at timestamptz;

-- value is a COP preset for record/correct and the seen version for confirm.
create or replace function public.live_room(action text, token text default null, value integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  room private.live_room;
  secret text;
  code text;
  credential bytea := sha256(convert_to(token,'UTF8'));
  host boolean;
  is_worker boolean;
  current_version integer;
  amount integer;
  deadline timestamptz;
begin
  if action in ('create','reverse') then
    perform pg_advisory_xact_lock(142512);
    delete from private.live_room where expires_at <= now() or
      active_at <= now() - case when witness is null then interval '3 minutes' else interval '5 minutes' end;
    if (select count(*) from private.live_room where not confirmed) >= 10 then
      raise sqlstate 'PT429' using message = 'live_full';
    end if;
    secret := gen_random_uuid()::text;
    code := upper(left(replace(gen_random_uuid()::text,'-',''),12));
    host := true;
    insert into private.live_room(worker,invitation,reversed)
      values (sha256(convert_to(secret,'UTF8')),sha256(convert_to(code,'UTF8')),action='reverse')
      returning * into room;
  elsif action = 'join' then
    secret := gen_random_uuid()::text;
    host := false;
    update private.live_room set invitation=null, witness=sha256(convert_to(secret,'UTF8')),
      active_at=now(), joined_at=now()
      where invitation=credential and expires_at > now() and active_at > now()-interval '3 minutes'
      returning * into room;
    if not found then raise insufficient_privilege; end if;
  else
    -- Polls take a plain MVCC snapshot. Only decisions lock the row.
    if action='read' then
      select * into room from private.live_room where worker=credential or witness=credential;
    else
      select * into room from private.live_room where worker=credential or witness=credential for update;
    end if;
    if room.worker is null or room.expires_at <= now() or
        room.active_at <= now() - (case when room.witness is null then interval '3 minutes' else interval '5 minutes' end)
    then raise insufficient_privilege; end if;
    host := room.worker=credential;
    is_worker := host <> room.reversed;
    current_version := case when room.correction is null then 1 else 2 end;
    if action='read' then
      null;
    elsif action='record' and is_worker and room.witness is not null
        and room.original is null and value in (45000,50000) then
      update private.live_room set original=value, active_at=now(), recorded_at=now()
        where worker=room.worker returning * into room;
    elsif action='correct' and not is_worker and not room.confirmed and room.correction is null
        and value in (45000,50000) and value <> room.original then
      update private.live_room set correction=value, active_at=now(), corrected_at=now()
        where worker=room.worker returning * into room;
    elsif action='confirm' and room.original is not null then
      if value is distinct from current_version then
        raise sqlstate 'PT409' using message = 'payment_changed', detail = to_json(clock_timestamp())#>>'{}';
      end if;
      if is_worker <> (current_version=2) then raise insufficient_privilege; end if;
      if not room.confirmed then
        update private.live_room set confirmed=true, active_at=now(), confirmed_at=now()
          where worker=room.worker returning * into room;
      end if;
    else
      raise insufficient_privilege;
    end if;
  end if;
  amount := coalesce(room.correction,room.original);
  deadline := least(room.expires_at, room.active_at +
    case when room.witness is null then interval '3 minutes' else interval '5 minutes' end);
  return jsonb_build_object('token',secret,'code',code,'joined',room.witness is not null,
    'worker',host <> room.reversed,'deadline',deadline,'joinedAt',room.joined_at,
    'recordedAt',room.recorded_at,'correctedAt',room.corrected_at,'confirmedAt',room.confirmed_at,
    'original',room.original,'amount',amount,'total',case when room.confirmed then amount else 0 end);
end;
$$;
revoke execute on function public.live_room(text,text,integer) from public, authenticated, service_role;
grant execute on function public.live_room(text,text,integer) to anon;

create or replace function public.heartbeat() returns timestamptz
language plpgsql security definer set search_path = '' as $$
begin
  perform private.purge_invitations();
  perform private.purge_pilot_events(now());
  delete from private.live_room where expires_at <= now() or
    active_at <= now() - case when witness is null then interval '3 minutes' else interval '5 minutes' end;
  return now();
end;
$$;
