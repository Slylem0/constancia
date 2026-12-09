import { randomUUID } from 'node:crypto'
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect, test } from 'vitest'
import { deleteUser, localSettings, query, signIn } from './local'

test('ADR-003 AC-4: a private foreign key to managed auth supports delete cascade', () => {
  expect(query(`select confdeltype, convalidated from pg_constraint
    where conrelid = to_regclass('private.erased_account')
      and confrelid = 'auth."user"'::regclass and contype = 'f'`))
    .toEqual([{ confdeltype: 'c', convalidated: 't' }])
  expect(query(`select c.conname from pg_constraint c
    join pg_namespace n on n.oid = c.connamespace
    where n.nspname in ('public', 'private') and c.confrelid = 'auth."user"'::regclass
      and c.contype = 'f' and c.confdeltype not in ('c', 'n')`)).toEqual([])
})

test('ADR-003 AC-4: the SDK admin delete removes the auth user and its private tombstone', async () => {
  const { endpoint, mail } = localSettings()
  const email = `erased-${randomUUID()}@example.test`
  const userId = await signIn(createClient(endpoint, 'hpk_v1.local'), email, mail)
  try {
    query(`insert into private.erased_account (user_id) values ('${userId}')`)
    const admin = createServerAdmin({ baseUrl: `${endpoint}/auth` })
    expect((await admin.deleteUser({ userId })).error).toBeNull()
    expect(query(`select id from auth."user" where id = '${userId}'`)).toEqual([])
    expect(query(`select user_id from private.erased_account where user_id = '${userId}'`)).toEqual([])
  } finally {
    deleteUser(email)
  }
})

test('ADR-003 AC-2: email OTP resolves an account initially created without an OTP', async () => {
  const { endpoint, mail } = localSettings()
  const email = `existing-${randomUUID()}@example.test`
  const admin = createServerAdmin({ baseUrl: `${endpoint}/auth` })
  try {
    const created = await admin.createUser({ email, name: 'Existing account', data: { emailVerified: true } })
    expect(created.error).toBeNull()
    expect(created.data?.user?.id).toBeTruthy()
    expect(await signIn(createClient(endpoint, 'hpk_v1.local'), email, mail)).toBe(created.data?.user?.id)
  } finally {
    deleteUser(email)
  }
})
