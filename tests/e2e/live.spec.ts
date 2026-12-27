import { expect, test } from '@playwright/test'

test('AC-5 unavailable backend offers the local tour', async ({ page }) => {
  await page.route('**/live/rpc', route => route.fulfill({ status: 503 }))
  await page.goto('/live')
  await page.getByText('Create a room').click({ timeout: 5000 })
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
  await expect(page.getByRole('link', { name: /demo/ })).toHaveAttribute('href', '/demo')
})

test('AC-1–3 two browsers see the database refusal and a single total', async ({ page, browser, baseURL }) => {
  test.skip(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.E2E_BACKEND_URL ?? ''))
  const phone = await browser.newPage({ viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' })
  try {
    await page.goto('/live')
    await page.getByText('Create a room').click()
    const url = new URL((await page.getByRole('link', { name: /tab/ }).getAttribute('href'))!, baseURL)
    expect(url.search).toBe('')
    expect(url.hash).toMatch(/^#join=[A-F0-9]{12}&currency=USD$/)
    await phone.goto(url.href)
    await expect(phone.getByRole('heading', { name: 'Margaret Collins' })).toBeVisible()
    await expect(phone.locator('ol li').first()).toContainText(/Margaret Collins/)
    expect(new URL(phone.url()).hash).toBe('')
    await page.getByRole('button', { name: /Record.*45/ }).click()
    await phone.getByRole('button', { name: /Correct.*50/ }).click({ timeout: 3000 })
    const conflict = page.waitForResponse(response => response.status() === 409)
    await page.getByRole('button', { name: /Try.*45/ }).click()
    expect(await (await conflict).json()).toMatchObject({ code: 'PT409', message: 'payment_changed' })
    await expect(page.getByText(/PT409/)).toBeVisible()
    await expect(page.locator('.live-failed')).toHaveText(/USD\s45 refused/)
    await page.getByRole('button', { name: /Confirm.*50/ }).click()
    for (const screen of [page, phone]) {
      await expect(screen.getByText(/Total.*50/)).toBeVisible()
      expect(await screen.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
  } finally {
    await phone.close()
  }
})

test('AC-1, AC-2 and AC-6 typed invitation, direct confirmation and polling lifecycle', async ({ page, browser, baseURL }) => {
  test.skip(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.E2E_BACKEND_URL ?? ''))
  const phone = await browser.newPage({ locale: 'es-CO', viewport: { width: 360, height: 800 } })
  try {
    await page.goto('/live')
    await page.getByText('Create a room').click()
    const code = await page.locator('.amount').innerText()
    await phone.goto(new URL('/live', baseURL).href)
    await phone.getByRole('textbox').fill(code.toLowerCase())
    await phone.getByRole('textbox').press('Enter')
    await expect(phone.getByRole('heading', { name: 'Laura Restrepo' })).toBeVisible()
    await expect(phone.locator('ol li').first()).toContainText(/Laura Restrepo/)
    await phone.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, value: true }))
    let reads = 0
    phone.on('request', request => {
      if (request.url().endsWith('/live/rpc') && request.postDataJSON().action === 'read') reads++
    })
    await page.getByRole('button', { name: /Record.*50/ }).click()
    await phone.waitForTimeout(1700)
    expect(reads).toBe(0)
    await phone.evaluate(() => {
      Reflect.deleteProperty(document, 'hidden')
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await phone.getByRole('button', { name: /Confirmar.*50/ }).click()
    await expect(page.getByText(/Total.*50/)).toBeVisible()
    const completed = reads
    expect(completed).toBeGreaterThan(0)
    await phone.waitForTimeout(1700)
    expect(reads).toBe(completed)
  } finally {
    await phone.close()
  }
})

test('AC-7/8/10 recover offline on a waiting receipt and resume both tabs', async ({ page, browser, baseURL }) => {
  test.skip(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.E2E_BACKEND_URL ?? ''))
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await page.goto('/live')
    await page.getByText('Create a room').click()
    await expect(page.getByRole('link', { name: /tab/ })).toBeVisible()
    await page.reload()
    const link = await page.getByRole('link', { name: /tab/ }).getAttribute('href')
    await phone.goto(new URL(link!, baseURL).href)
    await page.getByRole('button', { name: /Record.*45/ }).click()
    await phone.getByRole('button', { name: /Correct.*50/ }).click()
    await phone.locator('del').waitFor()
    await phone.context().setOffline(true)
    await phone.waitForTimeout(3500)
    await expect(phone.getByText(/Reconnecting/)).toBeVisible()
    await expect(phone.locator('del')).toContainText('45')
    await phone.context().setOffline(false)
    await expect(phone.getByText(/Reconnecting/)).toHaveCount(0, { timeout: 8000 })
    await phone.reload()
    await expect(phone.locator('del')).toContainText('45')
    await page.getByRole('button', { name: /Try.*45/ }).click()
    await expect(page.getByText(/PT409/)).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: /Confirm.*50/ }).click()
    await expect(phone.getByText(/Total.*50/)).toBeVisible()
    await expect(page.locator('ol time')).toHaveCount(5)
    for (const p of [page,phone]) {
      expect(await p.evaluate(() => Object.keys(sessionStorage).filter(k => k.startsWith('live.')))).toEqual([])
    }
  } finally {
    await phone.close()
  }
})

test('AC-11 solo uses both secrets and can swap papers', async ({ page }) => {
  test.skip(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.E2E_BACKEND_URL ?? ''))
  const tokens = new Set<string>()
  page.on('request', req => {
    if (!req.url().endsWith('/live/rpc')) return
    const { action, token } = req.postDataJSON()
    if (['record','confirm'].includes(action)) tokens.add(token)
  })
  await page.goto('/live')
  await page.getByRole('button', { name: /both roles/ }).click()
  await page.getByRole('button', { name: /Record.*45/ }).click()
  await page.getByRole('button', { name: /Confirm.*45/ }).click()
  await expect(page.locator('.receipt.confirmed')).toHaveCount(2)
  expect(tokens.size).toBe(2)
  await page.getByText('Switch roles').click()
  await expect(page.locator('article h2').first()).toHaveText('Margaret Collins')
  await page.getByRole('button', { name: /Record.*50/ }).click()
  await page.getByRole('button', { name: /Confirm.*50/ }).click()
  await expect(page.getByText('Play again')).toBeVisible()
})

test('AC-7 separate next steps for full rooms and used invitations', async ({ page }) => {
  await page.route('**/live/rpc', route => route.fulfill({
    status: route.request().postDataJSON().action === 'create' ? 429 : 403,
  }))
  await page.goto('/live')
  await page.getByText('Create a room').click()
  await expect(page.getByText(/rooms are full/)).toBeVisible()
  await page.getByRole('textbox').fill('ABCD12345678')
  await page.getByRole('textbox').press('Enter')
  await expect(page.getByText(/expired or already used/)).toBeVisible()
})

test('AC-7 active credentials survive a 503 and clear on a real denial', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('live.first', JSON.stringify({
    token: '40000000-0000-4000-8000-000000000001',
  })))
  let calls = 0
  await page.route('**/live/rpc', route => route.fulfill({ status: ++calls === 1 ? 503 : 401 }))
  await page.goto('/live')
  await expect(page.getByText(/Reconnecting/)).toBeVisible()
  await expect(page.getByText(/room has closed/)).toBeVisible()
  expect(await page.evaluate(() => sessionStorage.getItem('live.first'))).toBeNull()
})

for (const [unit, expected] of [['USD', /USD\s45/], ['COP', /COP\s45\.000/], ['XYZ', /COP\s45\.000/]] as const) {
  test('025 AC-2 Spanish phone joining with ' + unit, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('constancia.locale', 'es-CO'))
    const requests: unknown[] = []
    await page.route('**/live/rpc', route => {
      requests.push(route.request().postDataJSON())
      return route.fulfill({ json: { worker: false, joined: true, amount: 45000, original: 45000, total: 0,
        token: 'mock', deadline: new Date(Date.now() + 60000).toISOString() } })
    })
    await page.goto('/live#join=ABCD12345678&currency=' + unit)
    await expect(page.locator('.live-values strong')).toHaveText(expected)
    expect(requests[0]).toEqual({ action: 'join', token: 'ABCD12345678' })
  })
}
