import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openAs } from './app-next/fixture'

const catalogs = Object.fromEntries(['en', 'es-CO'].map(locale => [locale, JSON.parse(readFileSync('src/i18n/' + locale + '.json', 'utf8'))]))
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const marker = 'privateCanary'
for (const locale of ['en', 'es-CO'] as const)
  test('AC-10–15 sentence to ordinary save ' + locale, async ({ page, context }, info) => {
    const t = catalogs[locale]
    const observed: string[] = []
    page.on('console', line => observed.push(line.text()))
    page.on('request', request => observed.push(request.url(), request.postData() ?? ''))
    page.on('framenavigated', frame => observed.push(frame.url()))
    await page.addInitScript(() => {
      Object.assign(window, { SpeechRecognition: undefined, webkitSpeechRecognition: undefined })
    })
    const app = await openAs(page, 'marisol', { locale })
    const click = (name: string) => button(page, name).click()
    const shot = (state: string) => page.screenshot({
      path: `/tmp/say-in-app/${info.project.name}-${locale}-${state}.png`, fullPage: true,
    })
    await click(t.recordPayment)
    await expect(button(page, t['screenshot.use'])).toBeVisible()
    await expect(page.getByLabel(t.amount)).toBeVisible()
    await expect(button(page, locale === 'en' ? 'Say it or type a sentence' : 'Dicta o escribe una frase')).toBeVisible()
    await shot('form')
    const entry = locale === 'en' ? 'Say it or type a sentence' : 'Dicta o escribe una frase'
    const apply = locale === 'en' ? 'Fill payment form' : 'Llenar el formulario'
    const offline = locale === 'es-CO'
    if (offline) await context.setOffline(true)
    await click(entry)
    await expect(button(page, t['say.speak'])).toHaveCount(0)
    await shot('input')
    await page.locator('textarea').fill((offline
      ? 'Patricia me pagó cien mil por Nequi ayer '
      : 'Karen paid me a hundred thousand by Nequi yesterday ') + marker)
    await click(t['say.read'])
    await expect(page.locator('#say-payer')).toContainText(locale === 'en' ? 'Karen Hughes' : 'Patricia Núñez')
    await expect(page.locator('#say-amount')).toContainText(offline ? 'cien mil' : 'hundred thousand')
    await expect(page.locator('article.receipt')).toHaveCSS('display', 'grid')
    await shot('review')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.locator('#say-amount').click()
    await page.locator('input[inputmode=numeric]').fill('71345')
    await click(t['say.done'])
    await click(apply)
    await expect(page.locator('body')).not.toContainText(marker)
    await expect(page.getByLabel(t.amount)).toHaveValue('71345')
    await expect(page.getByLabel(t.witness)).toHaveValue('link-patricia')
    await expect(page.getByLabel(t.method)).toHaveValue('wallet')
    await expect(page.locator('input[type=date]')).toHaveValue('2026-12-09')
    expect(app.sent('record_payment')).toHaveLength(0)
    await click(offline ? t['out.queue'] : t.savePayment)
    if (offline) {
      await expect(page.getByText(t['out.wait'])).toBeVisible()
      expect(app.sent('record_payment')).toHaveLength(0)
    }
    expect(JSON.stringify(await context.storageState({ indexedDB: true }))).not.toContain(marker)
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(marker)
    if (offline) await context.setOffline(false)
    await expect.poll(() => app.sent('record_payment')).toHaveLength(1)
    expect(app.sent('record_payment')[0].body).toMatchObject({
      link_id: 'link-patricia', amount_minor: 7134500, paid_on: '2026-12-09', method: 'wallet',
    })
    expect(observed.join(' ')).not.toContain(marker)
    await page.goto('/say')
    await expect(page.locator('textarea')).toHaveValue('')
    await expect(button(page, apply)).toHaveCount(0)
  })

test('AC-11,13 active names only, ambiguous choice, cancellation and account exit', async ({ page }) => {
  const { ledger } = await openAs(page, 'marisol')
  ledger.links.find(row => row.id === 'link-patricia')!.display_name = 'Margaret Wilson'
  await page.reload()
  const click = (name: string) => button(page, name).first().click()
  await click('Record payment')
  await click('Say it or type a sentence')
  await page.locator('textarea').fill('Margaret paid me a hundred thousand in cash today ' + marker)
  await click('Review payment')
  await click('Who paid you?')
  await expect(page.locator('select option')).toHaveText(['Who paid you?', 'Robert Hayes', 'Margaret Wilson', 'Margaret Collins'])
  await page.keyboard.press('Escape')
  await click('Cancel')
  await click('Say it or type a sentence')
  await expect(page.locator('textarea')).toHaveValue('')
  await page.locator('textarea').fill(marker)
  await click(catalogs.en.profile)
  await click(catalogs.en.signOut)
  await expect(page.locator('textarea')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('constancia.signing-out'))).toBeNull()
  await openAs(page, 'patricia')
  await click('Record payment')
  await click('Say it or type a sentence')
  await expect(page.locator('textarea')).toHaveValue('')
  await expect(page.locator('body')).not.toContainText(marker)
})

test('AC-14 disclosure precedes listening and USD requires manual amount for a peso sentence', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { SpeechRecognition: class {
      start() { document.title = 'Listening' }
      abort() {}
    } })
  })
  await openAs(page, 'marisol')
  const click = (name: string) => button(page, name).click()
  await click('Record payment')
  await page.getByLabel('Currency').selectOption('USD')
  await page.getByLabel(catalogs.en.amount).fill('32')
  await click('Say it or type a sentence')
  await expect(page.getByText(/browser may send/)).toBeVisible()
  expect(await page.title()).not.toBe('Listening')
  await click('Speak')
  await expect(page).toHaveTitle('Listening')
  await click('Stop listening')
  await page.locator('textarea').fill('Margaret paid me a hundred thousand pesos in cash today')
  await click('Review payment')
  await expect(page.locator('#say-amount')).toHaveCount(0)
  await expect(page.getByText(/currency in the sentence differs/)).toBeVisible()
  await click('Fill payment form')
  await expect(page.getByLabel(catalogs.en.amount)).toHaveValue('')
  await click('Save payment')
  await expect(page.getByText(catalogs.en.invalidAmount)).toBeVisible()
})

test('025 AC-4 USD entry carries cents to the ordinary payment form', async ({ page }) => {
  await openAs(page, 'marisol')
  await button(page, 'Record payment').click()
  await page.getByLabel('Currency').selectOption('USD')
  await button(page, 'Say it or type a sentence').click()
  await page.locator('textarea').fill('Margaret Collins paid me a hundred dollars and five cents in cash today')
  await button(page, 'Review payment').click()
  await expect(page.locator('#say-amount')).toContainText('USD 100.05')
  await button(page, 'Fill payment form').click()
  await expect(page.getByLabel(catalogs.en.amount)).toHaveValue('100.05')
  await expect(page.getByLabel('Currency')).toHaveValue('USD')
})
