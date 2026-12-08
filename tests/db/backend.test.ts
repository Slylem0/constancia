import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test } from 'vitest'

function localSettings() {
  try {
    const { local } = JSON.parse(readFileSync('amplify.local.json', 'utf8'))
    const endpoint = new URL(local.endpoint)
    const mail = new URL(local.mail_url)
    for (const url of [endpoint, mail]) {
      if (url.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(url.hostname)) {
        throw new Error('Expected loopback URLs')
      }
    }
    return { endpoint: endpoint.origin, mail: mail.origin }
  } catch (error) {
    throw new Error('Start the local Amplify backend with npm run dev before running the DB tests.', { cause: error })
  }
}

function query(sql: string) {
  execFileSync('aws', ['amplifygen3', 'local', 'db', 'query', sql], { stdio: 'pipe' })
}

test('AC-4/5: Mailpit OTP yields a user JWT and the Data API enforces RLS and RPC grants', async () => {
  const { endpoint, mail } = localSettings()
  const id = randomUUID().replaceAll('-', '')
  const name = `harness_${id}`
  const email = `${id}@example.test`
  const user = createClient(endpoint, 'hpk_v1.local')
  const anon = createClient(endpoint, 'hpk_v1.local')

  try {
    const sent = await user.auth.emailOtp.sendVerificationOtp({ email })
    expect(sent.error).toBeNull()

    let otp: string | undefined
    await expect.poll(async () => {
      const search = new URL('/api/v1/search', mail)
      search.searchParams.set('query', `to:${email}`)
      const inbox = await fetch(search, { signal: AbortSignal.timeout(3_000) })
      expect(inbox.ok).toBe(true)
      const { messages } = await inbox.json()
      const message = messages?.[0]
      if (!message) return
      const detail = await fetch(new URL(`/api/v1/message/${message.ID}`, mail), {
        signal: AbortSignal.timeout(3_000),
      })
      expect(detail.ok).toBe(true)
      const { Text, Subject } = await detail.json()
      otp = `${Text} ${Subject}`.match(/\b\d{6}\b/)?.[0]
      return Boolean(otp)
    }, { timeout: 8_000 }).toBe(true)
    if (!otp) throw new Error('Mailpit did not receive a six-digit sign-in code.')

    const signedIn = await user.auth.signIn.emailOtp({ email, otp })
    expect(signedIn.error).toBeNull()
    const session = signedIn.data?.session
    expect(session?.access_token).toBeTruthy()
    const owner = session?.user.id
    if (!owner || !/^[a-zA-Z0-9_-]+$/.test(owner)) throw new Error('Unexpected test user ID.')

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
      const existingUser = execFileSync('aws', [
        'amplifygen3', 'local', 'db', 'query',
        `select 1 from auth."user" where email = '${email}'`,
      ], { encoding: 'utf8' })
      if (JSON.parse(existingUser).length > 0) {
        execFileSync('aws', ['amplifygen3', 'local', 'backend', 'user', 'delete', '--email', email, '--yes'])
      }
    }
  }
})
