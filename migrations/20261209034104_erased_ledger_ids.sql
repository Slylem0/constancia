-- Distinguish an erased ID from an existing link that cannot be changed.

create or replace function public.leave_link(link_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
begin
  update public.link set status = 'inactive'
    where id = link_id and witness_id = actor and status = 'active';
  if not found then
    if not exists (select from public.link l where l.id = leave_link.link_id) then
      raise sqlstate 'PT404' using message = 'link_not_found';
    end if;
    raise insufficient_privilege using message = 'active_witness_link_required';
  end if;
  return link_id;
end;
$$;

create or replace function public.record_payment(
  link_id uuid, amount_minor numeric, currency text, paid_on date, method text, origin text default 'manual'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  link_row public.link;
  payment uuid;
begin
  select * into link_row from public.link
    where id = link_id and worker_id = actor and status = 'active' for update;
  if not found then
    if not exists (select from public.link l where l.id = record_payment.link_id) then
      raise sqlstate 'PT404' using message = 'link_not_found';
    end if;
    raise insufficient_privilege using message = 'active_worker_link_required';
  end if;
  perform private.validate_version(actor, amount_minor, currency, paid_on, method, origin);
  insert into public.payment (link_id) values (link_row.id) returning id into payment;
  perform private.insert_version(payment, link_row, 1, actor, amount_minor::bigint, currency, paid_on, method, origin);
  return payment;
end;
$$;

create or replace function private.lock_payment_link(payment uuid, actor text) returns public.link
language plpgsql set search_path = '' as $$
declare
  link_row public.link;
begin
  select v.* into link_row from public.link v join public.payment p on p.link_id = v.id
    where p.id = payment and actor in (v.worker_id, v.witness_id)
      and v.status = 'active' for update of v;
  if not found then
    if not exists (select from public.payment p where p.id = payment) then
      raise sqlstate 'PT404' using message = 'payment_not_found';
    end if;
    raise insufficient_privilege using message = 'active_party_link_required';
  end if;
  return link_row;
end;
$$;
