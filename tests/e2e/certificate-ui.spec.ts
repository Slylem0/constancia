import { voices, spoken } from "./speech"
import { createHash } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import type { Certificate } from '../../src/lib/verifier/certificate'
import { canonicalize } from '../../src/lib/verifier/integrity'

const worker = { id: 'worker', email: 'worker@example.test', emailVerified: true }
const token = 'qjFgYUqaKHLOUqw-IKOdP7K7llCJa99QxYz012345_A'
const links = [
  { id: 'link-a', worker_id: worker.id, witness_id: 'w-a', display_name: 'Karen Hughes', status: 'active',
    created_at: '2026-10-01T12:00:00Z', accepted_at: '2026-10-01T12:00:00Z' },
  { id: 'link-b', worker_id: worker.id, witness_id: 'w-b', display_name: 'Mr. Luis', status: 'inactive',
    created_at: '2026-09-01T12:00:00Z', accepted_at: '2026-09-01T12:00:00Z' },
  { id: 'link-c', worker_id: worker.id, witness_id: null, display_name: 'Pending Person', status: 'invited',
    created_at: '2026-12-01T12:00:00Z', accepted_at: null },
]
const snapshot: Certificate = {
  worker_name: 'Emily Carter', from_date: '2026-10-01', to_date: '2026-12-09', issued_on: '2026-12-09',
  expires_on: '2027-01-08', declared_count: '1', disputed_count: '0', witness_count: '1',
  witnesses: [{ display_name: 'Karen Hughes', signed_up_on: '2026-10-01', new_account: 'false' }],
  months: [
    { month: '2026-10', confirmed_count: '0', totals_minor: {} },
    { month: '2026-11', confirmed_count: '0', totals_minor: {} },
    { month: '2026-12', confirmed_count: '7', totals_minor: { COP: '77000000' } },
  ],
}
type Row = { id: string; status: string; short_code: string; from_date: string; to_date: string
  witnesses: unknown; expires_at: string; witness_withdrawal: boolean }
// Spec 013: the list prepare_certificate adds when asked for it and a confirmed payment has an ending.
const references = [
  { amount_minor: '11000000', currency: 'COP', paid_on: '2026-12-02', reference: '4821' },
  { amount_minor: '11000000', currency: 'COP', paid_on: '2026-12-09', reference: 'M7K2' },
]

async function mock(page: Page, options: { locale?: string; rows?: Row[]; rpcError?: Record<string, string>
  references?: Certificate['references'] } = {}) {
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
      case 'my_profile': return reply([{ user_id: worker.id, name: 'Emily Carter', locale: options.locale ?? 'en', time_zone: 'America/Bogota' }])
      case 'link': return reply(links)
      case 'payment': return reply([])
      case 'list_certificates': return reply(rows)
      case 'prepare_certificate': return reply(body?.include_references === true && options.references
        ? { ...snapshot, references: options.references } : snapshot)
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
  // 023 AC-7: the screen says a landlord can ask, and where.
  await expect(page.getByRole('link', { name: 'See how to ask' })).toHaveAttribute('href', '/ask')
  await screenshot(page, 'certificates-empty', info.project.name)
  await page.getByRole('button', { name: 'Issue a certificate' }).click()
  await expect(page.getByRole('checkbox', { name: 'Karen Hughes' })).toBeChecked()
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

  const selection = { from_date: '2026-10-01', to_date: '2026-12-09', link_ids: ['link-a'], validity_days: 90, include_references: false }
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
  await page.getByRole('checkbox', { name: 'Karen Hughes' }).uncheck()
  await page.getByRole('checkbox', { name: /Mr\. Luis/ }).uncheck()
  await page.getByRole('button', { name: 'Preview certificate' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Choose at least one client.')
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
  witnesses: [{ display_name: 'Karen Hughes', signed_up_on: '2026-10-01', new_account: 'false' }],
  expires_at: '2027-01-08T15:00:00Z', witness_withdrawal: false, ...extra,
})

test('005 AC-7/8/15: the list shows every status, revokes an active one and flags a withdrawal', async ({ page }, info) => {
  const writes = await mock(page, { rows: [row('1', 'active'), row('2', 'expired'),
    row('3', 'withdrawn', { witnesses: null, witness_withdrawal: true, short_code: '0000-1111-2222-3333' })] })
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await expect(page.getByText('A client closed their account. Issue a new certificate.')).toBeVisible()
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
  await expect(page.getByText('Un cliente cerró su cuenta. Emite una constancia nueva.')).toBeVisible()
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

const top = async (locator: ReturnType<Page['locator']>) => (await locator.boundingBox())!.y

test('013 AC-19: the worker includes payment references, previews them as the verifier will, and issues them', async ({ page }, info) => {
  const writes = await mock(page, { references })
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await expect(page.getByText('A certificate shows someone your payments confirmed by both parties, as monthly totals. They see individual payments only if you include payment references.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Issue a certificate' }).click()
  const option = page.getByRole('checkbox', { name: 'Include payment references' })
  await expect(option).not.toBeChecked()
  await expect(option).toHaveAccessibleDescription('Adds the date, amount and reference ending of each confirmed payment that has one, so the person can find them in your app. Without this, they see only monthly totals.')
  expect(await top(option)).toBeGreaterThan(await top(page.getByText('After this period the link no longer shows your certificate.')))
  expect(await top(option)).toBeLessThan(await top(page.getByRole('button', { name: 'Preview certificate' })))
  await page.getByRole('checkbox', { name: /Mr\. Luis/ }).uncheck()
  await page.getByLabel('From').fill('2026-10-01')
  await page.getByLabel('To').fill('2026-12-09')
  await option.check()
  await page.getByRole('button', { name: 'Preview certificate' }).click()
  const sheet = page.locator('article.certificate-sheet')
  await expect(sheet.getByRole('heading', { name: 'Payment references' })).toBeVisible()
  await expect(sheet.getByText('Confirmed payments with a reference: 2 of 7', { exact: true })).toBeVisible()
  await expect(sheet.getByRole('table', { name: 'Payment references' }).locator('tbody tr')).toHaveText([
    /December 2, 2026\s*COP 110,000\s*4821/, /December 9, 2026\s*COP 110,000\s*M7K2/])
  await expect(page.getByText('No confirmed payment in this period has a reference.')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  await axe(page)
  await page.getByRole('button', { name: 'Change selection' }).click()
  await expect(option).toBeChecked()
  await page.getByRole('button', { name: 'Preview certificate' }).click()
  await page.getByRole('button', { name: 'Issue certificate' }).click()
  await expect(page.getByRole('heading', { name: 'Certificate issued' })).toBeVisible()
  await expect(page.locator('.print-area').getByRole('heading', { name: 'Payment references' })).toBeVisible()
  await page.getByLabel('Document language').selectOption('es-CO')
  await expect(page.locator('.print-area').getByRole('table', { name: 'Referencias de pago' }).locator('tbody tr')).toHaveText([
    /2 de diciembre de 2026\s*\$ 110\.000\s*4821/, /9 de diciembre de 2026\s*\$ 110\.000\s*M7K2/])
  const selection = { from_date: '2026-10-01', to_date: '2026-12-09', link_ids: ['link-a'], validity_days: 30, include_references: true }
  const content = canonicalize({ ...snapshot, references })
  expect(writes).toEqual([
    { name: 'prepare_certificate', body: selection },
    { name: 'prepare_certificate', body: selection },
    { name: 'issue_certificate', body: { ...selection, content, digest: createHash('sha256').update(content).digest('hex') } },
  ])
  await screenshot(page, 'certificate-references-issued', info.project.name)
})

test('013 AC-19: with the option on and no ending in the period, the preview says so and the list is left out', async ({ page }) => {
  const writes = await mock(page, { locale: 'es-CO' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Mis constancias' }).click()
  await page.getByRole('button', { name: 'Emitir una constancia' }).click()
  await page.getByRole('checkbox', { name: 'Incluir referencias de pago' }).check()
  await page.getByRole('button', { name: 'Ver la constancia' }).click()
  await expect(page.getByText('Ningún pago confirmado de este periodo tiene referencia.', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Referencias de pago' })).toHaveCount(0)
  await axe(page)
  await page.getByRole('button', { name: 'Emitir constancia' }).click()
  await expect(page.getByRole('heading', { name: 'Constancia emitida' })).toBeVisible()
  const issued = writes.find(write => write.name === 'issue_certificate')!.body
  expect(issued.include_references).toBe(true)
  expect(JSON.parse(String(issued.content))).not.toHaveProperty('references')
  expect(issued.content).toBe(canonicalize(snapshot))
})

test('021 AC-2 listen before issuing', async ({ page }, info) => {
  await voices(page)
  await mock(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await page.getByRole('button', { name: 'Issue a certificate' }).click()
  await page.evaluate(() => window.audioTest.ready())
  const listen = page.getByRole('button', { name: 'Listen', exact: true })
  await listen.click()
  expect(await spoken(page)).toContain('Karen Hughes')
  await page.screenshot({ path: `/tmp/read-aloud/${info.project.name}-certificate.png`, fullPage: true })
  await page.getByRole('button', { name: 'Preview certificate' }).click()
  await expect(page.locator('.certificate-sheet')).toBeVisible()
  await listen.click()
  expect(await spoken(page)).toContain('seven hundred seventy thousand')
  await page.screenshot({ path: `/tmp/read-aloud/${info.project.name}-preview.png`, fullPage: true })
})
