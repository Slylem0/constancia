create table private.account_deletion_attempt (
  attempt_id uuid primary key default gen_random_uuid(),
  user_id text not null references auth."user"(id) on delete cascade,
  attempted_at timestamptz not null
);
create index on private.account_deletion_attempt (user_id, attempted_at);
alter table private.account_deletion_attempt enable row level security;
revoke all on private.account_deletion_attempt from public, anon, authenticated, service_role;

-- Reserve a slot before contacting Auth. Pending requests occupy slots as well
-- as failures, so concurrent checks cannot bypass the limit.
create function public.reserve_account_deletion_attempt(user_id text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  cutoff timestamptz;
  reservation uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(user_id, 391243));
  if exists (select from private.erased_account e where e.user_id = reserve_account_deletion_attempt.user_id) then
    return null;
  end if;
  cutoff := clock_timestamp() - interval '10 minutes';
  delete from private.account_deletion_attempt a
    where a.user_id = reserve_account_deletion_attempt.user_id and a.attempted_at <= cutoff;
  if (select count(*) from private.account_deletion_attempt a
      where a.user_id = reserve_account_deletion_attempt.user_id) >= 5 then
    return null;
  end if;
  insert into private.account_deletion_attempt (user_id, attempted_at) values (user_id, clock_timestamp())
    returning attempt_id into reservation;
  return reservation;
end;
$$;

create function public.release_account_deletion_attempt(attempt_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from private.account_deletion_attempt a where a.attempt_id = release_account_deletion_attempt.attempt_id
$$;

revoke execute on function public.reserve_account_deletion_attempt(text),
  public.release_account_deletion_attempt(uuid) from public, anon, authenticated, service_role;
grant execute on function public.reserve_account_deletion_attempt(text),
  public.release_account_deletion_attempt(uuid) to service_role;

create function private.clear_account_deletion_attempts() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from private.account_deletion_attempt where user_id = new.user_id;
  return null;
end;
$$;
create trigger clear_account_deletion_attempts after insert on private.erased_account
  for each row execute function private.clear_account_deletion_attempts();
revoke execute on function private.clear_account_deletion_attempts() from public, anon, authenticated, service_role;

alter table private.erased_account
  add column attempts bigint not null default 0,
  add column last_attempt_at timestamptz;

create or replace function public.pending_auth_deletions() returns setof text
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.auth_deletion_sweep as sweep (started_at) values (now())
    on conflict (singleton) do update set started_at = excluded.started_at
    where sweep.started_at <= excluded.started_at - interval '10 minutes';
  if found then
    return query
      with batch as (
        select e.user_id from private.erased_account e
        order by e.last_attempt_at nulls first, e.erased_at, e.user_id limit 20
      )
      update private.erased_account e set attempts = e.attempts + 1, last_attempt_at = now()
      from batch b where e.user_id = b.user_id
      returning e.user_id;
  end if;
end;
$$;
