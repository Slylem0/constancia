-- Keep the accepted identifiers in sync with the notices shown at signup and invitation acceptance.
create or replace function private.validate_notice(notice_version text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if notice_version collate pg_catalog."C" is distinct from '2026-12-07' then
    raise invalid_parameter_value using message = 'invalid_notice_version';
  end if;
end;
$$;
