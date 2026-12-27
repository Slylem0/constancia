import { expect, test } from '@playwright/test'

const link = { id: '8d86d15a-9855-4106-91fe-6dabd6dcf641', worker_id: 'worker', witness_id: 'witness',
  status: 'active', display_name: 'Karen Hughes' }

for (const locale of ['en', 'es-CO']) {
  test.describe(locale, () => {
    test.use({ locale })
    test(`AC-1/2/5/6/9/11 reviews screenshots and explicitly saves in ${locale}`, async ({ page }, info) => {
      const spanish = locale === 'es-CO'
      const user = { id: 'worker', email: 'worker@example.test', emailVerified: true }
      const claims = Buffer.from(JSON.stringify({ sub: user.id, email: user.email, exp: 4102444800 })).toString('base64url')
      const token = `eyJhbGciOiJIUzI1NiJ9.${claims}.mock`
      const writes: unknown[] = []
      await page.route(/\/(auth|rest)\//, async route => {
        switch (new URL(route.request().url()).pathname.split('/').at(-1)) {
          case 'get-session': return route.fulfill({ json: { user, session: {
            id: 'session', userId: user.id, token: 'test-token', expiresAt: '2099-01-01T00:00:00Z',
          } } })
          case 'token': return route.fulfill({ json: { token } })
          case 'my_profile': return route.fulfill({ json: [{ user_id: user.id, name: 'Emily Carter',
            locale, time_zone: 'America/Bogota' }] })
          case 'link': return route.fulfill({ json: [link] })
          case 'payment': return route.fulfill({ json: [] })
          case 'record_payment':
            writes.push(route.request().postDataJSON())
            return route.fulfill({ json: 'payment' })
          default: return route.fulfill({ json: {} })
        }
      })
      let enabled = false
      let uploadStatus = 502
      await page.route('**/api/screenshot', route => {
        const request = route.request()
        if (request.method() === 'GET') return route.fulfill({ json: { enabled } })
        expect(request.headers().authorization).toBe(`Bearer ${token}`)
        expect(request.headers()['x-payment-link']).toBe(link.id)
        expect(request.headers()['content-type']).toBe('image/png')
        if (uploadStatus !== 200) return route.fulfill({ status: uploadStatus, json: null })
        return route.fulfill({ json: { amount_minor: 11000000, currency: 'COP', date: '2025-12-05', method: 'wallet' } })
      })
      await page.goto('/')
      const record = spanish ? 'Registrar pago' : 'Record payment'
      const useScreenshot = spanish ? 'Usar captura' : 'Use screenshot'
      await page.getByRole('button', { name: record, exact: true }).click()
      await page.getByRole('button', { name: useScreenshot }).click()
      await expect(page.getByText(spanish ? 'No pudimos leer la captura.' : 'We couldn’t read the screenshot.')).toBeVisible()
      enabled = true
      await page.getByRole('button', { name: useScreenshot }).click()
      await expect(page.getByText(spanish ? 'Si puedes, recorta nombres y números de teléfono.' :
        'Crop out names and phone numbers if you can.')).toBeVisible()
      const choose = page.getByRole('button', { name: spanish ? 'Elige un archivo JPG o PNG (hasta 5 MB)' :
        'Choose a JPG or PNG (up to 5 MB)' })
      async function selectImage() {
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), choose.click()])
        await chooser.setFiles('tests/evals/screenshots/nequi-01.png')
      }
      const amount = page.getByLabel(spanish ? 'Valor' : 'Amount', { exact: true })
      await selectImage()
      await expect(page.getByText(spanish ? 'No pudimos leer la captura.' : 'We couldn’t read the screenshot.')).toBeVisible()
      await expect(amount).toBeEmpty()
      uploadStatus = 429
      await selectImage()
      await expect(page.getByText(spanish ? 'Alcanzaste el límite de hoy.' : 'You’ve reached today’s limit')).toBeVisible()
      await expect(amount).toBeEmpty()
      uploadStatus = 200
      await selectImage()
      await expect(page.getByText(spanish ? 'Sugerido: revísalo' : 'Suggested: please review')).toBeVisible({ timeout: 10_000 })
      await expect(amount).toHaveValue('110000')
      await expect(page.locator('input[type=date]')).toHaveValue('2025-12-05')
      await expect(page.getByLabel(spanish ? 'Moneda' : 'Currency')).toHaveValue('COP')
      await expect(page.locator('select').last()).toHaveValue('wallet')
      expect(writes).toEqual([])
      await page.screenshot({ path: info.outputPath(`screenshot-proposal-${locale}.png`), fullPage: true })
      await amount.fill('111000')
      // Rotating a tablet or resizing the window crosses the desktop breakpoint. The form must survive it:
      // it used to reset, and saved today's date and cash instead of what was on screen.
      const size = page.viewportSize()!
      for (const width of [700, 1280, size.width]) {
        await page.setViewportSize({ width, height: size.height })
        await expect(page.locator('.app-shell')).toHaveCount(width >= 1024 ? 1 : 0)
        await expect(amount).toHaveValue('111000')
        await expect(page.locator('input[type=date]')).toHaveValue('2025-12-05')
        await expect(page.locator('select').last()).toHaveValue('wallet')
      }
      await page.getByRole('button', { name: spanish ? 'Guardar pago' : 'Save payment', exact: true }).click()
      await expect.poll(() => writes).toEqual([expect.objectContaining({ amount_minor: 11100000,
        currency: 'COP', paid_on: '2025-12-05', method: 'wallet', origin: 'ai_suggested' })])
    })
  })
}

// Spec 013 AC-25 (with AC-1): a proposal never fills the reference; it keeps what the worker typed, or the field
// stays empty, unless the proposed method is cash or other.
test('013 AC-25: screenshot proposals keep the typed reference and clear it only for cash or other', async ({ page }) => {
  const user = { id: 'worker', email: 'worker@example.test', emailVerified: true }
  const claims = Buffer.from(JSON.stringify({ sub: user.id, email: user.email, exp: 4102444800 })).toString('base64url')
  const writes: Record<string, unknown>[] = []
  await page.route(/\/(auth|rest)\//, async route => {
    switch (new URL(route.request().url()).pathname.split('/').at(-1)) {
      case 'get-session': return route.fulfill({ json: { user, session: {
        id: 'session', userId: user.id, token: 'test-token', expiresAt: '2099-01-01T00:00:00Z',
      } } })
      case 'token': return route.fulfill({ json: { token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` } })
      case 'my_profile': return route.fulfill({ json: [{ user_id: user.id, name: 'Emily Carter', locale: 'en', time_zone: 'America/Bogota' }] })
      case 'link': return route.fulfill({ json: [link] })
      case 'payment': return route.fulfill({ json: [] })
      case 'record_payment':
        writes.push(route.request().postDataJSON())
        return route.fulfill({ json: 'payment' })
      default: return route.fulfill({ json: {} })
    }
  })
  let method = 'wallet'
  await page.route('**/api/screenshot', route => route.request().method() === 'GET'
    ? route.fulfill({ json: { enabled: true } })
    // The route answers only the four fields (unit AC-25); this checks what the form does with them.
    : route.fulfill({ json: { amount_minor: 11000000, currency: 'COP', date: '2025-12-05', method } }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Record payment', exact: true }).click()
  await page.getByRole('button', { name: 'Use screenshot' }).click()
  const methodField = page.getByLabel('Payment method')
  const reference = page.getByLabel('Reference (optional)')
  async function read(proposed: string) {
    method = proposed
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'),
      page.getByRole('button', { name: 'Choose a JPG or PNG (up to 5 MB)' }).click()])
    const answered = page.waitForResponse(response =>
      response.url().endsWith('/api/screenshot') && response.request().method() === 'POST')
    await chooser.setFiles('tests/evals/screenshots/nequi-01.png')
    await answered
    await expect(page.getByText('Reading screenshot…')).toHaveCount(0)
    await expect(methodField).toHaveValue(proposed)
  }
  await read('wallet')
  await expect(reference).toHaveValue('')
  await reference.fill('4821')
  await read('transfer')
  await expect(reference).toHaveValue('4821')
  // Crossing the desktop breakpoint keeps the typed ending, like the other fields.
  const size = page.viewportSize()!
  for (const width of [1280, size.width]) {
    await page.setViewportSize({ width, height: size.height })
    await expect(reference).toHaveValue('4821')
  }
  for (const proposed of ['cash', 'other']) {
    await read('transfer')
    await reference.fill('4821')
    await read(proposed)
    await expect(reference).toHaveCount(0)
  }
  await methodField.selectOption('wallet')
  await expect(reference).toHaveValue('')
  await page.getByRole('button', { name: 'Save payment', exact: true }).click()
  await expect.poll(() => writes).toEqual([expect.objectContaining({ method: 'wallet', reference: null, origin: 'ai_suggested' })])
})
