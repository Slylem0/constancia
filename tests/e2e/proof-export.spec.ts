import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { bytes, encode, type Body } from '../../src/lib/proof/check'
import { pack, payload, summaryOf } from '../../src/lib/proof/summary'
import type { Certificate } from '../../src/lib/verifier/certificate'

// The service worker would fetch /check around the interception that pins the throwaway key.
test.use({ serviceWorkers: 'block' })

const id = '763612e1-ea34-4549-9105-e730ae45d786'
const name = 'Zoë <img src=x onerror="window.hacked=1"> Ñandú'
const content: Certificate = {
  worker_name: name, from_date: '2026-10-01', to_date: '2026-12-01', issued_on: '2026-12-01',
  expires_on: '2098-12-31', declared_count: '1', disputed_count: '0', witness_count: '1',
  witnesses: [{ display_name: '<b>Karen Hughes</b>', signed_up_on: '2026-10-01', new_account: 'false' }],
  months: [{ month: '2026-10', confirmed_count: '4', totals_minor: { COP: '44000000', USD: '1050' } }],
}
const { privateKey, publicKey } = generateKeyPairSync('ed25519')

function paper(expiresAt = '2098-12-31T15:00:00.123Z', certificate = content) {
  const body: Body = { version: 'constancia-1', kid: '1', content: certificate, expiresAt }
  const file = { ...body, signature: sign(null, bytes(body), privateKey).toString('base64url') }
  const summary = summaryOf(file, createHash('sha256').update(encode(certificate)).digest('hex'), 1)
  return { file, fragment: pack(summary, sign(null, payload(summary), privateKey)) }
}

/** Serve /check as a build that pins this run's throwaway key. Nothing in the app allows this. */
async function pinned(page: Page) {
  const pin = JSON.stringify({ key: publicKey.export({ format: 'jwk' }).x, until: '2099-01-01T00:00:00Z' })
  await page.route(/\/check$/, async route => {
    const response = await route.fetch()
    const html = await response.text()
    const mark = '{\\"sample\\":\\"'
    expect(html).toContain(mark)
    await route.fulfill({ response, body: html.replaceAll(mark, `{\\"1\\":${pin.replaceAll('"', '\\"')},\\"sample\\":\\"`) })
  })
}

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

const file = (value: unknown) => ({ name: 'constancia.json', mimeType: 'application/json', buffer: Buffer.from(encode(value as Body)) })

test('015 AC-17/22 a genuine file shows what was signed, as text, with its limits', async ({ page }, info) => {
  await pinned(page)
  await page.goto('/check')
  const input = page.locator('input[type=file]')
  await input.setInputFiles(file(paper().file))
  const result = page.getByRole('region', { name: 'What this file says' })
  await expect(result).toContainText(name)
  await expect(result).toContainText('<b>Karen Hughes</b>')
  await expect(result).toContainText('COP 440,000')
  await expect(result.locator('code')).toHaveText(/^[A-F0-9]{4}(-[A-F0-9]{4}){3}$/)
  await expect(result.locator('img, b')).toHaveCount(0)
  expect(await page.evaluate(() => Reflect.get(window, 'hacked'))).toBeUndefined()
  await expect(page.locator('footer .proof-seal.whole')).toContainText('Constancia issued this content')
  await expect(result).toContainText('cannot tell if the certificate was revoked')
  await expect(result.getByRole('link', { name: 'Open online check' })).toHaveAttribute('href', '/v')
  await fits(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  if (process.env.CONSTANCIA_SCREENSHOTS) await page.screenshot({ path: `${process.env.CONSTANCIA_SCREENSHOTS}/${info.project.name}-check-file.png`, fullPage: true })

  // A genuine but expired file still shows its content, never a whole seal.
  await input.setInputFiles(file(paper('2026-12-02T00:00:00Z').file))
  await expect(page.locator('footer .proof-seal.broken')).toContainText('has expired')
  await expect(result).toContainText(name)
  const edited = paper().file
  edited.content = { ...content, worker_name: 'Someone Else' }
  await input.setInputFiles(file(edited))
  await expect(page.locator('footer .proof-seal.broken')).toContainText('does not match')
  await expect(result).toHaveCount(0)
})

test('015 AC-17/22 AC-24 a genuine QR shows the signed name and asks to compare it', async ({ page }, info) => {
  await pinned(page)
  await page.goto('/check#' + paper().fragment)
  const arrival = page.locator('.arrival')
  await expect(arrival.locator('.proof-seal.whole')).toContainText('Constancia signed these figures')
  await expect(arrival).toContainText('COP 440,000')
  await expect(arrival.getByRole('heading', { name, exact: true })).toBeVisible()
  await expect(arrival.locator('img')).toHaveCount(0)
  await expect(arrival).toContainText('did not check it against an ID')
  await expect(arrival).toContainText('cannot tell if the certificate was revoked')
  await expect(arrival.getByRole('link', { name: 'Open online check' })).toHaveAttribute('href', '/v')
  await fits(page)
  if (process.env.CONSTANCIA_SCREENSHOTS) await page.screenshot({ path: `${process.env.CONSTANCIA_SCREENSHOTS}/${info.project.name}-check-qr.png`, fullPage: true })
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(arrival).toContainText('no lo comprobó con un documento de identidad')
  // The app that ships pins no issuer, so the same QR is worth nothing there.
  await page.unroute(/\/check$/)
  await page.reload()
  await expect(arrival.locator('.proof-seal.broken')).toBeVisible()
  await expect(arrival.locator('article')).toHaveCount(0)
})

test('015 AC-24 the longest unbroken name stays inside a phone screen', async ({ page }) => {
  await pinned(page)
  const long = 'W'.repeat(80)
  await page.goto('/check#' + paper(undefined, { ...content, worker_name: long }).fragment)
  await expect(page.locator('.arrival').getByRole('heading', { name: long })).toBeVisible()
  await fits(page)
})

test('015 AC-14 a device clock before the certificate existed gets its own warning', async ({ page }) => {
  await pinned(page)
  await page.clock.setFixedTime(new Date('2001-01-01T00:00:00Z'))
  await page.goto('/check#' + paper().fragment)
  await expect(page.locator('.arrival .proof-seal.broken')).toContainText('date on this device')
  await expect(page.locator('.arrival article')).toHaveCount(0)
})

const worker = { id: 'worker', email: 'worker@example.test', emailVerified: true }

async function signedIn(page: Page, options: { two?: boolean; enabled?: boolean; status?: number; locale?: string } = {}) {
  const posts: { body: unknown; authorization?: string }[] = []
  const row = (certificate: string, status: string) => ({ id: certificate, status, short_code: 'C321-C321-C321-C321',
    from_date: content.from_date, to_date: content.to_date, witnesses: content.witnesses,
    expires_at: '2098-12-31T15:00:00Z', witness_withdrawal: false })
  await page.route(/\/(auth|rest)\//, async route => {
    const reply = (json: unknown) => route.fulfill({ json })
    switch (new URL(route.request().url()).pathname.split('/').at(-1)) {
      case 'sign-out': return reply({ success: true })
      case 'get-session': return reply({ user: worker, session: { id: 'session', userId: worker.id, token: 'mock', expiresAt: '2099-01-01T00:00:00Z' } })
      case 'token': {
        const claims = Buffer.from(JSON.stringify({ sub: worker.id, email: worker.email, exp: 4102444800 })).toString('base64url')
        return reply({ token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` })
      }
      case 'my_profile': return reply([{ user_id: worker.id, name: 'Emily Carter', locale: options.locale ?? 'en', time_zone: 'America/Bogota' }])
      case 'list_certificates': return reply([row(id, 'active'), ...(options.two ? [row('second', 'active')] : []), row('expired-row', 'expired'), row('revoked-row', 'revoked')])
      case 'link': case 'payment': return reply([])
      default: return reply(null)
    }
  })
  await page.route('**/api/proof', async route => {
    const request = route.request()
    if (request.method() === 'GET') return route.fulfill({ json: { enabled: options.enabled ?? true } })
    posts.push({ body: request.postDataJSON(), authorization: request.headers().authorization })
    return options.status ? route.fulfill({ status: options.status, json: null }) : route.fulfill({ json: paper() })
  })
  return posts
}

test('015 AC-21 the worker agrees first, then prints or saves the signed paper by keyboard', async ({ page }, info) => {
  await page.addInitScript(() => {
    const original = Element.prototype.append
    Element.prototype.append = function (...nodes: (Node | string)[]) {
      original.apply(this, nodes)
      for (const node of nodes) if (node instanceof HTMLIFrameElement && node.contentWindow) {
        node.contentWindow.print = () => Reflect.set(window, 'printed', node.contentDocument!.documentElement.outerHTML)
      }
    }
  })
  const posts = await signedIn(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  // Only the active certificate offers it.
  const open = page.getByRole('button', { name: 'Make a signed paper copy' })
  await expect(open).toHaveCount(1)
  await open.focus()
  await page.keyboard.press('Enter')
  const panel = page.getByRole('region', { name: 'Signed paper copy' })
  await expect(panel).toContainText('cannot be recalled')
  const create = panel.getByRole('button', { name: 'Create signed copy' })
  await expect(create).toBeDisabled()
  expect(posts).toEqual([])
  await fits(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  if (process.env.CONSTANCIA_SCREENSHOTS) await page.screenshot({ path: `${process.env.CONSTANCIA_SCREENSHOTS}/${info.project.name}-export-consent.png`, fullPage: true })
  await panel.getByRole('checkbox').focus()
  await page.keyboard.press('Space')
  await create.focus()
  await page.keyboard.press('Enter')
  const sheet = panel.getByRole('article')
  await expect(sheet).toContainText(name)
  await expect(sheet).toContainText('COP 440,000')
  await expect(sheet).toContainText('USD 10.50')
  await expect(sheet).toContainText('Dec 31, 2098, 3:00:00 PM UTC')
  await expect(sheet.locator('code')).toHaveText(/^[A-F0-9]{4}(-[A-F0-9]{4}){3}$/)
  await expect(sheet.getByRole('img', { name: /QR/ })).toBeVisible()
  await expect(sheet.getByRole('link')).toHaveCount(0)
  expect(posts).toEqual([{ body: { certificate_id: id, consent: true }, authorization: expect.stringMatching(/^Bearer ey/) }])
  await fits(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  if (process.env.CONSTANCIA_SCREENSHOTS) await page.screenshot({ path: `${process.env.CONSTANCIA_SCREENSHOTS}/${info.project.name}-export-paper.png`, fullPage: true })

  await panel.getByRole('button', { name: 'Print' }).press('Enter')
  await page.waitForFunction(() => Reflect.has(window, 'printed'))
  const printed = await page.evaluate(() => String(Reflect.get(window, 'printed')))
  expect(printed).toContain('&lt;img src=x')
  expect(printed).toContain('35mm')
  const download = page.waitForEvent('download')
  await panel.getByRole('button', { name: 'Save signed file' }).press('Enter')
  const saved = await download
  expect(saved.suggestedFilename()).toBe('constancia.json')
  expect(await readFile(await saved.path(), 'utf8')).toBe(encode(paper().file))
  // The signed fragment never enters this page's address or history.
  expect(new URL(page.url()).hash).toBe('')
})

test('015 AC-21 turning the device keeps the signed paper and spends no second export', async ({ page }) => {
  const posts = await signedIn(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await page.getByRole('button', { name: 'Make a signed paper copy' }).click()
  const panel = page.getByRole('region', { name: 'Signed paper copy' })
  await panel.getByRole('checkbox').check()
  await panel.getByRole('button', { name: 'Create signed copy' }).click()
  await expect(panel.getByRole('article')).toBeVisible()
  await page.setViewportSize({ width: 360, height: 800 })
  await expect(page.getByRole('table', { name: 'My certificates' })).toHaveCount(0)
  await expect(panel.getByRole('article')).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.getByRole('table', { name: 'My certificates' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Print' })).toBeVisible()
  expect(posts).toHaveLength(1)
})

test('015 AC-19 the export is absent when the server cannot sign', async ({ page }) => {
  await signedIn(page, { enabled: false })
  const asked = page.waitForResponse('**/api/proof')
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await asked
  await expect(page.getByRole('button', { name: 'Write a letter' })).toBeVisible()
  await expect(page.getByText(/signed paper/i)).toHaveCount(0)
})

test('015 AC-19 the server under test has no key: absent, and the route refuses', async ({ request }) => {
  expect(await (await request.get('/api/proof')).json()).toEqual({ enabled: false })
  const response = await request.post('/api/proof', { data: { certificate_id: id, consent: true }, headers: { authorization: 'Bearer x' } })
  expect([response.status(), await response.json()]).toEqual([503, null])
  expect(response.headers()['cache-control']).toBe('no-store')
  expect((await request.get('/api/proof')).headers()['cache-control']).toBe('no-store')
})

for (const [status, message] of [[409, 'ya no está activa'], [429, 'límite de hoy'], [422, 'no se puede llevar'], [503, 'No pudimos firmar']] as const) {
  test(`015 AC-21 a ${status} refusal is explained in Spanish`, async ({ page }) => {
    await signedIn(page, { status, locale: 'es-CO' })
    await page.goto('/')
    await page.getByRole('button', { name: 'Mis constancias' }).click()
    await page.getByRole('button', { name: 'Hacer una copia firmada en papel' }).click()
    const panel = page.getByRole('region', { name: 'Copia firmada en papel' })
    await panel.getByRole('checkbox').check()
    await panel.getByRole('button', { name: 'Crear copia firmada' }).click()
    await expect(panel.getByRole('alert')).toContainText(message)
    await expect(panel.getByRole('article')).toHaveCount(0)
  })
}

test('015 AC-17 compares both signed copies and clears the file on fragment changes', async ({ page }) => {
  await pinned(page)
  await page.goto('/check')
  const sample = await page.locator('.paper-qr').getAttribute('href')
  const input = page.locator('input[type=file]')
  const a = paper()
  const b = paper(undefined, { ...content, worker_name: 'Other worker' })
  await input.setInputFiles(file(b.file))
  await expect(page.locator('footer .whole')).toBeVisible()
  await page.goto('/check#' + a.fragment)
  await expect(page.locator('.arrival .whole')).toBeVisible()
  await expect(page.locator('footer .proof-seal')).toHaveCount(0)
  for (const other of [b, paper('2098-12-31T15:00:00.124Z')]) {
    await input.setInputFiles(file(other.file))
    await expect(page.locator('footer .broken')).toContainText('two different certificates')
    await expect(page.locator('.whole')).toHaveCount(0)
  }
  await input.setInputFiles(file(a.file))
  await expect(page.locator('footer')).toContainText('QR and file match')
  await page.goto('/check#' + b.fragment)
  await expect(page.locator('footer .proof-seal')).toHaveCount(0)
  await input.setInputFiles(file(a.file))
  await expect(page.locator('footer .broken')).toContainText('two different certificates')
  await page.goto(sample!)
  await expect(page.locator('.arrival .whole')).toBeVisible()
  await input.setInputFiles(file(a.file))
  await expect(page.locator('footer .broken')).toContainText('two different certificates')
  await expect(page.locator('.whole')).toHaveCount(0)
})

for (const late of [false, true]) test('015 AC-21 sign-out discards ' + (late ? 'pending' : 'saved') + ' paper', async ({ page }) => {
  await signedIn(page)
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  if (late) await page.route('**/api/proof', async route => {
    if (route.request().method() === 'POST') await gate
    await route.fallback()
  })
  await page.goto('/')
  const list = page.getByRole('button', { name: 'My certificates' })
  await list.click()
  const open = page.getByRole('button', { name: 'Make a signed paper copy' })
  await open.click()
  await page.getByRole('region', { name: 'Signed paper copy' }).getByRole('checkbox').check()
  const sent = page.waitForRequest(r => r.url().endsWith('/api/proof') && r.method() === 'POST')
  await page.getByRole('button', { name: 'Create signed copy' }).click()
  await sent
  if (!late) await expect(page.locator('.proof-stamp')).toBeVisible()
  // Spec 017: on a phone, sign-out lives on the profile page.
  const out = page.getByRole('button', { name: 'Sign out' })
  if (!await out.isVisible()) await page.getByRole('navigation').getByRole('button', { name: 'Profile' }).click()
  await out.click()
  const login = page.getByRole('link', { name: 'Sign in or create an account' }).first()
  await expect(login).toBeVisible()
  const completed = late && page.waitForResponse(r => r.url().endsWith('/api/proof') && r.request().method() === 'POST')
  release()
  if (completed) await (await completed).finished()
  await login.click()
  await list.click()
  await expect(open).toBeVisible()
  await expect(page.locator('.proof-stamp')).toHaveCount(0)
})

test('015 AC-21 ignores a signed answer if the session changed during export', async ({ page }) => {
  await signedIn(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await page.getByRole('button', { name: 'Make a signed paper copy' }).click()
  await page.route('**/api/proof', async route => {
    await page.route('**/get-session**', request => request.fulfill({ json: {
      user: { ...worker, id: 'other' },
      session: { id: 'other', userId: 'other', token: 'other', expiresAt: '2099-01-01T00:00:00Z' },
    } }))
    await route.fallback()
  })
  await page.getByRole('region', { name: 'Signed paper copy' }).getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Create signed copy' }).click()
  await expect(page.getByRole('region', { name: 'Signed paper copy' }).getByRole('alert')).toBeVisible()
  await expect(page.locator('.proof-stamp')).toHaveCount(0)
})

test('015 AC-17 warnings cannot hide a different or unverifiable copy', async ({ page }) => {
  await pinned(page)
  await page.clock.setFixedTime(new Date('2027-01-01'))
  const future = paper(undefined, { ...content, issued_on: '2028-01-01' })
  const current = paper()
  for (const [qr, other] of [[future, current], [current, future]]) {
    await page.goto('/check#' + qr.fragment)
    await page.locator('input[type=file]').setInputFiles(file(other.file))
    await expect(page.locator('footer')).toContainText('two different certificates')
    await expect(page.locator('body')).toContainText('date on this device')
    await expect(page.locator('.whole')).toHaveCount(0)
  }
  await page.locator('input[type=file]').setInputFiles(file(paper('2026-12-02T00:00:00Z').file))
  await expect(page.locator('footer')).toContainText('has expired')
  await expect(page.locator('footer')).toContainText('two different certificates')
  await page.locator('input[type=file]').setInputFiles(file({}))
  await expect(page.locator('footer')).toContainText('could not be compared')
  await expect(page.locator('.whole')).toHaveCount(0)
  await page.goto('/check#broken')
  await expect(page.locator('.arrival')).toContainText('QR is unreadable')
  await page.locator('input[type=file]').setInputFiles(file(current.file))
  await expect(page.locator('footer')).toContainText('could not be compared')
  await expect(page.locator('.whole')).toHaveCount(0)
})

async function startCopy(page: Page, index = 0) {
  await page.getByRole('button', { name: 'Make a signed paper copy' }).nth(index).click()
  const panel = page.getByRole('region', { name: 'Signed paper copy' }).last()
  await panel.getByRole('checkbox').check()
  await panel.getByRole('button', { name: 'Create signed copy' }).click()
}

for (const action of ['focus', 'visibilitychange', 'Print', 'Save signed file']) {
  test('015 AC-21 checks remote sign-out on ' + action, async ({ page }) => {
    await signedIn(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'My certificates' }).click()
    await startCopy(page)
    await expect(page.locator('.proof-stamp')).toBeVisible()
    await page.route('**/get-session**', route => route.fulfill({ body: 'null', contentType: 'application/json' }))
    if (action === 'focus') await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    else if (action === 'visibilitychange') await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    else await page.getByRole('button', { name: action, exact: true }).click()
    await expect(page.locator('.proof-stamp')).toHaveCount(0)
  })
}

test('015 AC-21 rejects a new login for the same worker during export', async ({ page }) => {
  await signedIn(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await page.route('**/api/proof', async route => {
    if (route.request().method() === 'POST') await page.route('**/get-session**', r => r.fulfill({
      json: { user: worker, session: { id: 'new', userId: worker.id } },
    }))
    await route.fallback()
  })
  await startCopy(page)
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('.proof-stamp')).toHaveCount(0)
})

test('015 AC-21 exports when the backend is on another host, as in production', async ({ page, baseURL }) => {
  // The build points at localhost. From 127.0.0.1 the auth client sends its session in a header, not a cookie.
  await signedIn(page)
  await page.addInitScript(() => localStorage.setItem('backend-localhost-auth-token:session',
    JSON.stringify({ 'amplifygen3.session_token': { value: 'mock' } })))
  await page.route('**/get-session**', async route => {
    if (await route.request().headerValue('x-amplifygen3-session')) return route.fallback()
    return route.fulfill({ body: 'null', contentType: 'application/json' })
  })
  await page.goto(baseURL!.replace('localhost', '127.0.0.1'))
  await page.getByRole('button', { name: 'My certificates' }).click()
  await startCopy(page)
  await expect(page.locator('.proof-stamp')).toBeVisible()
  // The same worker signs in again elsewhere: the paper goes, and so does the old consent.
  await page.route('**/get-session**', route => route.fulfill({
    json: { user: worker, session: { id: 'new', userId: worker.id } } }))
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.locator('.proof-stamp')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Signed paper copy' }).getByRole('checkbox')).not.toBeChecked()
})

test('015 AC-21 independent exports survive overlap and offline saving', async ({ page }) => {
  const posts = await signedIn(page, { two: true })
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/proof', async route => {
    if (route.request().postData()?.includes(id)) await gate
    await route.fallback()
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  const sent = page.waitForRequest(r => r.url().endsWith('/api/proof') && r.method() === 'POST')
  await startCopy(page)
  await sent
  await startCopy(page)
  await expect(page.locator('.proof-stamp')).toHaveCount(1)
  release()
  await expect(page.locator('.proof-stamp')).toHaveCount(2)
  await page.route('**/get-session**', route => route.fulfill({
    json: { user: worker, session: { id: 'session', userId: worker.id, token: 'rotated' } },
  }))
  const refreshed = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save signed file' }).last().click()
  await refreshed
  await page.route('**/get-session**', route => route.abort('internetdisconnected'))
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save signed file' }).first().click()
  await download
  expect(posts).toHaveLength(2)
})
