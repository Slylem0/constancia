-- Rebuild demo-era hashes while the identity columns still identify each party.
-- Rewriting is limited to this migration; normal ledger updates stay forbidden.
alter table public.payment_version disable trigger prevent_changes;
alter table public.confirmation disable trigger prevent_changes;

do $$
declare
  ledger public.link;
  entry public.payment_version;
  previous_hash text;
  previous_entry_hash text;
begin
  for ledger in select * from public.link order by id for update loop
    previous_hash := 'GENESIS';
    for entry in select * from public.payment_version where link_id = ledger.id order by seq loop
      previous_entry_hash := entry.hash;
      entry.author_id := case when entry.author_id = ledger.worker_id then 'worker'
        when entry.author_id = ledger.witness_id then 'witness' end;
      entry.prev_hash := previous_hash;
      entry.hash := private.hash_version(entry);
      update public.payment_version
        set author_id = entry.author_id, prev_hash = entry.prev_hash, hash = entry.hash
        where id = entry.id;
      update public.confirmation set signer_id = role,
        seen_hash = case when seen_hash = previous_entry_hash then entry.hash else 'INVALID' end
        where version_id = entry.id;
      previous_hash := entry.hash;
    end loop;
    update public.link set last_hash = previous_hash where id = ledger.id;
  end loop;
end;
$$;

alter table public.payment_version enable trigger prevent_changes;
alter table public.confirmation enable trigger prevent_changes;
alter table public.payment_version add constraint payment_version_author_role
  check (author_id in ('worker', 'witness'));
alter table public.confirmation add constraint confirmation_signer_role check (signer_id = role);

-- A closed link retains the worker and the payment history, with neither a
-- witness identity nor shared erasure timestamp.
alter table public.link drop constraint link_status_check,
  drop constraint link_check1, drop constraint link_check2,
  add constraint link_parties_by_status check (
    (status in ('invited', 'closed') and witness_id is null and accepted_at is null)
    or (status in ('active', 'inactive') and witness_id is not null and accepted_at is not null)
  );

create or replace function private.insert_version(
  payment uuid, link_row public.link, number int, actor text,
  amount bigint, currency text, paid_on date, method text, origin text
) returns uuid
language plpgsql set search_path = '' as $$
declare
  version public.payment_version;
  author_role text := case when actor = link_row.worker_id then 'worker' else 'witness' end;
begin
  insert into public.payment_version (payment_id, link_id, number, amount_minor, currency,
    paid_on, method, origin, author_id)
    values (payment, link_row.id, number, amount, currency, paid_on, method, origin, author_role)
    returning * into version;
  insert into public.confirmation (version_id, signer_id, role, decision, seen_hash)
    values (version.id, author_role, author_role, 'confirm', version.hash);
  return version.id;
end;
$$;

create or replace function public.respond_to_version(version_id uuid, seen_hash text, decision text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  payment uuid;
  link_row public.link;
  current_version public.payment_version;
  signer_role text;
  previous public.confirmation;
  response uuid;
begin
  select v.payment_id into payment from public.payment_version v where v.id = version_id;
  link_row := private.lock_payment_link(payment, actor);
  current_version := private.current_version_for_payment(payment);
  signer_role := case when actor = link_row.witness_id then 'witness' else 'worker' end;
  if signer_role = current_version.author_id and version_id = current_version.id then
    raise insufficient_privilege using message = 'other_party_required';
  end if;
  if version_id is distinct from current_version.id or seen_hash is distinct from current_version.hash then
    raise sqlstate 'PT409' using message = 'payment_changed';
  end if;

  if decision is null or (decision <> 'confirm' and not (decision = 'unrecognized' and signer_role = 'witness')) then
    raise invalid_parameter_value using message = 'invalid_decision';
  end if;
  select c.* into previous from public.confirmation c
    where c.version_id = current_version.id and c.role = signer_role;
  if found then
    if previous.decision is distinct from decision or previous.seen_hash is distinct from seen_hash then
      raise sqlstate 'PT409' using message = 'decision_already_recorded';
    end if;
    return previous.id;
  end if;
  insert into public.confirmation (version_id, signer_id, role, decision, seen_hash)
    values (current_version.id, signer_role, signer_role, decision, seen_hash) returning id into response;
  return response;
end;
$$;
