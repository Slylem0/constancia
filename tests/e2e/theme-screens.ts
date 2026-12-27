import { createHash } from 'node:crypto'
import type { Page } from '@playwright/test'
import { openAs } from './app-next/fixture'

// Spec 024: every page, opened the way a person reaches it, over mocked data and a fixed clock.
type Open = (page: Page) => Promise<unknown>
const content = '{"declared_count":"2","disputed_count":"1","expires_on":"2027-01-31","from_date":"2027-01-01","issued_on":"2027-01-01","months":[{"confirmed_count":"7","month":"2027-01","totals_minor":{"COP":"77000000"}}],"to_date":"2027-01-31","witness_count":"2","witnesses":[{"display_name":"Patricia","new_account":"true","signed_up_on":"2026-12-31"},{"closed_on":"2027-01-01"}],"worker_name":"Marisol"}'
const digest = createHash('sha256').update(content).digest('hex')
const token = 'a'.repeat(42) + 'A'

async function signedOut(page: Page, path: string) {
  await page.route(/\/(auth|rest)\//, route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)
    const body = name === 'methods' ? { magicLink: false, emailOtp: true, social: ['google'] } : null
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto(path)
}
const section = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Account navigation' }).getByRole('button', { name }).click()

export const publicScreens: Record<string, Open> = {
  landing: page => signedOut(page, '/'),
  demo: page => signedOut(page, '/demo'),
  live: page => signedOut(page, '/live'),
  ask: page => signedOut(page, '/ask'),
  share: page => signedOut(page, '/share#v2.20260601.20261130.3.' + Math.floor(Date.now() / 1000)),
  say: page => signedOut(page, '/say'),
  check: page => signedOut(page, '/check'),
  format: page => signedOut(page, '/format'),
  help: page => signedOut(page, '/help'),
  status: page => signedOut(page, '/status'),
  changes: page => signedOut(page, '/changes'),
  privacy: page => signedOut(page, '/privacy'),
  'your-data': page => signedOut(page, '/your-data'),
  'sign-in': page => signedOut(page, '/sign-in'),
  verifier: async page => {
    await page.route('**/rest/rpc/verify_certificate', route =>
      route.fulfill({ json: { status: 'active', content, digest, chain_intact: true } }))
    await page.goto('/v#t=' + token)
    await page.getByRole('table').waitFor()
  },
  'verifier-missing': async page => {
    await signedOut(page, '/v#t=')
    await page.getByText('Certificate not found').waitFor()
  },
  'not-found': page => signedOut(page, '/nowhere'),
}

export const appScreens: Record<string, Open> = {
  payments: async page => {
    await openAs(page, 'marisol')
    await page.getByRole('heading', { name: 'December 2026' }).first().waitFor()
  },
  payment: async page => {
    await openAs(page, 'luz', { path: '/confirm#p=p-01' })
    await page.getByRole('button', { name: 'Confirm payment' }).first().waitFor()
  },
  review: async page => {
    await openAs(page, 'luz')
    await page.getByRole('button', { name: 'Review 4 payments' }).click()
    await page.getByRole('button', { name: 'Tick all', exact: true }).click()
  },
  record: async page => {
    await openAs(page, 'marisol')
    await page.getByRole('button', { name: 'Record payment' }).first().click()
    await page.getByLabel('Payment date').waitFor()
  },
  clients: async page => {
    await openAs(page, 'marisol')
    await section(page, 'clients')
    await page.getByRole('heading', { name: 'My clients' }).waitFor()
  },
  profile: async page => {
    await openAs(page, 'marisol')
    await section(page, 'Profile')
    await page.getByRole('heading', { name: 'Profile' }).waitFor()
  },
  certificate: async page => {
    await openAs(page, 'marisol')
    await page.route('**/prepare_certificate', route => route.fulfill({ json: JSON.parse(content) }))
    await page.route('**/issue_certificate', route =>
      route.fulfill({ json: { id: 'new', token, expires_at: '2027-01-31T15:00:00Z' } }))
    await section(page, 'certificates')
    await page.getByRole('button', { name: 'Issue a certificate' }).click()
    await page.getByRole('button', { name: 'Preview certificate' }).click()
    await page.getByRole('button', { name: 'Issue certificate' }).click()
    await page.getByRole('heading', { name: 'Certificate issued' }).waitFor()
  },
}

/** Lets fonts, reveal effects and lazy parts finish. */
export async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await page.waitForTimeout(500)
}
