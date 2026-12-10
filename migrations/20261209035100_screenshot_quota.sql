-- Only the SSR service can debit usage, after authenticating the caller as the worker.
create function public.consume_screenshot_quota(link_id uuid, worker text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  moment timestamptz;
begin
  perform 1 from public.link l where l.id = link_id
    and l.worker_id = worker and l.status = 'active' for update;
  if not found then raise insufficient_privilege using message = 'active_worker_link_required'; end if;
  moment := clock_timestamp();

  begin
    if not private.consume_quota(worker, 'screenshot', (moment at time zone 'America/Bogota')::date, 10)
      or not private.consume_quota('*', 'letter', (moment at time zone 'UTC')::date, 100) then
      raise sqlstate 'PT429';
    end if;
  exception when sqlstate 'PT429' then
    return false;
  end;
  return true;
end;
$$;

revoke execute on function public.consume_screenshot_quota(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.consume_screenshot_quota(uuid, text) to service_role;
