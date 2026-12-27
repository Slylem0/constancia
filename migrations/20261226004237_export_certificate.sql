-- Spec 015 AC-18/20: what the server needs to sign a paper copy for its owner.
--
-- Row level security already limits owners to their own rows. This function exists because the
-- history check and the daily limit live in the private schema, and no function open to
-- `authenticated` reaches both. It reads one certificate, spends one unit of the 'proof' limit
-- and changes nothing else. A refusal rolls the limit back.
--
-- To reverse: drop function public.export_certificate(uuid);
create function public.export_certificate(certificate_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  certificate public.certificate;
begin
  -- One condition for missing and foreign rows, so the answer cannot tell them apart.
  select c.* into certificate from public.certificate c
    where c.id = export_certificate.certificate_id and c.worker_id = actor;
  if not found then
    raise sqlstate 'PT404' using message = 'certificate_not_found';
  end if;
  if private.certificate_status(certificate) <> 'active' or certificate.content is null then
    raise sqlstate 'PT409' using message = 'certificate_inactive';
  end if;
  if not private.consume_quota(actor, 'proof', (now() at time zone 'America/Bogota')::date, 10) then
    raise sqlstate 'PT429' using message = 'export_limit_reached';
  end if;
  -- The same test verify_certificate shows as chain_intact. A signature cannot be taken back,
  -- so a history that fails it is not signed at all.
  if not coalesce((
    select bool_and(exists (
      select from public.link l cross join lateral private.verify_chain(l.id) chain
      where l.id = cl.link_id and chain.status = 'intact' and cardinality(chain.invalid_confirmations) = 0
    ))
    from private.certificate_link cl where cl.certificate_id = certificate.id
  ), false) then
    raise sqlstate 'PT409' using message = 'history_not_intact';
  end if;
  return jsonb_build_object('content', certificate.content, 'digest', certificate.digest,
    'expires_at', certificate.expires_at);
end;
$$;
revoke all on function public.export_certificate(uuid) from public, anon, authenticated, service_role;
grant execute on function public.export_certificate(uuid) to authenticated;
