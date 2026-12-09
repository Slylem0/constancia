drop function private.delete_letters_for_worker(text);

create table private.letter_open_reservation (
  certificate_id uuid not null references public.certificate(id) on delete cascade,
  language text not null check (language in ('en', 'es-CO')),
  purpose text not null check (purpose in ('rent', 'loan', 'school', 'other')),
  expires_at timestamptz not null,
  primary key (certificate_id, language, purpose)
);
alter table private.letter_open_reservation enable row level security;
revoke all on private.letter_open_reservation from public, anon, authenticated, service_role;

create or replace function public.consume_letter_quota(certificate_id uuid, worker text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  certificate public.certificate;
  moment timestamptz;
begin
  select * into certificate from public.certificate c
    where c.id = certificate_id and c.worker_id = worker for update;
  if not found then raise sqlstate 'PT404' using message = 'letter_not_found'; end if;
  moment := clock_timestamp();
  if certificate.content is null or certificate.withdrawn_at is not null or
    certificate.revoked_at is not null or certificate.expires_at <= moment then
    raise sqlstate 'PT409' using message = 'letter_certificate_inactive';
  end if;
  begin
    if not private.consume_quota(worker, 'letter', (moment at time zone 'America/Bogota')::date, 3) or
      not private.consume_quota('*', 'letter', (moment at time zone 'UTC')::date, 100) then
      raise sqlstate 'PT429';
    end if;
  exception when sqlstate 'PT429' then
    -- Roll back the worker increment if the global limit rejects the request.
    return false;
  end;
  return true;
end;
$$;

-- The certificate lock covers the cache check, quota debit, and reservation together.
-- The reservation outlives the request deadline, without holding a database transaction open during inference.
create function public.reserve_letter_open(certificate_id uuid, worker text, letter_language text, letter_purpose text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  certificate public.certificate;
  moment timestamptz;
begin
  select * into certificate from public.certificate c
    where c.id = certificate_id and c.worker_id = worker for update;
  if not found then raise sqlstate 'PT404' using message = 'letter_not_found'; end if;
  moment := clock_timestamp();
  if certificate.content is null or certificate.withdrawn_at is not null or
    certificate.revoked_at is not null or certificate.expires_at <= moment then
    raise sqlstate 'PT409' using message = 'letter_certificate_inactive';
  end if;
  if exists (select from public.letter l where l.constancia_id = certificate.id
    and l.language = letter_language and l.purpose = letter_purpose) then
    return 'stored';
  end if;
  if exists (select from private.letter_open_reservation r where r.certificate_id = certificate.id
    and r.language = letter_language and r.purpose = letter_purpose and r.expires_at > moment) then
    return 'pending';
  end if;
  if not public.consume_letter_quota(certificate.id, worker) then return 'limited'; end if;

  insert into private.letter_open_reservation (certificate_id, language, purpose, expires_at)
    values (certificate.id, letter_language, letter_purpose, moment + interval '30 seconds')
    on conflict on constraint letter_open_reservation_pkey do update set expires_at = excluded.expires_at;
  return 'allowed';
end;
$$;
revoke execute on function public.reserve_letter_open(uuid,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.reserve_letter_open(uuid,text,text,text) to service_role;

create or replace function public.store_letter(worker text, replace_existing boolean, draft jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  candidate public.letter := jsonb_populate_record(null::public.letter, draft);
  certificate public.certificate;
  saved public.letter;
  reviewed timestamptz;
begin
  select * into certificate from public.certificate c
    where c.id = candidate.constancia_id and c.worker_id = worker for update;
  if not found then raise sqlstate 'PT404' using message = 'letter_not_found'; end if;
  if certificate.content is null or certificate.withdrawn_at is not null or
    certificate.revoked_at is not null or certificate.expires_at <= clock_timestamp() then
    raise sqlstate 'PT409' using message = 'letter_certificate_inactive';
  end if;
  if not replace_existing then
    select l.* into saved from public.letter l where l.constancia_id = candidate.constancia_id
      and l.language = candidate.language and l.purpose = candidate.purpose
      order by l.created_at desc, l.id desc limit 1;
    if found then
      select r.reviewed_at into reviewed from private.letter_review r where r.letter_id = saved.id;
      return to_jsonb(saved) || jsonb_build_object('reviewed_at', reviewed);
    end if;
  end if;
  if not private.consume_quota(worker, 'letter_row', (clock_timestamp() at time zone 'America/Bogota')::date, 20) then
    raise sqlstate 'PT429' using message = 'letter_row_daily_limit';
  end if;
  insert into public.letter (constancia_id, constancia_digest, language, purpose, origin, model_id,
    prompt_version, input_tokens, output_tokens, final_text, notice)
  values (candidate.constancia_id, candidate.constancia_digest, candidate.language, candidate.purpose,
    candidate.origin, candidate.model_id, candidate.prompt_version, candidate.input_tokens,
    candidate.output_tokens, candidate.final_text, candidate.notice) returning * into saved;
  delete from private.letter_open_reservation r where r.certificate_id = saved.constancia_id
    and r.language = saved.language and r.purpose = saved.purpose;
  return to_jsonb(saved) || jsonb_build_object('reviewed_at', null);
end;
$$;

create or replace function private.erase_withdrawn_letters() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.erase_certificate_letters(new.id);
  delete from private.letter_open_reservation r where r.certificate_id = new.id;
  return new;
end;
$$;
