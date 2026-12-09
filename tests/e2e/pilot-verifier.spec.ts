import { createHash } from 'node:crypto'
import { globSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test('010 AC-12: the verified demo banner appears first in both languages', async ({ page }) => {
  const content = JSON.stringify({
    declared_count: '0', demo: 'true', disputed_count: '0', expires_on: '2027-03-01',
    from_date: '2026-12-01', issued_on: '2026-12-01', months: [], to_date: '2026-12-01',
    witness_count: '0', witnesses: [], worker_name: 'Demo Worker',
  })
  await page.route('**/rest/rpc/verify_certificate', route => route.fulfill({
    json: { status: 'active', content, chain_intact: true, digest: createHash('sha256').update(content).digest('hex') },
  }))
  await page.goto('/v#t=' + 'a'.repeat(42) + 'A')
  await expect(page.locator('main > :first-child')).toHaveText("Demo data: not a real person's payments")
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.locator('main > :first-child')).toHaveText('Datos de demostración: no son pagos de una persona real')
})

test('HTML revalidates while hashed assets are immutable', async ({ request }) => {
  const paths = new Set(globSync('**/page.{js,jsx,ts,tsx}', { cwd: 'src/app', exclude: ['**/_*/**'] }).map(page => '/' + page.split('/').slice(0, -1)
    .filter(segment => !segment.startsWith('(') && !segment.startsWith('@'))
    .map(segment => segment.startsWith('[') ? 'cache-check' : segment)
    .join('/')))
  expect(paths.size).toBeGreaterThan(0)
  for (const path of paths) {
    const html = await request.head(path)
    expect(html.headers()['cache-control'], path).toMatch(/(?:no-cache|no-store|(?:^|[, ])max-age=0(?:,|$))/)
  }
  const html = await (await request.get('/')).text()
  const asset = html.match(/\/_next\/static\/[^" ]+\.js/)?.[0]
  expect(asset).toBeTruthy()
  expect((await request.head(asset!)).headers()['cache-control']).toContain('immutable')
})
