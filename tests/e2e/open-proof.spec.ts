import { expect, test } from '@playwright/test'

test('020 AC-4 independent checks in both languages', async ({ page }) => {
  await page.goto('/check')
  await page.locator('a[href="/format"]').click({ timeout: 5000 })
  for (const words of [['production key', 'revoked', 'identity', 'money moved'],
    ['clave de producción', 'revocó', 'identidad', 'dinero']]) {
    for (const word of words) await expect(page.locator('main')).toContainText(word)
    for (const name of ['sample.json', 'verify.mjs', 'certificate-v1.md']) {
      await expect(page.locator(`a[download="${name}"]`)).toHaveAttribute('href', /^data:/)
    }
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
    await page.locator('button.lang').click()
  }
})
