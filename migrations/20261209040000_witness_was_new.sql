-- Spec 009 rev. 7, AC-17: keep one non-identifying boolean on the link when the witness
-- deletes their account, so certificates issued afterwards still show the spec 005 AC-16
-- "new account" flag next to "Former witness (account deleted)".
-- NULL means no flag is stored: live links, and links closed before this migration.
alter table public.link add column witness_was_new boolean;
alter table public.link add constraint link_witness_was_new_closed
  check (witness_was_new is null or status = 'closed');

create or replace function private.erase_account_data(actor text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  roles text[];
  consents jsonb;
  counts jsonb;
  record private.deletion_record;
  affected bigint;
  previous_guard text := current_setting('constancia.erasing_account', true);
begin
  -- Lock profiles before links: certificate issuance and pilot events also
  -- lock profiles first, so neither can publish old identity after erasure.
  perform from public.profile p where p.user_id = actor or p.user_id in (
    select l.worker_id from public.link l where l.witness_id = actor
  ) or p.user_id in (
    select l.witness_id from public.link l where l.worker_id = actor
  ) order by p.user_id for update;
  perform from public.link l where actor in (l.worker_id, l.witness_id) order by l.id for update;
  select array_remove(array[
    case when exists (select from public.link l where l.worker_id = actor)
      or exists (select from public.certificate c where c.worker_id = actor) then 'worker' end,
    case when exists (select from public.link l where l.witness_id = actor) then 'witness' end
  ], null) into roles;
  select coalesce(jsonb_agg(jsonb_build_object('kind', consent_type,
    'notice_version', notice_version, 'accepted_at', created_at) order by created_at,id), '[]')
    into consents from private.consent where user_id = actor;
  select jsonb_build_object(
    'witness_links', (select count(*) from public.link where witness_id = actor),
    'research_events', (select count(*) from private.pilot_event e
      join public.payment_version v on v.id = e.version_id
      join public.link l on l.id = v.link_id where actor in (l.worker_id,l.witness_id))
  ) into counts;

  perform set_config('constancia.erasing_account', 'on', true);
  -- This hook also purges events before the witness identity is detached.
  perform private.withdraw_account_certificates(actor);
  delete from private.pilot_event e using public.payment_version v, public.link l
    where e.version_id = v.id and v.link_id = l.id and actor in (l.worker_id,l.witness_id);

  update public.profile p set worker_deleted_notice = true where exists (
    select from public.link l where l.worker_id = actor and l.witness_id = p.user_id
  );
  update public.profile p set witness_deleted_notice = true where exists (
    select from public.link l where l.witness_id = actor and l.worker_id = p.user_id
  );

  delete from private.pilot_demo_seed where actor = any(accounts);
  delete from private.certificate_link cl
    where exists (select from public.certificate c where c.id = cl.certificate_id and c.worker_id = actor)
       or exists (select from public.link l where l.id = cl.link_id and actor in (l.worker_id,l.witness_id));
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('certificate_links', affected);

  delete from private.certificate_summary s using public.certificate c
    where s.certificate_id = c.id and c.worker_id = actor;
  update public.certificate set worker_id = null where worker_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('owned_certificates', affected);

  delete from public.confirmation c using public.payment_version v, public.link l
    where c.version_id = v.id and v.link_id = l.id and l.worker_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('confirmations', affected);
  delete from public.payment_version v using public.link l where v.link_id = l.id and l.worker_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('payment_versions', affected);
  delete from public.payment p using public.link l where p.link_id = l.id and l.worker_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('payments', affected);
  delete from private.consent c where c.user_id = actor or exists (
    select from public.link l where l.id = c.link_id and l.worker_id = actor
  );
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('consents', affected);
  delete from private.invitation i using public.link l
    where i.link_id = l.id and actor in (l.worker_id,l.witness_id);
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('invitations', affected);
  delete from public.link where worker_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('worker_links', affected);
  -- Spec 009 AC-17 (rev. 7): the one fact kept about the witness is whether the account was
  -- new (under 30 days old) at its first confirmation on the link. The expression matches
  -- the certificate snapshot, which computes the same flag for live witnesses.
  update public.link l set witness_id = null, display_name = 'Former witness',
    status = 'closed', accepted_at = null, witness_closed_at = null,
    witness_was_new = coalesce((
      select min(c.created_at) < (
        select coalesce(u."createdAt", p.created_at) + interval '720 hours'
        from public.profile p left join auth."user" u on u.id = p.user_id
        where p.user_id = actor)
      from public.confirmation c join public.payment_version v on v.id = c.version_id
      where v.link_id = l.id and c.role = 'witness' and c.decision = 'confirm' and c.seen_hash = v.hash
    ), false)
    where l.witness_id = actor;
  delete from private.quota_usage where user_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('quota_counters', affected);
  delete from public.profile where user_id = actor;
  get diagnostics affected = row_count;
  counts := counts || jsonb_build_object('profiles', affected);
  perform set_config('constancia.erasing_account', coalesce(previous_guard,''), true);

  insert into private.deletion_record (roles, counts, consents)
    values (roles, counts, consents) returning * into record;
  return jsonb_build_object('deletion_id', record.deletion_id, 'deleted_at', record.deleted_at);
end;
$$;

create or replace function private.certificate_snapshot_base(
  actor text, from_date date, to_date date, link_ids uuid[], validity_days int
) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  worker_name text;
  snapshot jsonb;
begin
  if actor is null then
    raise insufficient_privilege using message = 'sign_in_required';
  end if;
  select name into worker_name from public.profile where user_id = actor and certificate_closed_at is null;
  if not found then
    raise insufficient_privilege using message = 'profile_required';
  end if;
  if position('@' in worker_name) > 0 then
    raise invalid_parameter_value using message = 'certificate_worker_name_required';
  end if;
  if from_date is null or to_date is null or not isfinite(from_date) or not isfinite(to_date)
    or from_date < date '0001-01-01' or to_date > date '9999-12-31' or to_date < from_date
    or to_date >= date_trunc('month', from_date::timestamp) + interval '12 months'
    or validity_days is null or validity_days not in (7,30,90)
    or coalesce(cardinality(link_ids), 0) = 0 then
    raise invalid_parameter_value using message = 'invalid_certificate_selection';
  end if;
  if exists (
    select from unnest(link_ids) as ids(id)
    where not exists (select from public.link l where l.id = ids.id and l.worker_id = actor and (l.witness_id is not null or l.status = 'closed'))
  ) then
    raise insufficient_privilege using message = 'owned_witness_link_required';
  end if;

  with current_payments as materialized (
    select p.link_id, p.paid_on, p.amount_minor, p.currency, p.status,
      date_trunc('month', p.paid_on::timestamp)::date as month
    from public.payment_status p
    where p.link_id = any(link_ids) and p.status <> 'superseded' and p.paid_on between from_date and to_date
  ), monthly_totals as (
    select month, currency, sum(amount_minor)::text as amount
    from current_payments where status = 'confirmed' group by month, currency
  ), totals_by_month as (
    select month, jsonb_object_agg(currency, amount) as totals from monthly_totals group by month
  ), month_counts as (
    select month, count(*) filter (where status = 'confirmed') as confirmed
    from current_payments group by month
  ), witness_links as (
    select l.id, l.witness_id, l.display_name, l.witness_closed_at, l.status, l.witness_was_new, first_confirmation.at,
      coalesce(u."createdAt", p.created_at) as signed_up_at
    from public.link l
    left join public.profile p on p.user_id = l.witness_id
    left join auth."user" u on u.id = l.witness_id
    cross join lateral (
      select min(c.created_at) as at
      from public.confirmation c join public.payment_version v on v.id = c.version_id
      where v.link_id = l.id and c.role = 'witness' and c.decision = 'confirm' and c.seen_hash = v.hash
    ) first_confirmation
    where l.id in (select link_id from current_payments where status = 'confirmed')
  ), witnesses as (
    select distinct on (coalesce(witness_id, id::text))
      display_name, witness_closed_at, status, witness_was_new, at, signed_up_at
    from witness_links order by coalesce(witness_id, id::text), at, id
  )
  select jsonb_build_object(
    'worker_name', worker_name,
    'from_date', to_char(from_date, 'YYYY-MM-DD'), 'to_date', to_char(to_date, 'YYYY-MM-DD'),
    'issued_on', private.certificate_day(now()),
    'expires_on', private.certificate_day(now() + validity_days * interval '24 hours'),
    'declared_count', (select count(*)::text from current_payments where status = 'declared'),
    'disputed_count', (select count(*)::text from current_payments where status = 'disputed'),
    'months', (select jsonb_agg(jsonb_build_object(
        'month', to_char(period.month, 'YYYY-MM'), 'confirmed_count', coalesce(c.confirmed, 0)::text,
        'totals_minor', coalesce(t.totals, '{}'::jsonb)) order by period.month)
      from generate_series(date_trunc('month', from_date::timestamp),
        date_trunc('month', to_date::timestamp), interval '1 month') period(month)
      left join month_counts c using (month)
      left join totals_by_month t using (month)),
    'witness_count', (select count(*)::text from witnesses),
    'witnesses', (select jsonb_agg(
        case when status = 'closed' then jsonb_build_object('former_witness', 'true')
          || case when witness_was_new then jsonb_build_object('new_account', 'true') else '{}'::jsonb end
        when witness_closed_at is null then jsonb_build_object(
          'display_name', display_name, 'signed_up_on', private.certificate_day(signed_up_at),
          'new_account', coalesce(at < signed_up_at + interval '720 hours', false)::text)
        else jsonb_build_object('closed_on', private.certificate_day(witness_closed_at)) end
        order by witness_closed_at nulls first, display_name collate "C", signed_up_at, at, witness_was_new nulls first)
      from witnesses)
  ) into snapshot;
  if snapshot->>'witness_count' = '0' then
    raise invalid_parameter_value using message = 'no_confirmed_payments';
  end if;
  return snapshot;
end;
$$;
