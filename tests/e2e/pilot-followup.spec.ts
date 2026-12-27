import { expect, test, type Page } from '@playwright/test'

const token = 'qjFgYUqaKHLOUqw-IKOdP7K7llCJa99Q'
const witness = { id: 'witness', email: 'witness@example.test', emailVerified: true }
const worker = { id: 'worker', email: 'worker@example.test', emailVerified: true }
const created_at = '2026-12-07T12:00:00Z'
const payment = {
  id: 'payment',
  link: { worker_id: worker.id, witness_id: witness.id, status: 'active', display_name: 'Karen Hughes' },
  payment_version: [{
    id: 'v1', version_number: 1, amount_minor: 100000, currency: 'COP', payment_date: '2026-12-07',
    method: 'cash', author_id: worker.id, created_at, hash: 'hash-v1',
    confirmation: [{ signer_id: worker.id, role: 'worker', decision: 'confirm', created_at }],
  }],
}

async function mockSession(page: Page, locale: 'en' | 'es-CO', flags = {}) {
  const claims = Buffer.from(JSON.stringify({ sub: witness.id, email: witness.email, exp: 4102444800 })).toString('base64url')
  await page.route('**/auth/**', route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)
    if (name === 'token') return route.fulfill({ json: { token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` } })
    return route.fulfill({ json: {
      user: witness,
      session: { id: 'session', userId: witness.id, token: 'mock-session', expiresAt: '2099-01-01T00:00:00Z' },
    } })
  })
  await page.route('**/rest/rpc/my_profile', route => route.fulfill({
    json: [{ user_id: witness.id, name: 'Karen Hughes', locale, time_zone: 'America/Bogota', ...flags }],
  }))
}

test('010 AC-5/8: a pending and then failed opening RPC leaves confirmation working', async ({ page }, info) => {
  await mockSession(page, 'en', { medicion_investigacion: true })
  const receipt = structuredClone(payment)
  await page.route('**/rest/payment?**', route => route.fulfill({ json: receipt }))
  const gate = Promise.withResolvers<void>()
  let openingBody: unknown
  await page.route('**/rest/rpc/confirmacion_abierta', async route => {
    openingBody = route.request().postDataJSON()
    await gate.promise
    await route.fulfill({ status: 500, json: { message: 'Simulated measurement failure' } })
  })
  await page.route('**/rest/rpc/respond_to_version', route => {
    expect(route.request().postDataJSON()).toEqual({ version_id: 'v1', seen_hash: 'hash-v1', decision: 'confirm' })
    receipt.payment_version[0].confirmation.push({ signer_id: witness.id, role: 'witness', decision: 'confirm', created_at })
    return route.fulfill({ json: null })
  })
  try {
    await page.goto('/confirm#p=payment')
    const confirm = page.getByRole('button', { name: 'Confirm payment', exact: true })
    await expect(confirm).toBeEnabled()
    await expect.poll(() => openingBody).toEqual({ version_id: 'v1' })
    await page.screenshot({ path: info.outputPath('confirmation.png'), fullPage: true })
    await confirm.click()
    await expect(page.getByText('Payment confirmed.', { exact: true })).toBeVisible()
    const failure = page.waitForResponse('**/rest/rpc/confirmacion_abierta')
    gate.resolve()
    expect((await failure).status()).toBe(500)
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0)
  } finally {
    gate.resolve()
  }
})

for (const { inviterDemo, locale, action, message } of [
  { inviterDemo: true, locale: 'en', action: 'Accept and continue', message: "Demo accounts can't be linked with real accounts" },
  { inviterDemo: false, locale: 'es-CO', action: 'Aceptar y continuar', message: 'Las cuentas de demostración no se pueden vincular con cuentas reales' },
] as const) {
  test(`010 AC-11: ${inviterDemo ? 'demo to real' : 'real to demo'} rejection in ${locale}`, async ({ page }, info) => {
    await mockSession(page, locale, { demo: !inviterDemo })
    await page.route('**/rest/rpc/preview_invitation', route => route.fulfill({
      json: [{ worker_name: inviterDemo ? 'Demo Worker' : 'Emily Carter', display_name: 'Karen Hughes', expires_at: '2099-01-01T00:00:00Z' }],
    }))
    await page.route('**/rest/rpc/accept_invitation', route => {
      expect(route.request().postDataJSON().token).toBe(token)
      return route.fulfill({ status: 403, json: { code: '42501', message: 'demo_link_mismatch' } })
    })
    await page.goto(`/join#i=${token}`)
    await page.getByRole('button', { name: action }).click()
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(message)
    await expect(page).toHaveURL(new RegExp(`/join#i=${token}$`))
    await page.screenshot({ path: info.outputPath('invitation-rejection.png'), fullPage: true })
  })
}
