import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { expect } from 'vitest'

export function localSettings() {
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

export function query(sql: string) {
  const output = execFileSync('aws', ['amplifygen3', 'local', 'db', 'query', sql], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  })
  return JSON.parse(output || '[]')
}

export async function signIn(user: ReturnType<typeof createClient>, email: string, mail: string) {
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
  return owner
}

export function deleteUser(email: string) {
  const existingUser = execFileSync('aws', [
    'amplifygen3', 'local', 'db', 'query',
    `select 1 from auth."user" where email = '${email}'`,
  ], { encoding: 'utf8' })
  if (JSON.parse(existingUser).length > 0) {
    execFileSync('aws', ['amplifygen3', 'local', 'backend', 'user', 'delete', '--email', email, '--yes'])
  }
}
