import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

for (const [path, heading] of [['/', 'constancia'], ['/v', 'Verify a document']]) {
  test(`AC-3/5: ${path} renders and passes axe in both languages`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await page.getByRole('button', { name: 'Español' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO')
    if (path === '/v') {
      await expect(page.getByRole('heading', { name: 'Verifica un documento' })).toBeVisible()
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO')
  })
}
