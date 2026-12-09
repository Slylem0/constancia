create table public.letter (
  id uuid primary key default gen_random_uuid(),
  constancia_id uuid not null references public.certificate(id),
  constancia_digest text not null,
  language text not null check (language in ('en', 'es-CO')),
  purpose text not null check (purpose in ('rent', 'loan', 'school', 'other')),
  origin text not null check (origin in ('ai', 'template')),
  model_id text,
  prompt_version text,
  input_tokens integer not null check (input_tokens >= 0),
  output_tokens integer not null check (output_tokens >= 0),
  final_text text not null check (length(final_text) between 1 and 20000),
  notice text check (notice in ('disabled', 'quota', 'unavailable', 'timeout', 'rejected', 'standard')),
  created_at timestamptz not null default clock_timestamp(),
  check ((origin = 'ai' and model_id = 'amazon.nova-lite-v1:0' and model_id is not null
    and prompt_version is not null and notice is null) or
    (origin = 'template' and model_id is null and prompt_version is null and notice is not null))
);
create index on public.letter (constancia_id, language, purpose, created_at desc, id desc);

create table private.letter_review (
  letter_id uuid primary key references public.letter(id) on delete cascade,
  reviewed_at timestamptz not null default clock_timestamp()
);
alter table private.letter_review enable row level security;
revoke all on private.letter_review from public, anon, authenticated, service_role;
alter table public.letter enable row level security;
revoke all on public.letter from public, anon, authenticated, service_role;
grant select on public.letter to authenticated;
create policy letter_owner_select on public.letter for select to authenticated using (
  exists (select from public.certificate c
    where c.id = constancia_id and c.worker_id = (select auth.uid()) and c.content is not null)
);

create function private.guard_letter() returns trigger
language plpgsql set search_path = '' as $$
declare
  certificate public.certificate;
begin
  if tg_op = 'DELETE' and current_user = pg_get_userbyid(
    (select relowner from pg_catalog.pg_class where oid = tg_relid))
    and current_setting('constancia.erasing_letters', true) = 'on' then
    return old;
  end if;
  if tg_op <> 'INSERT' then
    raise insufficient_privilege using message = 'letter_is_append_only';
  end if;
  select * into certificate from public.certificate c where c.id = new.constancia_id for update;
  if not found or certificate.digest is distinct from new.constancia_digest then
    raise check_violation using message = 'letter_digest_mismatch';
  end if;
  if certificate.content is null or certificate.withdrawn_at is not null or
    certificate.revoked_at is not null or certificate.expires_at <= clock_timestamp() then
    raise sqlstate 'PT409' using message = 'letter_certificate_inactive';
  end if;
  return new;
end;
$$;
create trigger guard_letter before insert or update or delete on public.letter
  for each row execute function private.guard_letter();

create function private.erase_certificate_letters(certificate_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare previous_guard text := current_setting('constancia.erasing_letters', true);
begin
  perform set_config('constancia.erasing_letters', 'on', true);
  delete from public.letter l where l.constancia_id = certificate_id;
  perform set_config('constancia.erasing_letters', coalesce(previous_guard, ''), true);
end;
$$;

create function private.delete_letters_for_worker(worker text) returns void
language plpgsql security definer set search_path = '' as $$
declare certificate_id uuid;
begin
  for certificate_id in select c.id from public.certificate c where c.worker_id = worker order by c.id for update loop
    perform private.erase_certificate_letters(certificate_id);
  end loop;
end;
$$;

create function private.erase_withdrawn_letters() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.erase_certificate_letters(new.id);
  return new;
end;
$$;
create trigger erase_withdrawn_letters after update of content on public.certificate for each row
  when (old.content is not null and new.content is null) execute function private.erase_withdrawn_letters();

create function public.consume_letter_quota(certificate_id uuid, worker text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  certificate public.certificate;
  zone text;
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
  select p.time_zone into strict zone from public.profile p where p.user_id = worker;
  begin
    if not private.consume_quota(worker, 'letter', (moment at time zone zone)::date, 3) or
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

create function public.find_letter(certificate_id uuid, letter_language text, letter_purpose text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(l) || jsonb_build_object('reviewed_at', r.reviewed_at)
  from public.letter l join public.certificate c on c.id = l.constancia_id
  left join private.letter_review r on r.letter_id = l.id
  where c.worker_id = auth.uid() and c.content is not null and l.constancia_id = certificate_id
    and l.language = letter_language and l.purpose = letter_purpose
  order by l.created_at desc, l.id desc limit 1
$$;

create function public.store_letter(worker text, replace_existing boolean, draft jsonb) returns jsonb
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
  insert into public.letter (constancia_id, constancia_digest, language, purpose, origin, model_id,
    prompt_version, input_tokens, output_tokens, final_text, notice)
  values (candidate.constancia_id, candidate.constancia_digest, candidate.language, candidate.purpose,
    candidate.origin, candidate.model_id, candidate.prompt_version, candidate.input_tokens,
    candidate.output_tokens, candidate.final_text, candidate.notice) returning * into saved;
  return to_jsonb(saved) || jsonb_build_object('reviewed_at', null);
end;
$$;

create function public.review_letter(id uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  certificate public.certificate;
  reviewed timestamptz;
begin
  select c.* into certificate from public.certificate c join public.letter l on l.constancia_id = c.id
    where l.id = review_letter.id and c.worker_id = auth.uid() for update of c;
  if not found then raise sqlstate 'PT404' using message = 'letter_not_found'; end if;
  if certificate.content is null or certificate.withdrawn_at is not null or
    certificate.revoked_at is not null or certificate.expires_at <= clock_timestamp() then
    raise sqlstate 'PT409' using message = 'letter_certificate_inactive';
  end if;
  insert into private.letter_review (letter_id) values (id) on conflict do nothing;
  select r.reviewed_at into strict reviewed from private.letter_review r where r.letter_id = review_letter.id;
  return reviewed;
end;
$$;

revoke execute on function private.guard_letter(), private.erase_certificate_letters(uuid),
  private.delete_letters_for_worker(text), private.erase_withdrawn_letters()
  from public, anon, authenticated, service_role;
revoke execute on function public.consume_letter_quota(uuid,text), public.store_letter(text,boolean,jsonb),
  public.find_letter(uuid,text,text), public.review_letter(uuid) from public, anon, authenticated, service_role;
grant execute on function public.consume_letter_quota(uuid,text), public.store_letter(text,boolean,jsonb) to service_role;
grant execute on function public.find_letter(uuid,text,text), public.review_letter(uuid) to authenticated;
