import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

for (const [path, heading] of [['/', 'Your payments, confirmed by the people who paid you.'], ['/v', 'Verify a document']]) {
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

// Link previews: title, description, Open Graph and Twitter tags, and the 1200x630 image.
const tagged = (html: string, attribute: 'name' | 'property', key: string) =>
  html.match(new RegExp(`<meta ${attribute}="${key}" content="([^"]*)"`))?.[1]

for (const [path, title, description] of [
  ['/', 'Constancia: payments confirmed by both parties', 'Record the payments you receive.'],
  ['/v', 'Verify a Constancia document', 'Check a Constancia document against the record.'],
]) {
  test(`share tags: ${path} has a title, description, Open Graph and Twitter tags`, async ({ request, baseURL }) => {
    const html = await (await request.get(path)).text()
    expect(html).toContain(`<title>${title}</title>`)
    expect(tagged(html, 'name', 'description')).toContain(description)
    expect(tagged(html, 'property', 'og:title')).toBe(title)
    expect(tagged(html, 'property', 'og:description')).toContain(description)
    expect(tagged(html, 'property', 'og:type')).toBe('website')
    expect(tagged(html, 'property', 'og:image:width')).toBe('1200')
    expect(tagged(html, 'property', 'og:image:height')).toBe('630')
    expect(tagged(html, 'property', 'og:image:alt')).toContain('COP 100,000')
    expect(tagged(html, 'name', 'twitter:card')).toBe('summary_large_image')
    expect(tagged(html, 'name', 'twitter:title')).toBe(title)
    const image = tagged(html, 'property', 'og:image')!
    expect(new URL(image).pathname).toBe('/og.png')
    expect(tagged(html, 'name', 'twitter:image')).toBe(image)
    // The preview image is served from this site as a 1200x630 PNG.
    const png = await (await request.get(new URL(image).pathname)).body()
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
    expect(baseURL).toBeTruthy()
  })
}

test('share tags: /v never carries the certificate token in any tag', async ({ page }) => {
  const token = 'a'.repeat(42) + 'A'
  const response = await page.goto('/v#t=' + token)
  expect(await response!.text()).not.toContain(token)
  await expect(page.getByRole('heading', { name: 'Certificate not found' }).or(page.getByRole('status'))).toBeVisible()
  const head = await page.evaluate(() => document.head.innerHTML)
  expect(head).not.toContain(token)
  expect(head).not.toContain('#t=')
})
