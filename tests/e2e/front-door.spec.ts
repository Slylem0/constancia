import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('AC-1/2 without scripts', () => {
  test.use({ javaScriptEnabled: false })
  test('search and link to a correction', async ({ page }) => {
    await page.goto('/help?lang=es-CO')
    await expect(page.locator('article')).toHaveCount(12)
    await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0)
    const field = page.getByRole('searchbox')
    await field.fill('MONTO')
    await field.press('Enter')
    await page.locator('article a').first().click()
    await expect(page).toHaveURL(/#amount$/)
    await expect(page.locator('article')).toHaveCount(12)
    await field.fill('zzzz')
    await field.press('Enter')
    await expect(page.locator('article')).toHaveCount(0)
    await expect(page.getByText('Ver todas las preguntas')).toBeVisible()
  })
})
for (const path of ['help', 'changes', 'status']) {
  test('AC-3/4/5 ' + path, async ({ page }, info) => {
    for (const lang of ['en', 'es-CO']) {
      await page.goto('/' + path + '?lang=' + lang)
      await expect(page.locator('main')).toHaveAttribute('lang', lang)
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await expect(page).toHaveTitle(await page.locator('h1').innerText())
      if (path === 'status') {
        await expect(page.locator('main')).toContainText('404')
        await expect(page.locator('main')).toContainText(lang === 'en' ? 'We could not check' : 'No pudimos comprobar')
      }
      if (path === 'changes') {
        const dates = await page.locator('article time').evaluateAll(all => all.map(el => el.getAttribute('datetime')))
        expect(dates.length).toBeGreaterThanOrEqual(10)
        expect(dates).toEqual([...dates].sort().reverse())
        expect(dates.at(-1)! >= '2026-12-01').toBe(true)
        await expect(page.locator('article h2')).toHaveCount(new Set(await page.locator('article h2').allInnerTexts()).size)
      }
      for (const route of ['help','changes','status'])
        await expect(page.locator('footer a[href^="/' + route + '?"]')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      if (process.env.FRONT_SHOTS) await page.screenshot({ path: '/tmp/front-shots/' + path + '-' + lang + '-' + info.project.name + '.png', fullPage: true })
    }
  })
}
