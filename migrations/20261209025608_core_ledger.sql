create schema if not exists private;

create table public.profile (
  user_id    text primary key default auth.uid(),
  name     text not null check (char_length(btrim(name)) between 1 and 80),
  locale     text not null default 'en' check (locale in ('en', 'es-CO')),
  time_zone text not null default 'America/Bogota',
  created_at  timestamptz not null default now()
);

create table public.link (
  id             uuid primary key default gen_random_uuid(),
  worker_id text not null references public.profile(user_id),
  witness_id     text references public.profile(user_id),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40 and display_name !~ '[[:digit:]@]'),
  status         text not null default 'invited' check (status in ('invited','active','inactive')),
  created_at      timestamptz not null default now(),
  accepted_at    timestamptz,
  last_seq     bigint not null default 0,
  last_hash    text   not null default 'GENESIS',
  check (witness_id is null or witness_id <> worker_id),
  check ((status = 'invited') = (witness_id is null and accepted_at is null)),
  check ((witness_id is null) = (accepted_at is null))
);
create index on public.link (worker_id);
create index on public.link (witness_id);

create table private.invitation (
  token_hash  text primary key,
  link_id  uuid not null unique references public.link(id) on delete cascade,
  expires_at   timestamptz not null,
  used_at    timestamptz
);

create table public.payment (
  id          uuid primary key default gen_random_uuid(),
  link_id  uuid not null references public.link(id),
  recorded_at timestamptz not null default now(),
  unique (id, link_id)
);

create table public.payment_version (
  id            uuid primary key default gen_random_uuid(),
  payment_id       uuid not null,
  link_id    uuid not null references public.link(id),
  number        int  not null check (number >= 1),
  seq           bigint not null check (seq > 0),
  amount_minor   bigint not null check (amount_minor > 0),
  currency        text not null check (currency in ('PEN','MXN','COP','CLP','ARS','USD')),
  paid_on    date not null,
  method        text not null check (method in ('cash','wallet','transfer','other')),
  origin        text not null default 'manual' check (origin in ('manual','ai_suggested')),
  author_id      text not null,
  created_at     timestamptz not null default now(),
  prev_hash text not null,
  hash          text not null,
  foreign key (payment_id, link_id) references public.payment(id, link_id),
  unique (payment_id, number),
  unique (link_id, seq),
  unique (link_id, prev_hash)
);

create table public.confirmation (
  id           uuid primary key default gen_random_uuid(),
  version_id   uuid not null references public.payment_version(id),
  signer_id  text not null,
  role          text not null check (role in ('worker','witness')),
  decision     text not null check (decision in ('confirm','unrecognized')),
  seen_hash   text not null,
  created_at    timestamptz not null default now(),
  unique (version_id, role)
);

create table public.certificate (
  id              uuid primary key default gen_random_uuid(),
  worker_id  text not null,
  token_hash      text not null unique,
  content       text not null,
  digest          text not null check (digest ~ '^[0-9a-f]{64}$'),
  issued_at      timestamptz not null default now(),
  expires_at       timestamptz not null,
  revoked_at     timestamptz
);

create table private.quota_usage (
  user_id text not null, action text not null, quota_date date not null, used_count int not null default 0,
  primary key (user_id, action, quota_date)
);

create table private.consent (
  id bigint generated always as identity primary key,
  user_id text not null,
  consent_type text not null check (consent_type in ('signup', 'witness_link')),
  notice_version text not null,
  created_at timestamptz not null default now(),
  link_id uuid references public.link(id),
  check ((consent_type = 'witness_link') = (link_id is not null))
);

create index on public.payment (link_id);
create index on public.certificate (worker_id);
create index on private.consent (link_id);
create index on private.invitation (expires_at) where used_at is null;

alter table public.profile enable row level security;
alter table public.link enable row level security;
alter table public.payment enable row level security;
alter table public.payment_version enable row level security;
alter table public.confirmation enable row level security;
alter table public.certificate enable row level security;
alter table private.invitation enable row level security;
alter table private.quota_usage enable row level security;
alter table private.consent enable row level security;

revoke all on schema private from public, anon, authenticated;
revoke all on public.profile, public.link, public.payment, public.payment_version,
  public.confirmation, public.certificate from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;

create function private.my_links() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.link where (select auth.uid()) in (worker_id, witness_id)
$$;

grant execute on function private.my_links() to authenticated;

create policy profile_select on public.profile for select to authenticated using (
  user_id = (select auth.uid()) or exists (
    select from public.link v where v.id in (select private.my_links())
      and profile.user_id in (v.worker_id, v.witness_id)
  )
);
create policy link_select on public.link for select to authenticated using (
  (select auth.uid()) in (worker_id, witness_id)
);
create policy payment_select on public.payment for select to authenticated using (
  link_id in (select private.my_links())
);
create policy payment_version_select on public.payment_version for select to authenticated using (
  link_id in (select private.my_links())
);
create policy confirmation_select on public.confirmation for select to authenticated using (
  exists (select from public.payment_version v where v.id = version_id)
);
create policy certificate_select on public.certificate for select to authenticated using (
  worker_id = (select auth.uid())
);

-- Profile settings and consent are private. The own-profile RPC returns settings.
grant select (user_id, name, created_at) on public.profile to authenticated;
grant select on public.link, public.payment, public.payment_version,
  public.confirmation, public.certificate to authenticated;

create function private.prevent_changes() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise insufficient_privilege using message = 'immutable_record';
end;
$$;

create trigger prevent_changes before update or delete on public.payment
  for each row execute function private.prevent_changes();
create trigger prevent_changes before update or delete on public.payment_version
  for each row execute function private.prevent_changes();
create trigger prevent_changes before update or delete on public.confirmation
  for each row execute function private.prevent_changes();
create trigger prevent_changes before update or delete on private.consent
  for each row execute function private.prevent_changes();
create trigger prevent_changes before update or delete on public.certificate
  for each row when (old.revoked_at is not null)
  execute function private.prevent_changes();
create trigger prevent_certificate_edits before update on public.certificate
  for each row when (
    new.revoked_at is distinct from now() or
    row(new.id, new.worker_id, new.token_hash, new.content, new.digest, new.issued_at, new.expires_at)
      is distinct from
    row(old.id, old.worker_id, old.token_hash, old.content, old.digest, old.issued_at, old.expires_at)
  ) execute function private.prevent_changes();
create trigger prevent_certificate_deletion before delete on public.certificate
  for each row execute function private.prevent_changes();

-- Fixed ASCII keys are in RFC 8785 order. Each value is escaped as a JSON string.
create function private.hash_version(version public.payment_version) returns text
language sql stable set search_path = '' as $$
  select encode(sha256(convert_to(
    '{"amount_minor":' || to_json(version.amount_minor::text)::text ||
    ',"author_id":' || to_json(version.author_id)::text ||
    ',"created_at":' || to_json(to_char(version.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))::text ||
    ',"currency":' || to_json(version.currency)::text ||
    ',"method":' || to_json(version.method)::text ||
    ',"number":' || to_json(version.number::text)::text ||
    ',"paid_on":' || to_json(to_char(version.paid_on, 'YYYY-MM-DD'))::text ||
    ',"payment_id":' || to_json(version.payment_id::text)::text ||
    ',"prev_hash":' || to_json(version.prev_hash)::text ||
    ',"v":"constancia/payment_version/1"}', 'UTF8')), 'hex')
$$;

create function private.chain_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  select last_seq + 1, last_hash into strict new.seq, new.prev_hash
    from public.link where id = new.link_id for update;
  new.created_at := now();
  new.hash := private.hash_version(new);
  update public.link set last_seq = new.seq, last_hash = new.hash
    where id = new.link_id;
  return new;
end;
$$;

create trigger chain_version before insert on public.payment_version
  for each row execute function private.chain_version();

create function private.verify_chain(link_id uuid)
returns table (status text, seq bigint, invalid_confirmations uuid[])
language plpgsql stable set search_path = '' as $$
declare
  link_row public.link;
  version public.payment_version;
  previous_hash text := 'GENESIS';
  expected_seq bigint := 1;
  calculated_hash text;
  first_broken bigint;
begin
  select * into strict link_row from public.link where id = verify_chain.link_id;
  for version in select v.* from public.payment_version v
    where v.link_id = link_row.id order by v.seq
  loop
    calculated_hash := private.hash_version(version);
    if version.seq <> expected_seq or version.prev_hash <> previous_hash
       or version.hash is distinct from calculated_hash then
      first_broken := coalesce(first_broken, expected_seq);
    end if;
    previous_hash := version.hash;
    expected_seq := version.seq + 1;
  end loop;
  if link_row.last_seq <> expected_seq - 1 or link_row.last_hash <> previous_hash then
    first_broken := coalesce(first_broken, case when link_row.last_seq < expected_seq - 1
      then link_row.last_seq + 1 else greatest(expected_seq - 1, 1) end);
  end if;
  return query
    select case when first_broken is null then 'intact' else 'broken' end,
      coalesce(first_broken, expected_seq - 1),
      array(select c.id from public.confirmation c join public.payment_version v on v.id = c.version_id
        where v.link_id = link_row.id and c.seen_hash is distinct from private.hash_version(v)
        order by c.id);
end;
$$;

create view public.payment_status with (security_invoker = true) as
select p.id as payment_id, v.id as version_id, v.link_id, p.recorded_at,
  v.number, v.seq, v.amount_minor, v.currency, v.paid_on, v.method, v.origin,
  v.author_id, v.created_at, v.hash, l.display_name,
  case
    when v.number < max(v.number) over (partition by p.id) then 'superseded'
    when decisions.disputed then 'disputed'
    when decisions.confirmed = 2 then 'confirmed'
    else 'declared'
  end as status
from public.payment p
join public.payment_version v on v.payment_id = p.id
join public.link l on l.id = p.link_id
cross join lateral (
  select bool_or(c.role = 'witness' and c.decision = 'unrecognized') as disputed,
    count(*) filter (where c.decision = 'confirm') as confirmed
  from public.confirmation c where c.version_id = v.id and c.seen_hash = v.hash
) decisions;

revoke all on public.payment_status from public, anon, authenticated;
grant select on public.payment_status to authenticated;
revoke execute on all functions in schema private from public, anon;
