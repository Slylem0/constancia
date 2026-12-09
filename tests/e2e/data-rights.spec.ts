import { expect, test } from '@playwright/test'

test('AC-22 opens Your data from the privacy notice without signing in', async ({ page }, testInfo) => {
  await page.goto('/privacy?lang=en')
  const yourData = page.getByRole('link', { name: 'Your data' })
  await expect(yourData).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('privacy.png'), fullPage: true })
  await yourData.click()
  await expect(page.getByRole('heading', { name: 'Your data' })).toBeVisible()
  await expect(page.getByText('Pablo Nicolás Marín')).toBeVisible()
  await expect(page.getByRole('link', { name: 'pnicolasmarin2007@gmail.com' })).toBeVisible()
  await expect(page.getByText(/within 10 business days.*within 15 business days/)).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('your-data.png'), fullPage: true })
})

test('AC-19/21/22 downloads the same English JSON keys from Spanish Profile and Your data', async ({ page }, testInfo) => {
  const user = { id: 'export-owner', email: 'export@example.test' }
  const exported = { profile: { email: user.email, language: 'es-CO' }, links: [] }
  const replies: Record<string, unknown> = {
    'get-session': { user, session: { id: 'session', userId: user.id, token: 'session',
      expiresAt: '2099-01-01T00:00:00Z' } },
    token: { token: `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ sub: user.id, exp: 4102444800 })).toString('base64url')}.mock` },
    my_profile: [{ user_id: user.id, name: 'Marisol', locale: 'es-CO', time_zone: 'America/Bogota' }],
    export_my_data: exported,
    link: [],
    payment: [],
  }
  await page.route(/\/(auth|rest)\//, route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)!
    return route.fulfill({ json: replies[name] ?? {} })
  })

  await page.goto('/')
  const profile = page.getByRole('button', { name: 'Perfil', exact: true })
  await profile.click()
  await expect(page.getByRole('heading', { name: 'Perfil', exact: true })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('profile.png'), fullPage: true })
  for (const screen of ['Perfil', 'Tus datos']) {
    await expect(page.getByRole('heading', { name: screen, exact: true })).toBeVisible()
    const downloadEvent = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Descargar mis datos' }).click()
    const download = await downloadEvent
    expect(download.suggestedFilename()).toMatch(/^constancia-my-data-\d{4}-\d{2}-\d{2}\.json$/)
    const stream = await download.createReadStream()
    const chunks = []
    for await (const chunk of stream) chunks.push(chunk)
    expect(JSON.parse(Buffer.concat(chunks).toString('utf8'))).toEqual(exported)
    if (screen === 'Perfil') await page.getByRole('button', { name: 'Tus datos' }).click()
  }
  await expect(page.getByText(/10 días hábiles.*15 días hábiles/)).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('your-data-es.png'), fullPage: true })
})

test('AC-19/22 offers the export to a signed-in visitor before profile setup', async ({ page }) => {
  const user = { id: 'new-export-owner', email: 'new-export@example.test' }
  const tokenClaims = Buffer.from(JSON.stringify({ sub: user.id, exp: 4102444800 })).toString('base64url')
  const exported = { profile: { email: user.email, name: null }, links: [] }
  await page.route(/\/(auth|rest)\//, route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)!
    const replies: Record<string, unknown> = {
      'get-session': { user, session: { id: 'session', userId: user.id, token: 'session',
        expiresAt: '2099-01-01T00:00:00Z' } },
      token: { token: `eyJhbGciOiJIUzI1NiJ9.${tokenClaims}.mock` },
      my_profile: [],
      export_my_data: exported,
    }
    return route.fulfill({ json: replies[name] ?? {} })
  })

  await page.goto('/your-data?lang=en')
  const downloadButton = page.getByRole('button', { name: 'Download my data' })
  await expect(downloadButton).toBeVisible()
  const downloadEvent = page.waitForEvent('download')
  await downloadButton.click()
  await expect((await downloadEvent).failure()).resolves.toBeNull()
})
