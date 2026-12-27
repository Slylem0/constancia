-- Spec 019. Account erasure deletes the payment and its replay data together.
create table private.payment_request (
  author text not null,
  key uuid not null,
  content jsonb not null,
  payment_id uuid not null references public.payment(id) on delete cascade,
  primary key (author, key)
);
alter table private.payment_request enable row level security;
revoke all on private.payment_request from public, anon, authenticated, service_role;

drop function public.record_payment(uuid,numeric,text,date,text,text,text);
create or replace function public.record_payment(
  link_id uuid, amount_minor numeric, currency text, paid_on date, method text, origin text default 'manual', reference text default null,
  request_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor text := private.require_user();
  link_row public.link;
  payment uuid;
  prior private.payment_request;
  payload jsonb;
begin
  if request_id is not null then
    payload := jsonb_build_array(link_id, amount_minor, currency, paid_on, method, origin, reference);
    -- Serialize even requests that name different links. Replays precede validation and quota.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor || request_id::text, 0));
    select * into prior from private.payment_request r
      where r.author = actor and r.key = record_payment.request_id;
    if found then
      if prior.content is distinct from payload then
        raise sqlstate 'PT409' using message = 'request_mismatch';
      end if;
      return prior.payment_id;
    end if;
  end if;
  select * into link_row from public.link
    where id = link_id and worker_id = actor and status = 'active' for update;
  if not found then
    if not exists (select from public.link l where l.id = record_payment.link_id) then
      raise sqlstate 'PT404' using message = 'link_not_found';
    end if;
    raise insufficient_privilege using message = 'active_worker_link_required';
  end if;
  perform private.validate_version(actor, amount_minor, currency, paid_on, method, origin);
  reference := private.normalize_reference(method, reference);
  insert into public.payment (link_id) values (link_row.id) returning id into payment;
  perform private.insert_version(payment, link_row, 1, actor, amount_minor::bigint, currency, paid_on, method, origin, reference);
  if request_id is not null then
    insert into private.payment_request values (actor, request_id, payload, payment);
  end if;
  return payment;
end;
$$;

revoke all on function public.record_payment(uuid,numeric,text,date,text,text,text,uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.record_payment(uuid,numeric,text,date,text,text,text,uuid) to authenticated;
