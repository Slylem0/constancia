create or replace function public.heartbeat() returns timestamptz
language plpgsql security definer set search_path = '' as $$
begin
  perform private.purge_invitations();
  return now();
end;
$$;

revoke execute on function public.heartbeat() from public, authenticated;
grant execute on function public.heartbeat() to anon;
