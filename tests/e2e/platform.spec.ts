import { expect, test } from '@playwright/test'

for (const locale of ['en', 'es-CO']) {
  test.describe(locale, () => {
    test.use({ locale, viewport: { width: 390, height: 844 } })
    test('localized missing page', async ({ page }) => {
      expect((await page.goto('/nope'))?.status()).toBe(404)
      await expect(page.getByRole('heading', {
        name: locale === 'en' ? 'Page not found' : 'Página no encontrada',
      })).toBeVisible()
      await expect(page.getByRole('link')).toHaveAttribute('href', '/')
      await page.screenshot({ path: `test-results/platform/404-${locale}.png` })
    })
  })
}

test('document policies', async ({ request }) => {
  for (const path of ['/', '/v', '/demo', '/nope']) {
    const headers = (await request.get(path)).headers()
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
    expect(headers['x-frame-options']).toBe('DENY')
    expect(headers['permissions-policy']).toBe(
      `camera=(), microphone=${path === '/v' ? '()' : '(self)'}, geolocation=()`)
    expect(headers['referrer-policy']).toBe(path === '/v' ? 'no-referrer' : 'strict-origin-when-cross-origin')
    expect(headers['cache-control']).toContain('no-cache')
  }
})

test('public pages load without CSP violations', async ({ page }) => {
  const violations: string[] = []
  page.on('console', message => {
    if (/content security policy/i.test(message.text())) violations.push(message.text())
  })
  for (const path of ['/', '/demo', '/v', '/sign-in', '/your-data', '/nope']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    expect(violations, path).toEqual([])
  }
})

test('unversioned assets are cached for one week', async ({ request }) => {
  for (const path of ['/atkinson-hyperlegible-next-latin.woff2', '/zilla-slab-600-latin.woff2',
    '/og.png', '/icon.svg', '/apple-icon.png', '/favicon.ico']) {
    const response = await request.head(path)
    expect(response.status(), path).toBe(200)
    expect(response.headers()['cache-control'], path).toBe('public, max-age=604800')
  }
})
