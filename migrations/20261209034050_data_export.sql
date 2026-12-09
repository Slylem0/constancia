-- Read the two caller-owned fields that are outside the public RLS tables.
create function public.my_data_export_identity() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'email', u.email,
    'signed_up_at', u."createdAt",
    'consents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'type', c.consent_type, 'notice_version', c.notice_version,
        'accepted_at', c.created_at, 'link_id', c.link_id
      ) order by c.created_at, c.id)
      from private.consent c where c.user_id = u.id
    ), '[]'::jsonb)
  )
  from auth."user" u where u.id = (select auth.uid())
$$;

create function public.export_my_data() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with caller as (
    select auth.uid() as id, public.my_data_export_identity() as identity
  ), own_links as (
    select l.*, case when l.worker_id = caller.id then 'worker' else 'witness' end as own_role,
      case when l.worker_id = caller.id then l.display_name
        when position('@' in worker.name) = 0 then worker.name end as other_name
    from public.link l
    cross join caller
    left join public.profile worker on worker.user_id = l.worker_id
    where caller.id in (l.worker_id, l.witness_id)
  ), certificates as (
    select c.id, c.issued_at, c.expires_at, c.revoked_at, c.withdrawn_at, c.digest, c.content, summary.value as summary from public.certificate c
    cross join caller
    join jsonb_array_elements(public.list_certificates()) summary(value)
      on summary.value->>'id' = c.id::text
    where c.worker_id = caller.id
  )
  select jsonb_build_object(
    'profile', jsonb_build_object(
      'email', caller.identity->'email', 'signed_up_at', caller.identity->'signed_up_at',
      'name', profile.name, 'language', profile.locale, 'time_zone', profile.time_zone
    ),
    'consents', caller.identity->'consents',
    'links', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'display_name', l.display_name, 'other_party_name', l.other_name,
        'role', l.own_role, 'status', l.status, 'created_at', l.created_at,
        'accepted_at', l.accepted_at, 'payments', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', p.id, 'recorded_at', p.recorded_at, 'status', current_payment.status,
            'versions', coalesce((
              select jsonb_agg(jsonb_build_object(
                'version_number', v.number, 'amount_minor', v.amount_minor::text,
                'currency', v.currency, 'payment_date', v.paid_on, 'method', v.method,
                'origin', v.origin, 'created_at', v.created_at, 'status', v.status,
                'author', case when v.author_id in (caller.id, l.own_role) then 'you' else l.other_name end,
                'confirmations', coalesce((
                  select jsonb_agg(jsonb_build_object(
                    'role', c.role, 'decision', c.decision, 'created_at', c.created_at,
                    'author', case when c.role = l.own_role then 'you' else l.other_name end
                  ) order by c.created_at, c.role)
                  from public.confirmation c where c.version_id = v.version_id
                ), '[]'::jsonb)
              ) order by v.number)
              from public.payment_status v where v.payment_id = p.id
            ), '[]'::jsonb)
          ) order by p.recorded_at, p.id)
          from public.payment p
          join public.payment_status current_payment on current_payment.payment_id = p.id
            and current_payment.status <> 'superseded'
          where p.link_id = l.id
        ), '[]'::jsonb)
      ) order by l.created_at, l.id)
      from own_links l
    ), '[]'::jsonb),
    'certificates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'from_date', c.summary->'from_date', 'to_date', c.summary->'to_date',
        'short_code', c.summary->'short_code', 'status', c.summary->'status',
        'issued_at', c.issued_at, 'expires_at', c.expires_at, 'revoked_at', c.revoked_at,
        'withdrawn_at', c.withdrawn_at, 'digest', c.digest, 'content', c.content::jsonb
      ) order by c.issued_at, c.id) from certificates c
    ), '[]'::jsonb),
    'letters', '[]'::jsonb
  )
  from caller
  left join lateral public.my_profile() profile on true
  where caller.identity is not null
$$;

revoke execute on function public.my_data_export_identity(), public.export_my_data()
  from public, anon, authenticated, service_role;
grant execute on function public.my_data_export_identity(), public.export_my_data() to authenticated;
