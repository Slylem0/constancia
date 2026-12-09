create table private.erased_account (
  user_id text primary key references auth."user"(id) on delete cascade,
  erased_at timestamptz not null default now()
);
alter table private.erased_account enable row level security;
revoke all on private.erased_account from public, anon, authenticated, service_role;
