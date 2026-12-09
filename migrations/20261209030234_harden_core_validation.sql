-- PostgreSQL's ICU collation recognizes decimal digits across scripts.
create function private.validate_display_name() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.display_name collate pg_catalog."und-x-icu" ~ '(^[[:space:]]*$|[[:digit:]@])' then
    raise invalid_parameter_value using message = 'invalid_witness_name';
  end if;
  return new;
end;
$$;

revoke execute on function private.validate_display_name() from public, anon, authenticated;
create trigger validate_display_name before insert or update of display_name on public.link
  for each row execute function private.validate_display_name();

create index on public.payment_version (payment_id, link_id);

create or replace function private.validate_notice(notice_version text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if notice_version is null or notice_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$' then
    raise invalid_parameter_value using message = 'invalid_notice_version';
  end if;
end;
$$;

create or replace function private.verify_chain(link_id uuid)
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
  if link_row.last_seq <> expected_seq - 1 then
    first_broken := coalesce(first_broken, least(expected_seq, link_row.last_seq + 1));
  elsif link_row.last_hash <> previous_hash then
    first_broken := coalesce(first_broken, greatest(expected_seq - 1, 1));
  end if;
  return query
    select case when first_broken is null then 'intact' else 'broken' end,
      coalesce(first_broken, expected_seq - 1),
      array(select c.id from public.confirmation c join public.payment_version v on v.id = c.version_id
        where v.link_id = link_row.id and c.seen_hash is distinct from private.hash_version(v)
        order by c.id);
end;
$$;
