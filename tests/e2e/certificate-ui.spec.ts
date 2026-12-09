import { createHash } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import type { Certificate } from '../../src/lib/verifier/certificate'
import { canonicalize } from '../../src/lib/verifier/integrity'

const worker = { id: 'worker', email: 'worker@example.test', emailVerified: true }
const token = 'qjFgYUqaKHLOUqw-IKOdP7K7llCJa99QxYz012345_A'
const links = [
  { id: 'link-a', worker_id: worker.id, witness_id: 'w-a', display_name: 'Mrs. Patricia', status: 'active',
    created_at: '2026-10-01T12:00:00Z', accepted_at: '2026-10-01T12:00:00Z' },
  { id: 'link-b', worker_id: worker.id, witness_id: 'w-b', display_name: 'Mr. Luis', status: 'inactive',
    created_at: '2026-09-01T12:00:00Z', accepted_at: '2026-09-01T12:00:00Z' },
  { id: 'link-c', worker_id: worker.id, witness_id: null, display_name: 'Pending Person', status: 'invited',
    created_at: '2026-12-01T12:00:00Z', accepted_at: null },
]
const snapshot: Certificate = {
  worker_name: 'Marisol', from_date: '2026-10-01', to_date: '2026-12-09', issued_on: '2026-12-09',
  expires_on: '2027-01-08', declared_count: '1', disputed_count: '0', witness_count: '1',
  witnesses: [{ display_name: 'Mrs. Patricia', signed_up_on: '2026-10-01', new_account: 'false' }],
  months: [
    { month: '2026-10', confirmed_count: '0', totals_minor: {} },
    { month: '2026-11', confirmed_count: '0', totals_minor: {} },
    { month: '2026-12', confirmed_count: '7', totals_minor: { COP: '77000000' } },
  ],
}
type Row = { id: string; status: string; short_code: string; from_date: string; to_date: string
  witnesses: unknown; expires_at: string; witness_withdrawal: boolean }

async function mock(page: Page, options: { locale?: string; rows?: Row[]; rpcError?: Record<string, string> } = {}) {
  const writes: { name: string; body: Record<string, unknown> }[] = []
  const rows = structuredClone(options.rows ?? [])
  const session = { user: worker, session: { id: 'session', userId: worker.id, token: 'mock', expiresAt: '2099-01-01T00:00:00Z' } }
  await page.route(/\/(auth|rest)\//, async route => {
    const request = route.request()
    const name = new URL(request.url()).pathname.split('/').at(-1)!
    const body = request.postDataJSON() as Record<string, unknown> | null
    const reply = (json: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(json) })
    if (body && !['get-session', 'token', 'my_profile', 'list_certificates'].includes(name)) writes.push({ name, body })
    const error = options.rpcError?.[name]
    if (error) return reply({ message: error, code: '22023' }, 400)
    switch (name) {
      case 'get-session': return reply(session)
      case 'token': {
        const claims = Buffer.from(JSON.stringify({ sub: worker.id, email: worker.email, exp: 4102444800 })).toString('base64url')
        return reply({ token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` })
      }
      case 'my_profile': return reply([{ user_id: worker.id, name: 'Marisol', locale: options.locale ?? 'en', time_zone: 'America/Bogota' }])
      case 'link': return reply(links)
      case 'payment': return reply([])
      case 'list_certificates': return reply(rows)
      case 'prepare_certificate': return reply(snapshot)
      case 'issue_certificate': {
        rows.unshift({ id: 'new', status: 'active', short_code: String(body?.digest).slice(0, 16).toUpperCase().match(/.{4}/g)!.join('-'),
          from_date: '2026-10-01', to_date: '2026-12-09', witnesses: snapshot.witnesses, expires_at: '2027-01-08T15:00:00Z', witness_withdrawal: false })
        return reply({ id: 'new', token, expires_at: '2027-01-08T15:00:00Z' })
      }
      case 'revoke_certificate': {
        const row = rows.find(entry => entry.id === body?.id)
        if (row) row.status = 'revoked'
        return reply('2026-12-09T16:00:00Z')
      }
      default: return reply(null)
    }
  })
  return writes
}

async function screenshot(page: Page, name: string, project: string) {
  if (process.env.CONSTANCIA_SCREENSHOTS) {
    await page.screenshot({ path: `${process.env.CONSTANCIA_SCREENSHOTS}/${project}-${name}.png`, fullPage: true })
  }
}

async function axe(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
}

test('005 AC-1/5/6/14/18: issue a certificate, then share it by WhatsApp, QR and print', async ({ page }, info) => {
  const writes = await mock(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await expect(page.getByText('You haven\'t issued any certificates yet.')).toBeVisible()
  await screenshot(page, 'certificates-empty', info.project.name)
  await page.getByRole('button', { name: 'Issue a certificate' }).click()
  await expect(page.getByRole('checkbox', { name: 'Mrs. Patricia' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: /Mr\. Luis/ })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: /Pending Person/ })).toHaveCount(0)
  await expect(page.getByRole('radio', { name: '30 days' })).toBeChecked()
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date())
  const [year, month] = today.split('-').map(Number)
  await expect(page.getByLabel('From')).toHaveValue(new Date(Date.UTC(year, month - 3, 1)).toISOString().slice(0, 10))
  await expect(page.getByLabel('To')).toHaveValue(today)
  await page.getByRole('checkbox', { name: /Mr\. Luis/ }).uncheck()
  await page.getByRole('radio', { name: '90 days' }).check()
  await page.getByLabel('From').fill('2026-10-01')
  await page.getByLabel('To').fill('2026-12-09')
  await axe(page)
  await screenshot(page, 'certificate-form', info.project.name)
  await page.getByRole('button', { name: 'Preview certificate' }).click()
  await expect(page.getByRole('heading', { name: 'Review before issuing' })).toBeVisible()
  await expect(page.getByText('COP 770,000')).toBeVisible()
  await axe(page)
  await screenshot(page, 'certificate-preview', info.project.name)
  await page.getByRole('button', { name: 'Issue certificate' }).click()

  await expect(page.getByRole('heading', { name: 'Certificate issued' })).toBeVisible()
  const url = new URL('/v#t=' + token, page.url()).href
  const share = await page.getByRole('link', { name: 'Share on WhatsApp' }).getAttribute('href')
  expect(decodeURIComponent(new URL(share!).searchParams.get('text')!)).toContain(url)
  await expect(page.getByRole('img', { name: 'QR code to open the verification page' })).toBeVisible()
  await expect(page.getByText('Anyone with this link or QR can see this certificate until January 8, 2027.')).toBeVisible()
  await expect(page.getByText('this link is shown only once')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeVisible()
  const content = canonicalize(snapshot)
  const digest = createHash('sha256').update(content).digest('hex')
  await expect(page.getByText(digest)).toBeVisible()
  await axe(page)
  await screenshot(page, 'certificate-issued', info.project.name)
  await page.getByLabel('Document language').selectOption('es-CO')
  await expect(page.getByRole('heading', { name: 'Constancia de pagos confirmados por ambas partes' })).toBeVisible()
  await expect(page.getByText('$ 770.000')).toBeVisible()
  await expect(page.getByText(digest)).toBeVisible()

  const selection = { from_date: '2026-10-01', to_date: '2026-12-09', link_ids: ['link-a'], validity_days: 90 }
  expect(writes).toEqual([
    { name: 'prepare_certificate', body: selection },
    { name: 'issue_certificate', body: { ...selection, content, digest } },
  ])
  await page.getByRole('button', { name: 'Go to my certificates' }).click()
  await expect(page.getByText(digest.slice(0, 16).toUpperCase().match(/.{4}/g)!.join('-'))).toBeVisible()
  await expect(page.getByText(token)).toHaveCount(0)
})

test('005 AC-1: invalid selections are caught before any request', async ({ page }) => {
  const writes = await mock(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await page.getByRole('button', { name: 'Issue a certificate' }).click()
  await page.getByLabel('From').fill('2025-11-01')
  await page.getByLabel('To').fill('2026-12-09')
  await page.getByRole('button', { name: 'Preview certificate' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('12 months at most')
  await page.getByLabel('From').fill('2026-10-01')
  await page.getByRole('checkbox', { name: 'Mrs. Patricia' }).uncheck()
  await page.getByRole('checkbox', { name: /Mr\. Luis/ }).uncheck()
  await page.getByRole('button', { name: 'Preview certificate' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Choose at least one witness.')
  expect(writes).toEqual([])
})

test('005 AC-11: a period with no confirmed payments explains why nothing was issued', async ({ page }) => {
  const writes = await mock(page, { rpcError: { prepare_certificate: 'no_confirmed_payments' } })
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await page.getByRole('button', { name: 'Issue a certificate' }).click()
  await page.getByRole('button', { name: 'Preview certificate' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('There are no payments confirmed by both parties in this period')
  expect(writes.map(write => write.name)).toEqual(['prepare_certificate'])
})

test('005 AC-13: the daily limit is explained and nothing is shown as issued', async ({ page }) => {
  await mock(page, { rpcError: { issue_certificate: 'certificate_daily_limit' } })
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await page.getByRole('button', { name: 'Issue a certificate' }).click()
  await page.getByRole('button', { name: 'Preview certificate' }).click()
  await page.getByRole('button', { name: 'Issue certificate' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('You\'ve reached today\'s certificate limit')
  await expect(page.getByRole('heading', { name: 'Certificate issued' })).toHaveCount(0)
})

const row = (id: string, status: string, extra: Partial<Row> = {}): Row => ({
  id, status, short_code: '4413-6FA3-55B3-678A', from_date: '2026-10-01', to_date: '2026-12-09',
  witnesses: [{ display_name: 'Mrs. Patricia', signed_up_on: '2026-10-01', new_account: 'false' }],
  expires_at: '2027-01-08T15:00:00Z', witness_withdrawal: false, ...extra,
})

test('005 AC-7/8/15: the list shows every status, revokes an active one and flags a withdrawal', async ({ page }, info) => {
  const writes = await mock(page, { rows: [row('1', 'active'), row('2', 'expired'),
    row('3', 'withdrawn', { witnesses: null, witness_withdrawal: true, short_code: '0000-1111-2222-3333' })] })
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await expect(page.getByText('A witness closed their account. Issue a new certificate.')).toBeVisible()
  await expect(page.getByText('Expired', { exact: true })).toBeVisible()
  await expect(page.getByText('Withdrawn', { exact: true })).toBeVisible()
  await expect(page.getByText('October 1, 2026 to December 9, 2026').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Revoke', exact: true })).toHaveCount(1)
  await axe(page)
  await screenshot(page, 'certificates-list', info.project.name)
  await page.getByRole('button', { name: 'Revoke', exact: true }).click()
  await expect(page.getByText('Anyone who opens the link will only see that it was revoked.')).toBeVisible()
  await page.getByRole('button', { name: 'Revoke certificate' }).click()
  await expect(page.getByText('Certificate revoked.')).toBeVisible()
  await expect(page.getByText('Revoked by you', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Revoke', exact: true })).toHaveCount(0)
  expect(writes).toEqual([{ name: 'revoke_certificate', body: { id: '1' } }])
})

test('005 AC-14/15: the certificate screens are fully translated to es-CO', async ({ page }, info) => {
  await mock(page, { locale: 'es-CO', rows: [row('3', 'withdrawn', { witnesses: null, witness_withdrawal: true })] })
  await page.goto('/')
  await page.getByRole('button', { name: 'Mis constancias' }).click()
  await expect(page.getByText('Una persona testigo cerró su cuenta. Emite una constancia nueva.')).toBeVisible()
  await expect(page.getByText('Retirada', { exact: true })).toBeVisible()
  await screenshot(page, 'certificates-list-es', info.project.name)
  await page.getByRole('button', { name: 'Emitir una constancia' }).click()
  await expect(page.getByRole('radio', { name: '30 días' })).toBeChecked()
  await page.getByRole('button', { name: 'Ver la constancia' }).click()
  await page.getByRole('button', { name: 'Emitir constancia' }).click()
  await expect(page.getByRole('heading', { name: 'Constancia emitida' })).toBeVisible()
  await expect(page.getByText('Cualquier persona con este enlace o QR puede ver esta constancia hasta el')).toBeVisible()
  await axe(page)
  await screenshot(page, 'certificate-issued-es', info.project.name)
})
