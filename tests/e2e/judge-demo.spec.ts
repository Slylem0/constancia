import AxeBuilder from '@axe-core/playwright'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'

type Locale = 'en' | 'es-CO'
// The catalogues are read from disk: the e2e runner cannot import JSON modules.
const catalogs = Object.fromEntries((['en', 'es-CO'] as const).map(locale =>
  [locale, JSON.parse(readFileSync(`src/i18n/${locale}.json`, 'utf8')) as Record<string, string>])) as Record<Locale, Record<string, string>>

// Spec 012 AC-1 to AC-4, AC-6, AC-8 and AC-10: the judge tour at /demo. Runs at 1280 px (desktop project) and
// 360 px (mobile project), in English and in es-CO. The journey uses the keyboard only. The backend is blocked.
const locales: Locale[] = ['en', 'es-CO']
const shots = process.env.DEMO_TOUR_SHOTS ? 'docs/team/judging/2026-12-20-shots' : ''

async function enter(page: Page, locale: Locale) {
  await page.addInitScript(language => localStorage.setItem('constancia.locale', language), locale)
  await page.goto('/demo')
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
}

/** Moves focus with Tab (then Shift+Tab) to the control with this accessible name, and presses Enter. */
async function press(page: Page, name: string) {
  const focused = () => page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null
    return (element?.getAttribute('aria-label') ?? element?.innerText ?? '').replace(/\s+/g, ' ').trim()
  })
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let turn = 0; turn < 70; turn++) {
      if (await focused() === name) {
        await page.keyboard.press('Enter')
        return
      }
      await page.keyboard.press(key)
    }
  }
  throw new Error(`No control named "${name}" reached with the keyboard`)
}

async function noHorizontalScroll(page: Page) {
  const { scroll, client } = await page.evaluate(() =>
    ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(scroll).toBeLessThanOrEqual(client)
}

async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await noHorizontalScroll(page)
}

async function shot(page: Page, name: string) {
  if (!shots) return
  mkdirSync(shots, { recursive: true })
  await page.screenshot({ path: `${shots}/demo-tour-${name}.png` })
}

/** Blocks the backend and records every request, so a test can say what the tour asked for. */
async function watch(context: BrowserContext) {
  const requests: string[] = []
  const attempts: string[] = []
  await context.route(/\/(auth|rest|api)\//, route => { attempts.push(route.request().url()); return route.abort() })
  await context.route(url => new URL(url).hostname !== 'localhost', route => { attempts.push(route.request().url()); return route.abort() })
  context.on('request', request => requests.push(request.url()))
  return { requests, attempts }
}

// Screenshots (DEMO_TOUR_SHOTS=1): every step in English, and Margaret Collins's phone in es-CO.
const mark = (page: Page, project: string, name: string) =>
  project.endsWith('es-CO') && name !== '3-luz' ? Promise.resolve() : shot(page, `${project}-${name}`)

for (const locale of locales) {
  const t = catalogs[locale]
  const money = locale === 'en' ? 'USD 100.00' : '$ 100.000'

  test(`012 AC-1 to AC-4, AC-6, AC-8, AC-10: the whole journey by keyboard, with the backend blocked (${locale})`, async ({ context, page }, info) => {
    const { requests, attempts } = await watch(context)
    const project = `${info.project.name}-${locale}`
    await enter(page, locale)
    const label = page.getByRole('region', { name: t['demo.bar.label'] })

    // AC-1: the persistent label names the role, the fictional data, the local simulation, Exit and Reset.
    await expect(label).toContainText(t['demo.bar.youAre'].replace('{name}', t['demo.name.marisol']))
    await expect(label).toContainText(t['demo.tag.fictional'])
    await expect(label).toContainText(t['demo.tag.simulation'])
    await expect(label.getByRole('link', { name: t['demo.exit.label'] })).toHaveAttribute('href', '/')
    await expect(label.getByRole('button', { name: t['demo.reset.label'] })).toBeVisible()
    await expect(page.getByRole('heading', { name: t.myPayments })).toBeVisible()
    await expect(page.getByRole('button', { name: t.recordPayment })).toBeEnabled()
    // 20 sample payments, listed by month with the newest month open.
    await expect(page.locator('.demo-month[open] .receipt')).toHaveCount(3)
    await accessible(page)
    await mark(page, project, '1-home')

    // AC-2: Emily Carter records the fixed payment and asks Margaret Collins to confirm it. It is declared.
    await press(page, t.recordPayment)
    await expect(page.getByRole('heading', { name: t.recordPayment })).toBeVisible()
    await expect(page.getByText(money).first()).toBeVisible()
    await accessible(page)
    await press(page, t.savePayment)
    await expect(page.getByRole('heading', { name: t.paymentDetails })).toBeVisible()
    await expect(page.locator('.receipt.featured')).toHaveClass(/declared/)
    await expect(page.getByText(t.declared, { exact: true })).toBeVisible()
    await accessible(page)
    await press(page, t.askConfirmation)
    await expect(page.getByText(t['demo.notice.requested'])).toBeVisible()
    await mark(page, project, '2-asked')

    // The worker alone cannot confirm: no confirm button on Emily Carter's phone, and the payment stays declared.
    await expect(page.getByRole('button', { name: t.confirmPayment })).toHaveCount(0)
    await expect(page.locator('.receipt.featured')).toHaveClass(/declared/)

    // The role switch: Margaret Collins's phone looks different and says whose it is.
    await press(page, t['demo.switchTo'].replace('{name}', t['demo.name.luz']))
    await expect(page.locator('.demo')).toHaveAttribute('data-role', 'witness')
    await expect(label).toContainText(t['demo.bar.youAre'].replace('{name}', t['demo.name.luz']))
    await expect(page.getByRole('main', { name: t['demo.phone'].replace('{name}', t['demo.name.luz']) })).toBeVisible()
    await expect(page.getByRole('heading', { name: t.reviewPayment })).toBeVisible()
    await expect(page.getByText(money).first()).toBeVisible()
    await expect(page.getByRole('button', { name: t.recordPayment })).toHaveCount(0)
    await accessible(page)
    await mark(page, project, '3-luz')

    await press(page, t.confirmPayment)
    await expect(page.getByText(t.confirmedMessage)).toBeVisible()
    await expect(page.locator('.receipt.featured')).toHaveClass(/confirmed/)
    await expect(page.getByRole('button', { name: t.confirmPayment })).toHaveCount(0)
    await accessible(page)
    await mark(page, project, '4-confirmed')

    // Back on Emily Carter's phone exactly one payment is new, and it is confirmed.
    await press(page, t['demo.switchTo'].replace('{name}', t['demo.name.marisol']))
    await expect(page.locator('.demo')).toHaveAttribute('data-role', 'worker')
    const december = page.locator('.demo-month').first()
    await expect(december.locator('.receipt')).toHaveCount(1)
    await expect(december.locator('.receipt')).toHaveClass(/confirmed/)
    await expect(december).toContainText(t.confirmed)
    await expect(page.getByRole('button', { name: t.recordPayment })).toBeDisabled()
    await mark(page, project, '5-back')

    // AC-6: the corrected payment's history, in order.
    await press(page, t['demo.openCorrected'])
    await expect(page.getByRole('heading', { name: t['demo.history.title'] })).toBeVisible()
    const events = page.locator('.demo-events li')
    await expect(events).toHaveCount(3)
    const amount = (minor: string) => locale === 'en' ? `USD ${minor.replace(/,000$/, '')}.00` : `$ ${minor.replace(',', '.')}`
    await expect(events.nth(0)).toContainText(amount('110,000'))
    await expect(events.nth(0)).toContainText(t['demo.name.marisol'])
    await expect(events.nth(1)).toContainText(t['demo.name.luz'])
    await expect(events.nth(1)).toContainText(t.doesntMatch)
    await expect(events.nth(1)).toContainText(amount('100,000'))
    await expect(events.nth(2)).toContainText(t['demo.name.marisol'])
    await expect(events.nth(2)).toContainText(t['demo.event.confirmed'].replace('{name}', t['demo.name.marisol']).replace('{number}', '2'))
    await expect(page.getByText(t['demo.history.counts'].replace('{number}', '2').replace('{replaced}', t.replaced))).toBeVisible()
    await accessible(page)
    await mark(page, project, '6-history')

    // AC-8: the saved letter is the standard text, with no AI attribution and no invented code.
    await press(page, t['demo.viewLetter'])
    await expect(page.getByRole('heading', { name: t['demo.letter.title'] })).toBeVisible()
    const letter = page.locator('.demo-letter')
    await expect(letter).toContainText(t['letter.templateSubject'])
    await expect(letter).toContainText(t['verifier.limits'])
    await expect(letter).toContainText(t['demo.letter.provenance'])
    await expect(page.getByText(t['demo.letter.standard'])).toBeVisible()
    expect(await letter.innerText()).not.toMatch(/Nova|\b[0-9A-F]{4}(-[0-9A-F]{4}){3}\b/i)
    await accessible(page)
    const live = process.env.NEXT_PUBLIC_DEMO_CERTIFICATE_URL
    await expect(page.locator('[data-step="done"]')).toHaveText(live ? t['demo.guide.done'] : t['demo.guide.offline'])
    if (live) {
      // AC-14: the tour ends on the live sample: the guide's one action, filled, in a new tab. No home action.
      const link = page.locator('.demo-guide a')
      await expect(link).toHaveCount(1)
      await expect(link).toHaveAttribute('href', live)
      await expect(link).toHaveAttribute('target', '_blank')
      await expect(link).toHaveText(t['landing.sample'])
      await expect(link).not.toHaveClass(/secondary/)
      await expect(page.getByRole('link', { name: t.homeLink })).toHaveCount(0)
      await expect(page.locator('.demo-separate a')).toHaveCount(0)
      await expect(page.getByText(t['demo.letter.separate'])).toBeVisible()
      expect(await page.locator('.demo-separate').evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(
        await letter.evaluate(el => el.getBoundingClientRect().top))
    } else {
      await expect(page.locator('.demo-separate')).toHaveCount(0)
      await expect(page.locator('.demo-guide').getByRole('link', { name: t.homeLink })).toBeVisible()
    }
    // 023 AC-4: the ending leads to the two-phone trial, and the certificate to the offline check.
    await expect(page.getByRole('link', { name: t['one.liveLink'] })).toHaveAttribute('href', '/live')
    await expect(page.getByRole('main').getByRole('link', { name: t['one.checkLink'] })).toHaveAttribute('href', '/check')
    await mark(page, project, '7-letter')
    await press(page, t.back)
    await expect(page.getByRole('heading', { name: t.paymentDetails })).toBeVisible()

    // AC-4: only static assets were requested. Nothing tried the backend, and nothing was stored but the language.
    const asked = requests.map(url => new URL(url))
    expect(attempts).toEqual([])
    for (const url of asked) {
      expect(url.origin, url.href).toBe(new URL(page.url()).origin)
      expect(url.pathname === '/demo' || /^\/_next\/static\//.test(url.pathname) || /\.(woff2|svg|png|ico)$/.test(url.pathname), url.href).toBe(true)
      expect(url.search, url.href).toBe('')
    }
    expect(asked.some(url => url.pathname === '/demo')).toBe(true)
    const stored = await page.evaluate(async () => ({
      local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookie: document.cookie,
      databases: 'databases' in indexedDB ? (await indexedDB.databases()).length : 0,
    }))
    expect(stored).toEqual({ local: ['constancia.locale'], session: [], cookie: '', databases: 0 })
  })

  test(`012 AC-3: reload, Reset and Exit restore the initial state (${locale})`, async ({ context, page }) => {
    const { attempts } = await watch(context)
    await enter(page, locale)
    const start = async () => {
      await expect(page.locator('.demo-instruction')).toHaveAttribute('data-step', 'record')
      await expect(page.getByRole('button', { name: t.recordPayment })).toBeEnabled()
      await expect(page.locator('.demo-month').first().locator('.receipt')).toHaveCount(3)
    }
    const record = async () => {
      await page.getByRole('button', { name: t.recordPayment }).click()
      await page.getByRole('button', { name: t.savePayment }).click()
      await page.getByRole('button', { name: t.askConfirmation }).click()
      await expect(page.getByRole('button', { name: t.recordPayment })).toHaveCount(0)
    }
    await start()
    // Reset.
    await record()
    await page.getByRole('button', { name: t['demo.reset.label'] }).click()
    await start()
    // Reload.
    await record()
    await page.reload()
    await start()
    // Reset while on Margaret Collins's phone returns to Emily Carter's.
    await record()
    await page.getByRole('button', { name: t['demo.switchTo'].replace('{name}', t['demo.name.luz']) }).click()
    await page.getByRole('button', { name: t.confirmPayment }).click()
    await page.getByRole('button', { name: t['demo.reset.label'] }).click()
    await expect(page.locator('.demo')).toHaveAttribute('data-role', 'worker')
    await start()
    // Exit, then enter again. Until now the tour has not even tried the backend; the landing, which Exit opens,
    // checks for a session as it always does.
    await record()
    expect(attempts).toEqual([])
    await page.getByRole('link', { name: t['demo.exit.label'] }).click()
    await expect(page).toHaveURL('/')
    await page.getByRole('link', { name: t['landing.demo'] }).first().click()
    await expect(page).toHaveURL('/demo')
    await start()
  })
}

// 012 AC-12: the "Doesn't match" replay on Margaret Collins's phone, by keyboard, with the backend blocked.
// DEMO_DISPUTE_SHOTS=1 also saves its key screens (the choice, pending, counted, the last step) at 390×844 and
// 1280×900 under test-results/demo-polish/, each as the first screen and as the full page.
const disputeShots = process.env.DEMO_DISPUTE_SHOTS ? 'test-results/demo-polish' : ''

async function recordAndAsk(page: Page, t: Record<string, string>) {
  await page.getByRole('button', { name: t.recordPayment }).click()
  await page.getByRole('button', { name: t.savePayment }).click()
  await page.getByRole('button', { name: t.askConfirmation }).click()
  await page.getByRole('button', { name: t['demo.switchTo'].replace('{name}', t['demo.name.luz']) }).first().click()
}

for (const locale of locales) {
  const t = catalogs[locale]
  const cop = (amount: string) => locale === 'en' ? `USD ${amount.replace(/,000$/, '')}.00` : `$ ${amount.replaceAll(',', '.')}`
  const step = (page: Page) => page.locator('.demo-instruction')

  test(`012 AC-12: "Doesn't match" excludes the payment until Emily Carter confirms version 2, then it counts once (${locale})`, async ({ context, page }) => {
    const { attempts } = await watch(context)
    await enter(page, locale)
    await recordAndAsk(page, t)
    await expect(step(page)).toHaveAttribute('data-step', 'confirm')
    // AC-15: both of her choices are labelled in the guide, beside the phone's own buttons.
    const correction = t['demo.choice.correct'].replace('{paid}', cop('90,000'))
    await expect(page.locator('.demo-choices button')).toHaveText([t['demo.choice.confirm'].replace('{amount}', cop('100,000')), correction])
    await expect(page.locator('main').getByRole('button', { name: t.doesntMatch })).toBeVisible()
    await expect(page.locator('main').getByRole('button', { name: t.confirmPayment })).toBeVisible()

    // Margaret Collins tries the correction: a fixed amount, nothing to type.
    await press(page, correction)
    await expect(page.getByRole('heading', { name: t.doesntMatch })).toBeVisible()
    await expect(step(page)).toHaveAttribute('data-step', 'mismatch')
    await expect(page.getByText(cop('90,000')).first()).toBeVisible()
    await expect(page.locator('main input, main textarea, main select')).toHaveCount(0)
    await accessible(page)
    await press(page, t['demo.mismatch.send'])

    // Version 2 is hers; it does not count yet.
    await expect(page.getByText(t['demo.notice.corrected'])).toBeVisible()
    await expect(page.locator('.receipt.featured')).toHaveClass(/declared/)
    await expect(page.getByText(t['demo.counts.waiting'].replace('{name}', t['demo.name.marisol']).replace('{number}', '2'))).toBeVisible()
    await expect(page.getByRole('button', { name: t.confirmPayment })).toHaveCount(0)
    await expect(step(page)).toHaveAttribute('data-step', 'corrected')
    // AC-13 and AC-16: pending says neither version counts yet; December's confirmed total is zero.
    const pending = t['demo.history.pending'].replace('{name}', t['demo.name.marisol']).replace('{number}', '2')
    const counts = t['demo.history.counts'].replace('{number}', '2').replace('{replaced}', t.replaced)
    const unchanged = t['demo.consequence.unchanged']
      .replace('{from}', locale === 'en' ? 'June' : 'junio').replace('{to}', locale === 'en' ? 'November' : 'noviembre')
      .replace('{count}', '20').replace('{total}', cop('2,000,000'))
    const tally = page.locator('.demo-tally')
    await expect(page.getByText(pending)).toBeVisible()
    await expect(page.getByText(counts)).toHaveCount(0)
    await expect(tally.locator('.demo-tally-total')).toHaveText(cop('0'))
    await expect(tally).toContainText(unchanged)
    await accessible(page)

    // Emily Carter: December counts nothing; the guide opens the payment; she confirms version 2.
    await press(page, t['demo.switchTo'].replace('{name}', t['demo.name.marisol']))
    const december = page.locator('.demo-month').first()
    await expect(december).toContainText(t['demo.month.none'])
    await expect(december.locator('.receipt')).toHaveClass(/declared/)
    await expect(step(page)).toHaveAttribute('data-step', 'open')
    await press(page, t['demo.openExercise'])
    await expect(step(page)).toHaveAttribute('data-step', 'reconfirm')
    await expect(page.getByText(t['demo.counts.you'].replace('{number}', '2'))).toBeVisible()
    await expect(page.locator('.version-history .replaced')).toHaveCount(1)
    await expect(page.getByText(pending)).toBeVisible()
    await expect(tally.locator('.demo-tally-total')).toHaveText(cop('0'))
    await accessible(page)
    await press(page, t.confirmPayment)

    // Counted once, at the corrected amount, with three history entries in order.
    await expect(page.getByText(t.confirmedMessage)).toBeVisible()
    await expect(page.locator('.receipt.featured')).toHaveClass(/confirmed/)
    await expect(page.getByText(t['demo.counts.yes'].replace('{number}', '2'))).toBeVisible()
    await expect(page.getByRole('button', { name: t.confirmPayment })).toHaveCount(0)
    const events = page.locator('.demo-events li')
    await expect(events).toHaveCount(3)
    await expect(events.nth(0)).toContainText(t['demo.name.marisol'])
    await expect(events.nth(0)).toContainText(cop('100,000'))
    await expect(events.nth(1)).toContainText(t['demo.name.luz'])
    await expect(events.nth(1)).toContainText(t.doesntMatch)
    await expect(events.nth(1)).toContainText(cop('90,000'))
    await expect(events.nth(2)).toContainText(t['demo.event.confirmed'].replace('{name}', t['demo.name.marisol']).replace('{number}', '2'))
    await expect(step(page)).toHaveAttribute('data-step', 'counted')
    await expect(page.getByText(counts)).toBeVisible()
    await expect(page.getByText(pending)).toHaveCount(0)
    await expect(tally.locator('.demo-tally-total')).toHaveText(cop('90,000'))
    await expect(tally).toContainText(unchanged)
    await accessible(page)
    await press(page, t.back)
    await expect(december).toContainText(t['demo.month.one'].replace('{count}', '1').replace('{total}', cop('90,000')))
    await expect(december.locator('.receipt')).toHaveCount(1)
    // The 20 sample payments are untouched.
    await expect(page.locator('.demo-month').nth(1)).toContainText(t['demo.month.many'].replace('{count}', '3').replace('{total}', cop('300,000')))

    // Reset returns to the opening state.
    await page.getByRole('button', { name: t['demo.reset.label'] }).click()
    await expect(step(page)).toHaveAttribute('data-step', 'record')
    await expect(page.locator('.demo-month', { hasText: locale === 'en' ? 'December' : 'Diciembre' })).toHaveCount(0)
    expect(attempts).toEqual([])
  })

  test(`012 AC-17/18: December stays outside the sample and a stale confirmation is rejected (${locale})`, async ({ context, page }, info) => {
    const width = info.project.name === 'mobile' ? 390 : 1280
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    const { requests, attempts } = await watch(context)
    await enter(page, locale)
    await recordAndAsk(page, t)
    await page.locator('.demo-choices button').nth(1).click()
    await press(page, t['demo.mismatch.send'])
    await press(page, t['demo.switchTo'].replace('{name}', t['demo.name.marisol']))
    await press(page, t['demo.openExercise'])
    const action = locale === 'en' ? 'Try confirming the old amount' : 'Intentar confirmar el valor anterior'
    await expect(page.getByRole('button', { name: action })).toHaveCount(0)
    await press(page, t.confirmPayment)
    await expect(step(page)).toContainText(locale === 'en'
      ? 'December is outside the sample. See what a landlord receives.'
      : 'Diciembre no está en la muestra. Mira lo que recibe un arrendador.')
    const tally = page.locator('.demo-tally')
    const total = tally.locator('.demo-tally-total')
    await expect(total).toHaveText(cop('90,000'))
    const before = requests.length
    await press(page, action)
    const result = tally.getByRole('status')
    await expect(result).toBeFocused()
    await expect(result).toContainText(cop('100,000'))
    await expect(result).toContainText(t['demo.stale.reason'])
    await expect(tally).toContainText(t['demo.stale.simulation'])
    await expect(total).toHaveText(cop('90,000'))
    const link = tally.getByRole('link')
    await expect(link).toHaveAttribute('href', 'https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/tests/db/core.test.ts#L232')
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', 'noopener')
    await accessible(page)
    expect(requests.slice(before)).toEqual([])
    expect(attempts).toEqual([])
    if (process.env.DEMO_STALE_SHOTS) {
      await page.evaluate(() => window.scrollTo({ top: 0 }))
      await page.screenshot({ path: `${process.env.DEMO_STALE_SHOTS}/${locale}-${width}.png`, fullPage: true })
    }
    await press(page, t.back)
    await expect(result).toHaveCount(0)
    await press(page, t['demo.viewLetter'])
    await expect(step(page)).toHaveAttribute('data-step', 'done')
  })

  test(`012 AC-12: screenshots of the "Doesn't match" path (${locale})`, async ({ context, page }, info) => {
    test.skip(!disputeShots || info.project.name !== 'desktop', 'Set DEMO_DISPUTE_SHOTS=1; desktop project only')
    await watch(context)
    mkdirSync(disputeShots, { recursive: true })
    for (const [width, height] of [[390, 844], [1280, 900]]) {
      await page.setViewportSize({ width, height })
      await enter(page, locale)
      const save = async (name: string) => {
        await page.evaluate(() => window.scrollTo({ top: 0 }))
        await page.screenshot({ path: `${disputeShots}/${locale}-${width}x${height}-${name}.png` })
        await page.screenshot({ path: `${disputeShots}/${locale}-${width}x${height}-${name}-full.png`, fullPage: true })
      }
      await recordAndAsk(page, t)
      await save('1-choice')
      await page.locator('.demo-choices button').nth(1).click()
      await page.getByRole('button', { name: t['demo.mismatch.send'] }).click()
      await page.getByRole('button', { name: t['demo.switchTo'].replace('{name}', t['demo.name.marisol']) }).first().click()
      await page.getByRole('button', { name: t['demo.openExercise'] }).first().click()
      await save('2-pending')
      await page.getByRole('button', { name: t.confirmPayment }).click()
      await expect(page.locator('.receipt.featured')).toHaveClass(/confirmed/)
      await save('3-counted')
      await page.locator('.demo-guide').getByRole('button', { name: t['demo.viewLetter'] }).click()
      await expect(page.locator('[data-step="done"]')).toBeVisible()
      await save('4-final')
    }
  })
}

test('012 AC-3: two tabs are independent', async ({ context, page }) => {
  await watch(context)
  await enter(page, 'en')
  const other = await context.newPage()
  await other.goto('/demo')
  await page.getByRole('button', { name: 'Record payment' }).click()
  await page.getByRole('button', { name: 'Save payment' }).click()
  await page.getByRole('button', { name: 'Ask for confirmation' }).click()
  await page.getByRole('button', { name: 'Switch to Margaret Collins' }).first().click()
  await page.getByRole('button', { name: 'Confirm payment' }).click()
  await expect(page.locator('.receipt.featured')).toHaveClass(/confirmed/)
  // The second tab is untouched, before and after a moment of waiting.
  await other.waitForTimeout(300)
  await expect(other.locator('.demo')).toHaveAttribute('data-role', 'worker')
  await expect(other.getByRole('button', { name: 'Record payment' })).toBeEnabled()
  await expect(other.locator('.demo-month').first().locator('.receipt')).toHaveCount(3)
  await expect(other.locator('.demo-month', { hasText: 'December' })).toHaveCount(0)
  await other.close()
})

test('012 AC-1/AC-4: Margaret Collins sees nothing to confirm until Emily Carter has recorded and asked', async ({ context, page }) => {
  await watch(context)
  await enter(page, 'en')
  await page.getByRole('button', { name: 'Margaret Collins Confirms payments' }).click()
  await expect(page.getByText(catalogs.en['demo.review.empty'])).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirm payment' })).toHaveCount(0)
  await expect(page.locator('.demo-instruction')).toHaveAttribute('data-step', 'wait')
  await page.getByRole('button', { name: 'Switch to Emily Carter' }).first().click()
  await page.getByRole('button', { name: 'Record payment' }).click()
  await page.getByRole('button', { name: 'Save payment' }).click()
  await page.getByRole('button', { name: 'Margaret Collins Confirms payments' }).click()
  await expect(page.getByText(catalogs.en['demo.review.empty'])).toBeVisible()
  await accessible(page)
})

test('012 AC-8: the sample letter opens at the start, before anything is recorded', async ({ context, page }) => {
  await watch(context)
  await enter(page, 'en')
  await page.getByRole('button', { name: 'View sample letter' }).click()
  await expect(page.locator('.demo-letter')).toContainText('20 payments confirmed by both parties')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { name: 'My payments' })).toBeVisible()
})

test('012 AC-10: the tour is usable at 320 px and 200 % zoom', async ({ context, page }) => {
  await watch(context)
  await page.setViewportSize({ width: 320, height: 700 })
  await enter(page, 'es-CO')
  await noHorizontalScroll(page)
  await page.getByRole('button', { name: catalogs['es-CO'].recordPayment }).click()
  await noHorizontalScroll(page)
  await page.getByRole('button', { name: catalogs['es-CO'].savePayment }).click()
  await page.getByRole('button', { name: catalogs['es-CO'].askConfirmation }).click()
  await page.getByRole('button', { name: 'Cambiar a Laura Restrepo' }).first().click()
  await noHorizontalScroll(page)
  await accessible(page)
})

test('011/012: the landing offers the demo first, the live sample second and sign-in as a link', async ({ page }) => {
  await page.route(/\/(auth|rest)\//, route => route.fulfill({ status: 200, contentType: 'application/json', body: 'null' }))
  await page.goto('/')
  const actions = page.locator('.landing-hero .landing-actions').getByRole('link')
  const names = await actions.allInnerTexts()
  expect(names[0]).toBe('Try the demo')
  expect(names.at(-1)).toBe('Sign in or create an account')
  await expect(actions.first()).toHaveAttribute('href', '/demo')
  // The story ends with the same three offers.
  const end = page.locator('.story-actions').getByRole('link')
  expect((await end.allInnerTexts())[0]).toBe('Try the demo')
  await expect(end.last()).toHaveAttribute('href', '/sign-in')
})

for (const locale of locales) {
  test(`011 AC-14: the story explains the two periods beside the sample link (${locale})`, async ({ page }) => {
    await page.addInitScript(language => localStorage.setItem('constancia.locale', language), locale)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    const note = page.getByText(catalogs[locale]['landing.story.s7.periods'])
    const actions = page.locator('.story-actions')
    await actions.scrollIntoViewIfNeeded()
    if (process.env.NEXT_PUBLIC_DEMO_CERTIFICATE_URL) {
      await expect(note).toBeVisible()
      expect(await note.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(
        await actions.evaluate(el => el.getBoundingClientRect().top))
    } else await expect(note).toHaveCount(0)
    // The jump here plays the drawings on the way: contrast is measured once they have all come to rest.
    const story = page.locator('.landing-story')
    await expect.poll(async () => {
      const first = await story.innerHTML()
      await page.waitForTimeout(120)
      return first === await story.innerHTML()
    }, { timeout: 10_000, intervals: [0] }).toBe(true)
    await accessible(page)
  })
}

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`011 AC-27: correction and confirmation stay actionable during motion (${reducedMotion})`, async ({ page }) => {
    const t = catalogs.en
    await page.emulateMedia({ reducedMotion })
    await enter(page, 'en')
    // Keep the animations in progress even on slow machines while we act on the next control.
    await page.addStyleTag({ content: '.demo *, .demo *::before, .demo *::after { animation-play-state: paused !important; }' })
    await recordAndAsk(page, t)
    const motion = async (name: string) => {
      const names = await page.evaluate(() => document.getAnimations().map(a => (a as CSSAnimation).animationName))
      if (reducedMotion === 'reduce') expect(names).not.toContain(name)
      else expect(names).toContain(name)
    }
    await motion('demo-handoff')
    await page.locator('.demo-choices button').nth(1).click()
    await motion('demo-strike')
    const click = (name: string) => page.getByRole('button', { name }).first().click()
    await click(t['demo.mismatch.send'])
    await motion('demo-withdraw')
    await click(t['demo.switchTo'].replace('{name}', t['demo.name.marisol']))
    await click(t['demo.openExercise'])
    await click(t.confirmPayment)
    await motion('demo-copy')
    await motion('demo-total-in')
    if (reducedMotion === 'no-preference') {
      await expect(page.locator('.demo-roll [aria-hidden]')).toHaveText('USD 0.00')
    }
    await expect(page.locator('.demo-tally-total')).toHaveText('USD 90.00')
    await click(t['demo.reset.label'])
    await expect(page.getByRole('button', { name: t.recordPayment })).toBeVisible()
  })
}
