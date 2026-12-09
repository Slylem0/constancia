import { randomUUID } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test } from 'vitest'

import { deleteUser, localSettings, query, signIn } from './local'

test('AC-001-1/5: Mailpit OTP yields a user JWT and the Data API enforces RLS and RPC grants', async () => {
  const { endpoint, mail } = localSettings()
  const id = randomUUID().replaceAll('-', '')
  const name = `harness_${id}`
  const email = `${id}@example.test`
  const user = createClient(endpoint, 'hpk_v1.local')
  const anon = createClient(endpoint, 'hpk_v1.local')

  try {
    const owner = await signIn(user, email, mail)

    // These objects exist only in the local stack for this test run.
    query(`
      create table public.${name} (owner_id text primary key);
      alter table public.${name} enable row level security;
      grant select on public.${name} to anon, authenticated;
      create policy own_row on public.${name} for select to authenticated
        using (owner_id = (select auth.uid()));
      insert into public.${name} values ('${owner}'), ('another-owner');
      create function public.${name}() returns text language sql stable
        set search_path = '' as $$ select auth.uid() $$;
      revoke execute on function public.${name}() from public, anon;
      grant execute on function public.${name}() to authenticated;
      notify pgrst, 'reload schema';
    `)

    const rows = await user.from(name).select('owner_id')
    expect(rows.error).toBeNull()
    expect(rows.data).toEqual([{ owner_id: owner }])

    const anonymousRows = await anon.from(name).select('owner_id')
    expect(anonymousRows.error).toBeNull()
    expect(anonymousRows.data).toEqual([])

    const rpc = await user.rpc(name)
    expect(rpc.error).toBeNull()
    expect(rpc.data).toBe(owner)
    expect((await anon.rpc(name)).error?.code).toBe('42501')
  } finally {
    try {
      query(`drop function if exists public.${name}(); drop table if exists public.${name};`)
    } finally {
      deleteUser(email)
    }
  }
})
