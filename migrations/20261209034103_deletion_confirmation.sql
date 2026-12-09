-- A normal authenticated JWT must not be enough to call the erasure RPC
-- directly. The server issues a short-lived, one-use proof after email OTP.
create table private.account_deletion_proof (
  user_id text primary key references auth."user"(id) on delete cascade,
  digest text not null check (digest ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null
);
alter table private.account_deletion_proof enable row level security;
revoke all on private.account_deletion_proof from public, anon, authenticated, service_role;

create function public.account_deletion_identity() returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_build_object('id', id, 'email', email)
  from auth."user" where id = (select private.require_user())
$$;

create function public.authorize_account_deletion(user_id text, code_digest text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(user_id, 391243));
  if exists (select from private.erased_account e where e.user_id = authorize_account_deletion.user_id) then
    raise insufficient_privilege using message = 'account_deleted';
  end if;
  insert into private.account_deletion_proof values (user_id, code_digest, now() + interval '1 minute')
  on conflict on constraint account_deletion_proof_pkey
  do update set digest = excluded.digest, expires_at = excluded.expires_at;
end;
$$;

create or replace function public.delete_my_account() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  proof text := current_setting('request.headers', true)::jsonb->>'x-constancia-deletion-proof';
begin
  delete from private.account_deletion_proof
    where user_id = actor and expires_at > now() and digest = encode(sha256(convert_to(proof,'UTF8')),'hex');
  if not found then
    raise insufficient_privilege using message = 'deletion_code_required';
  end if;
  return private.erase_account(actor);
end;
$$;

revoke execute on function public.account_deletion_identity(),
  public.authorize_account_deletion(text,text) from public, anon, authenticated, service_role;
grant execute on function public.account_deletion_identity() to authenticated;
grant execute on function public.authorize_account_deletion(text,text) to service_role;

create function private.clear_deletion_proof() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from private.account_deletion_proof where user_id = new.user_id;
  return null;
end;
$$;
create trigger clear_deletion_proof after insert on private.erased_account
  for each row execute function private.clear_deletion_proof();
revoke execute on function private.clear_deletion_proof() from public, anon, authenticated, service_role;
