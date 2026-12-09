-- Run before the role rewrite replaces the original signer IDs.
do $$
begin
  -- A checkout that already applied the role rewrite has no legacy IDs to inspect.
  if not exists (
    select from pg_constraint where conrelid = 'public.confirmation'::regclass
      and conname = 'confirmation_signer_role'
  ) and exists (
    select from public.confirmation c
    join public.payment_version v on v.id = c.version_id
    join public.link l on l.id = v.link_id
    where c.signer_id is distinct from
      case c.role when 'worker' then l.worker_id when 'witness' then l.witness_id end
  ) then
    raise check_violation using message = 'legacy_confirmation_signer_role_mismatch';
  end if;
end;
$$;
