import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const locales = ['en', 'es-CO'] as const
const catalogs = Object.fromEntries(locales.map(locale =>
  [locale, JSON.parse(readFileSync(`src/i18n/${locale}.json`, 'utf8'))])) as Record<(typeof locales)[number], typeof import('../../src/i18n/en.json')>
const shots = process.env.ONE_STORY_SHOTS

async function ready(page: Page, locale: (typeof locales)[number], path: string) {
  await page.route(/\/(auth|rest)\//, route => route.fulfill({ status: 200, contentType: 'application/json', body: 'null' }))
  await page.addInitScript(language => {
    if (!localStorage.getItem('constancia.locale')) localStorage.setItem('constancia.locale', language)
  }, locale)
  await page.goto(path)
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
}

async function sound(page: Page, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling').toBe(true)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  if (shots) await page.screenshot({ path: `${shots}/${name}-${test.info().project.name}.png`, fullPage: true })
}

for (const locale of locales) {
  const t = catalogs[locale]

  test(`023 AC-1/10: the landing section is ordered, still and usable by keyboard (${locale})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await ready(page, locale, '/')
    const section = page.getByRole('region', { name: t['one.title'] })
    await section.scrollIntoViewIfNeeded()
    const links = section.getByRole('link')
    await expect(links).toHaveText([t['one.sayLink'], t['one.liveLink'], t['one.askLink'], t['one.checkLink']])
    await links.first().focus()
    for (const link of [t['one.liveLink'], t['one.askLink'], t['one.checkLink']]) {
      await page.keyboard.press('Tab')
      await expect(page.getByRole('link', { name: link })).toBeFocused()
    }
    // The two phones are the largest picture of the section.
    const areas = await section.locator('[class*="said"], [class*="phones"], [class*="note"], [class*="strip"]')
      .evaluateAll(all => all.map(el => [String(el.className), el.clientWidth * el.clientHeight] as const))
    expect([...areas].sort((a, b) => b[1] - a[1])[0][0]).toContain('phones')
    expect(await section.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0)
    await page.setViewportSize({ width: 320, height: 700 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.setViewportSize(test.info().project.use.viewport!)
    await sound(page, `landing-${locale}`)
    if (shots) await section.screenshot({ path: `${shots}/section-${locale}-${test.info().project.name}.png` })
  })

  test(`023 AC-5/6: the trials lead to each other and home in one language (${locale})`, async ({ page }) => {
    await ready(page, locale, '/say')
    const steps = [['say', 'one.liveLink'], ['live', 'one.askLink'], ['ask', 'one.checkLink'], ['check', 'landing.demo']] as const
    for (const [path, next] of steps) {
      await expect(page).toHaveURL(new RegExp(`/${path}$`))
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      const nav = page.getByRole('navigation', { name: t['one.nav'] })
      await expect(nav.getByRole('link', { name: t.homeLink })).toHaveAttribute('href', '/')
      const link = nav.getByRole('link', { name: t[next] })
      await expect(link).toBeVisible()
      await sound(page, `${path}-${locale}`)
      await link.click()
    }
    await expect(page).toHaveURL(/\/demo$/)
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await page.goto('/format')
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await sound(page, `format-${locale}`)
    await page.getByRole('navigation', { name: t['one.nav'] }).getByRole('link', { name: t.homeLink }).click()
    await expect(page.getByRole('heading', { level: 1, name: t['landing.title'] })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
  })

  test(`023 AC-5: a declined or invalid request still has a way home (${locale})`, async ({ page }) => {
    await ready(page, locale, '/share#broken')
    await expect(page.getByRole('heading', { name: t['ask.invalid'] })).toBeVisible()
    await expect(page.getByRole('link', { name: t.homeLink })).toHaveAttribute('href', '/')
    await sound(page, `share-invalid-${locale}`)
  })

  test(`023 AC-8: Help shows the new answers (${locale})`, async ({ page }) => {
    await page.goto('/help?lang=' + locale)
    for (const id of ['drafts', 'listen', 'request', 'offline'] as const) {
      await expect(page.locator('#' + id)).toContainText(t[`front.${id}Body`])
    }
    await expect(page.locator('#offline').getByRole('link', { name: t['check.title'], exact: true })).toHaveAttribute('href', '/check')
    await sound(page, `help-${locale}`)
  })
}
