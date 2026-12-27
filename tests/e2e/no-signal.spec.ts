import { voices, spoken } from "./speech"
import { expect, test, type Page } from '@playwright/test'
import { openAs } from './app-next/fixture'
import { readFileSync } from 'node:fs'
const catalogs = Object.fromEntries(
  ['en', 'es-CO'].map((lang) => [lang, JSON.parse(readFileSync('src/i18n/' + lang + '.json', 'utf8'))]),
)

async function installed(page: Page) {
  await page.evaluate(async () => {
    let worker = await navigator.serviceWorker.getRegistration('/book')
    for (let i = 0; !worker && i < 80; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50))
      worker = await navigator.serviceWorker.getRegistration('/book')
    }
    if (!worker) throw Error('No installed book')
    if (await navigator.serviceWorker.getRegistration('/check')) throw Error('Scope leaked')
    while (!worker.active) await new Promise((resolve) => setTimeout(resolve, 50))
  })
}

for (const locale of ['en', 'es-CO'] as const)
  test(`019 AC-1–7 installed restart and delivery ${locale}`, async ({ page, context }, info) => {
    const app = await openAs(page, 'marisol', { locale })
    const t = catalogs[locale]
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const shot = (name: string) =>
      page.screenshot({ path: `/tmp/no-signal/${info.project.name}-${locale}-${name}.png`, fullPage: true })
    await button(t.recordPayment).waitFor()
    await installed(page)
    await context.setOffline(true)
    await page.goto('/book')
    await expect(page.getByText(t['out.connection'])).toBeVisible()
    await page.getByLabel(t.amount).fill('71345')
    await page.locator('input[type=date]').fill('2026-12-08')
    await shot('form')
    await button(t['out.queue']).press('Enter')
    await expect(page.getByText(t['out.wait'])).toBeVisible()
    await page.reload()
    await expect(page.getByText(t['out.wait'])).toBeVisible()
    await expect(page.locator('.line')).toHaveCount(0)
    await shot('waiting')
    expect(app.sent('record_payment')).toHaveLength(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await context.setOffline(false)
    await expect
      .poll(() => app.sent('record_payment'))
      .toEqual([
        {
          name: 'record_payment',
          body: expect.objectContaining({
            request_id: expect.stringMatching(/^[a-f0-9-]{36}$/),
            paid_on: '2026-12-08',
            amount_minor: 7134500,
          }),
        },
      ])
    await expect(page.getByText(t['out.wait'])).toHaveCount(0)
    await expect(page.locator('.line').first()).toBeVisible()
    await shot('sent')
  })

test('019 AC-2/4/5 two tabs, rejection, stay, edit and discard', async ({ page, context }, info) => {
  await openAs(page, 'marisol')
  const t = catalogs.en
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click(t.recordPayment)
  await installed(page)
  await context.setOffline(true)
  await page.getByLabel(t.amount).fill('71345')
  await click(t['out.queue'])
  await click(t.profile)
  await click(t.signOut)
  await expect(page.getByText(t['out.warn'])).toBeVisible()
  await page.screenshot({ path: `/tmp/no-signal/${info.project.name}-warning.png`, fullPage: true })
  await click(t['out.stay'])
  const other = await context.newPage()
  await openAs(other, 'marisol', { path: '/book' })
  await expect(other.getByText(t['out.wait'])).toBeVisible()
  let attempts = 0
  for (const tab of [page, other])
    await tab.route('**/rpc/record_payment', (route) => {
      attempts++
      return route.fulfill({ status: 400, json: { message: 'invalid_payment_date' } })
    })
  await context.setOffline(false)
  await expect(page.getByText(t.invalidDate)).toBeVisible()
  await expect(other.getByText(t.invalidDate)).toBeVisible()
  expect(attempts).toBe(1)
  await click(t['out.edit'])
  await expect(page.getByLabel(t.amount)).toHaveValue('71345')
  await click(t.cancel)
  await click(t['out.discard'])
  await expect(other.getByText(t['out.wait'])).toHaveCount(0)
})

test('019 AC-3/4 session revocation hides drafts until their owner returns', async ({ page, context }, info) => {
  const t = catalogs.en
  const app = await openAs(page, 'marisol')
  await page.getByRole('button', { name: t.recordPayment, exact: true }).click()
  await installed(page)
  await context.setOffline(true)
  await page.getByLabel(t.amount).fill('71345')
  await page.getByRole('button', { name: t['out.queue'] }).click()
  await expect(page.getByText(t['out.wait'])).toBeVisible()
  const local = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open('constancia-book')
      open.onsuccess = () => resolve(open.result)
    })
    const all = db.transaction('local').objectStore('local').getAll()
    return new Promise<unknown[]>((resolve) => {
      all.onsuccess = () => resolve(all.result)
    })
  })
  const data = local.find((row) => typeof row === 'object') as { payers: object[]; drafts: object[] }
  expect(Object.keys(data).sort()).toEqual(['drafts', 'owner', 'payers'])
  for (const payer of data.payers) expect(Object.keys(payer).sort()).toEqual(['display_name', 'id'])
  expect(data.drafts).toHaveLength(1)
  expect(JSON.stringify(data)).not.toMatch(/token|session|@example|payment_version|certificate/i)
  await page.route('**/rpc/record_payment', (route) => route.fulfill({ status: 401, json: { message: 'revoked' } }))
  await context.setOffline(false)
  await expect(page.getByText(t['out.session'])).toBeVisible()
  await expect(page.getByText(t['out.wait'])).toHaveCount(0)
  await page.screenshot({ path: `/tmp/no-signal/${info.project.name}-expired.png`, fullPage: true })
  const guest = await context.newPage()
  const other = await openAs(guest, 'luz')
  await expect(guest.getByRole('button', { name: 'Review 4 payments' })).toBeVisible()
  await expect(guest.getByText(t['out.wait'])).toHaveCount(0)
  expect(other.sent('record_payment')).toHaveLength(0)
  await page.unroute('**/rpc/record_payment')
  await page.reload()
  await expect.poll(() => app.sent('record_payment').length).toBe(1)
  await expect(page.locator('[data-payment^=p-new]')).toHaveCount(1)
  await expect(guest.getByText(t['out.session'])).toBeVisible()
})

test('019 AC-5 manual delivery retries quota before sending the next day', async ({ page, context }, info) => {
  const t = catalogs.en
  await openAs(page, 'marisol')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await page.getByRole('button', { name: t.recordPayment, exact: true }).waitFor()
  await installed(page)
  await context.setOffline(true)
  for (const day of ['2026-12-07', '2026-12-09']) {
    await click(t.recordPayment)
    await page.getByLabel(t.amount).fill('71345')
    await page.locator('input[type=date]').fill(day)
    await click(t['out.queue'])
  }
  await expect(page.getByText(t['out.wait'])).toHaveCount(2)
  const calls: { paid_on: string; request_id: string }[] = []
  await page.route('**/rpc/record_payment', (route) => {
    calls.push(route.request().postDataJSON())
    // The SDK uses four transport attempts per 429. The limit persists across all four.
    return calls.length <= 4
      ? route.fulfill({ status: 429, json: { message: 'payment_daily_limit' } })
      : route.fallback()
  })
  await context.setOffline(false)
  await expect(page.getByText(t.paymentLimit)).toBeVisible()
  await page.screenshot({ path: `/tmp/no-signal/${info.project.name}-limit.png`, fullPage: true })
  expect(calls).toHaveLength(4)
  expect(new Set(calls.map((call) => JSON.stringify(call))).size).toBe(1)
  await click(t['out.send'])
  await expect(page.locator('[data-payment^=p-new]')).toHaveCount(2)
  expect(calls.slice(3).map((call) => call.paid_on)).toEqual(['2026-12-07', '2026-12-07', '2026-12-09'])
  expect(calls[0].request_id).toBe(calls[4].request_id)
  expect(calls[4].request_id).not.toBe(calls[5].request_id)
})

test('019 AC-4/5 a departed payer blocks delivery and account deletion warns before discard', async ({
  page,
  context,
}, info) => {
  const t = catalogs.en
  await openAs(page, 'marisol')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click(t.recordPayment)
  await installed(page)
  await context.setOffline(true)
  await page.getByLabel(t.amount).fill('71345')
  await click(t['out.queue'])
  await expect(page.getByText(t['out.wait'])).toBeVisible()
  await page.route('**/rpc/record_payment', (route) =>
    route.fulfill({ status: 403, json: { message: 'active_worker_link_required' } }),
  )
  await context.setOffline(false)
  await expect(page.getByText(t.inactiveLink)).toBeVisible()
  await click(t['out.edit'])
  await page.getByRole('combobox', { name: t.witness, exact: true }).selectOption({ index: 1 })
  await page.screenshot({ path: `/tmp/no-signal/${info.project.name}-edit.png`, fullPage: true })
  await click(t.cancel)
  await click(t.profile)
  await click(t['dataRights.delete'])
  await expect(page.getByText(t['out.warn'])).toBeVisible()
  await click(t['out.all'])
  await expect(page.getByText(t['out.wait'])).toHaveCount(0)
  await click(t.signOut)
  await expect(page.getByRole('button', { name: t.signOut })).toHaveCount(0)
  // Signed out with signal: let the server answer before losing it.
  await expect.poll(() => page.evaluate(() => localStorage.getItem('constancia.signing-out'))).toBeNull()
  await context.setOffline(true)
  await page.goto('/book')
  await expect(page.getByText(t['out.session'])).toBeVisible()
  await expect(page.getByLabel(t.amount)).toHaveCount(0)
})

for (const missing of ['indexedDB', 'locks'] as const)
  test(`019 AC-1 records online when the browser refuses ${missing}, without doubling a retry`, async ({ page }) => {
    await page.addInitScript((name) => {
      if (name === 'locks') Object.defineProperty(Navigator.prototype, 'locks', { value: undefined })
      else IDBFactory.prototype.open = () => { throw new DOMException('refused', 'SecurityError') }
    }, missing)
    const app = await openAs(page, 'marisol')
    const t = catalogs.en
    await page.getByRole('button', { name: t.recordPayment, exact: true }).click()
    await page.getByLabel(t.amount).fill('71345')
    // The first answer is lost after the server has saved the payment.
    let lost = false
    await page.route('**/rpc/record_payment', async (route) => {
      if (lost) return route.fallback()
      lost = true
      await page.evaluate(([url, init]) => fetch(url as string, init as RequestInit), [
        route.request().url(),
        { method: 'POST', headers: await route.request().allHeaders(), body: route.request().postData() },
      ])
      await route.abort('connectionreset')
    })
    const save = page.locator('form button[type=submit]')
    await save.click()
    await expect.poll(() => app.sent('record_payment').length).toBeGreaterThan(0)
    const again = page.getByRole('button', { name: t['out.send'], exact: true }).or(save)
    await again.first().click()
    await expect(page.getByText('71,345').first()).toBeVisible()
    await expect.poll(() => new Set(app.sent('record_payment').map((call) => (call.body as { request_id: string }).request_id)).size).toBe(1)
  })

const book = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((resolve) => {
    const open = indexedDB.open('constancia-book')
    open.onsuccess = () => resolve(open.result)
  })
  const all = db.transaction('local').objectStore('local').getAll()
  const rows = await new Promise<unknown[]>((resolve) => { all.onsuccess = () => resolve(all.result) })
  db.close()
  return JSON.stringify(rows)
})
const deleted = (page: Page) => page.route('**/rest/**', (route) =>
  route.fulfill({ status: 403, json: { message: 'account_deleted' } }))

for (const connected of [true, false])
  test(`019 AC-4 signing out ${connected ? 'online' : 'without signal'} erases client names`, async ({ page, context }) => {
    const t = catalogs.en
    let present = true
    let told = 0
    // Routes answer even while the browser is offline, so the dead network is played here too.
    let dead = false
    await openAs(page, 'marisol')
    await page.route('**/auth/**/sign-out', (route) => {
      if (dead) return route.abort('internetdisconnected')
      told++
      present = false
      return route.fulfill({ json: { success: true } })
    })
    await page.route('**/auth/**/get-session*', (route) => present ? route.fallback() : route.fulfill({ json: null }))
    await page.getByRole('button', { name: t.recordPayment, exact: true }).waitFor()
    await installed(page)
    await expect.poll(() => book(page)).toContain('display_name')
    if (!connected) {
      dead = true
      await context.setOffline(true)
    }
    await page.getByRole('button', { name: t.profile, exact: true }).first().click()
    await page.getByRole('button', { name: t.signOut, exact: true }).first().click()
    await expect(page.getByRole('button', { name: t.signOut })).toHaveCount(0)
    await expect.poll(() => book(page)).toBe('[]')
    if (!connected) {
      expect(told).toBe(0)
      await expect(page.getByText(t['out.leaving'])).toBeVisible()
      dead = false
      await context.setOffline(false)
    }
    await expect.poll(() => told).toBe(1)
    await expect(page.getByText(t['out.leaving'])).toHaveCount(0)
    await page.goto('/book')
    await expect(page.getByText(t['out.session'])).toBeVisible()
  })

test('019 AC-4 a sign-out left unfinished ends the old session before anything opens', async ({ page }) => {
  const t = catalogs.en
  let told = 0
  let read = 0
  const app = await openAs(page, 'marisol', { path: '/privacy' })
  // The client may read the session by itself. Asked before the sign-out, it answers with the old one, late.
  await page.route('**/auth/**/get-session*', async (route) => {
    if (told) return route.fulfill({ json: null })
    read++
    await new Promise((resolve) => setTimeout(resolve, 800))
    await route.fallback()
  })
  await page.route('**/auth/**/sign-out', (route) => {
    told++
    return route.fulfill({ json: { success: true } })
  })
  await page.evaluate(() => localStorage.setItem('constancia.signing-out', '1'))
  const before = app.calls.length
  await page.goto('/book')
  await expect(page.getByText(t['out.session'])).toBeVisible()
  await page.waitForTimeout(1200)
  expect(told).toBe(1)
  expect(await page.evaluate(() => localStorage.getItem('constancia.signing-out'))).toBeNull()
  // Nothing of the old account was asked for or shown, whatever the early read said.
  expect(app.calls.length, `${read} early reads`).toBe(before)
  await expect(page.getByRole('button', { name: t.signOut })).toHaveCount(0)
})

test('019 AC-4 a deleted account leaves nothing on a phone that reconnects', async ({ page, context }) => {
  const t = catalogs.en
  await openAs(page, 'marisol')
  await page.getByRole('button', { name: t.recordPayment, exact: true }).waitFor()
  await installed(page)
  await context.setOffline(true)
  await page.goto('/book')
  await page.getByLabel(t.amount).fill('71345')
  await page.getByRole('button', { name: t['out.queue'], exact: true }).click()
  await expect(page.getByText(t['out.wait'])).toBeVisible()
  await deleted(page)
  await context.setOffline(false)
  await expect.poll(() => book(page)).toBe('[]')
  await expect(page.getByText(t['out.wait'])).toHaveCount(0)
})

test('019 AC-4 a deleted account leaves nothing on a phone that opens the app', async ({ page }) => {
  await openAs(page, 'marisol')
  await installed(page)
  await expect.poll(() => book(page)).toContain('display_name')
  await deleted(page)
  await page.reload()
  await expect.poll(() => book(page)).toBe('[]')
})

test('019 AC-3 a Wi-Fi without internet still opens the drafts and sends them later', async ({ page }, info) => {
  const t = catalogs.en
  const app = await openAs(page, 'marisol')
  await page.getByRole('button', { name: t.recordPayment, exact: true }).waitFor()
  await installed(page)
  await expect.poll(() => book(page)).toContain('display_name')
  // The browser says it is online, but no answer ever comes back.
  let dead = true
  await page.route(/\/(auth|rest)\//, (route) => dead ? route.abort('internetdisconnected') : route.fallback())
  await page.goto('/book')
  expect(await page.evaluate(() => navigator.onLine)).toBe(true)
  await expect(page.getByText(t['app.offline'])).toBeVisible()
  await page.getByLabel(t.amount).fill('71345')
  await page.locator('form button[type=submit]').click()
  await expect(page.getByText(t['out.wait'])).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText(t['out.unknown'])).toHaveCount(0)
  await page.screenshot({ path: `/tmp/no-signal/${info.project.name}-dead-wifi.png`, fullPage: true })
  dead = false
  await page.getByRole('button', { name: t['out.send'], exact: true }).click()
  await expect.poll(() => app.sent('record_payment').length).toBe(1)
  await expect(page.getByText(t['out.wait'])).toHaveCount(0)
})

test('019 AC-4 a phone opened after its session is gone keeps the draft but no names, for 30 days', async ({ page, context }) => {
  const t = catalogs.en
  await openAs(page, 'marisol')
  await page.getByRole('button', { name: t.recordPayment, exact: true }).waitFor()
  await installed(page)
  await expect.poll(() => book(page)).toContain('display_name')
  await context.setOffline(true)
  await page.goto('/book')
  await page.getByLabel(t.amount).fill('71345')
  await page.getByRole('button', { name: t['out.queue'], exact: true }).click()
  await expect(page.getByText(t['out.wait'])).toBeVisible()
  // The account was deleted from another phone: the server only says there is no session.
  await page.route('**/auth/**/get-session*', (route) => route.fulfill({ json: null }))
  await context.setOffline(false)
  await page.goto('/book')
  await expect(page.getByText(t['out.session'])).toBeVisible()
  await expect.poll(() => book(page)).not.toContain('display_name')
  expect(await book(page)).toContain('7134500')
  await page.clock.setSystemTime(Date.now() + 31 * 24 * 60 * 60 * 1000)
  await page.goto('/book')
  await expect.poll(() => book(page)).toBe('[]')
})

test('019 AC-4 a late answer does not bring the previous person back after sign-out', async ({ page, context }) => {
  const t = catalogs.en
  await openAs(page, 'marisol')
  await page.getByRole('button', { name: t.recordPayment, exact: true }).waitFor()
  await installed(page)
  await expect.poll(() => book(page)).toContain('display_name')
  await context.setOffline(true)
  await page.goto('/book')
  await page.getByLabel(t.amount).waitFor()
  let answer = () => {}
  let asked = false
  const wait = new Promise<void>((resolve) => { answer = resolve })
  await page.route('**/rest/**', async (route) => {
    asked = true
    await wait
    await route.fallback()
  })
  await page.route('**/auth/**/sign-out', (route) => route.fulfill({ json: { success: true } }))
  await context.setOffline(false)
  await expect.poll(() => asked).toBe(true)
  await page.getByRole('button', { name: t.signOut, exact: true }).first().click()
  await expect(page.getByRole('button', { name: t.signOut })).toHaveCount(0)
  answer()
  await page.waitForTimeout(1500)
  await expect(page.getByRole('button', { name: t.profile, exact: true })).toHaveCount(0)
  await expect(page.locator('.line')).toHaveCount(0)
})

test('019 AC-3 a refused profile is an answer and does not open the drafts', async ({ page }) => {
  const t = catalogs.en
  await openAs(page, 'marisol')
  await page.getByRole('button', { name: t.recordPayment, exact: true }).waitFor()
  await installed(page)
  await expect.poll(() => book(page)).toContain('display_name')
  await page.route('**/rest/**', (route) => route.fulfill({ status: 403, json: { code: '42501', message: 'denied' } }))
  await page.goto('/book')
  await expect(page.getByText(t.sessionUnavailable)).toBeVisible()
  await expect(page.getByLabel(t.amount)).toHaveCount(0)
})

test('019 AC-4 a sign-out the server never answers says so and can be tried again', async ({ page }) => {
  const t = catalogs.en
  await openAs(page, 'marisol')
  await page.route('**/auth/**/get-session*', (route) => route.fulfill({ json: null }))
  let hang = true
  await page.route('**/auth/**/sign-out', (route) => hang ? undefined : route.fulfill({ json: { success: true } }))
  await page.goto('/sign-in')
  await page.evaluate(() => localStorage.setItem('constancia.signing-out', '1'))
  await page.getByLabel(t.email).fill('marisol@example.com')
  await page.getByRole('button', { name: t.sendCode, exact: true }).click()
  await expect(page.getByText(t['out.stuck'])).toBeVisible({ timeout: 9_000 })
  hang = false
  await page.getByRole('button', { name: t.sendCode, exact: true }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('constancia.signing-out'))).toBeNull()
})

test('019 AC-4 a phone that cannot erase the names says so after sign-out', async ({ page }) => {
  const t = catalogs.en
  await openAs(page, 'marisol')
  await page.getByRole('button', { name: t.recordPayment, exact: true }).waitFor()
  await expect.poll(() => book(page)).toContain('display_name')
  await page.evaluate(() => {
    IDBDatabase.prototype.transaction = () => { throw new DOMException('broken', 'UnknownError') }
  })
  await page.getByRole('button', { name: t.profile, exact: true }).first().click()
  await page.getByRole('button', { name: t.signOut, exact: true }).first().click()
  await expect(page.getByText(t['out.kept'])).toBeVisible()
  await expect(page.getByRole('button', { name: t.signOut })).toHaveCount(0)
})

test('021 AC-2 listen to unsent payments', async ({ page, context }, info) => {
  await voices(page)
  await openAs(page, 'marisol')
  await installed(page)
  await context.setOffline(true)
  await page.goto('/book')
  await page.getByLabel(catalogs.en.amount).fill('71345')
  await page.locator('input[type=date]').fill('2026-12-08')
  await page.getByRole('button', { name: catalogs.en['out.queue'], exact: true }).click()
  await expect(page.getByText(catalogs.en['out.wait'])).toBeVisible()
  await page.evaluate(() => window.audioTest.ready())
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  expect(await spoken(page)).toContain('seventy one thousand three hundred forty five')
  await page.screenshot({ path: `/tmp/read-aloud/${info.project.name}-queue.png`, fullPage: true })
})
