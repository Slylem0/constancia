import { createHash } from 'node:crypto'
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

test('AC-1/2/3/4/22: explains deletion, allows cancellation, checks the code, and shows the receipt', async ({ page }, testInfo) => {
  const user = { id: 'deletion-owner', email: 'deletion@example.test' }
  const tokenClaims = Buffer.from(JSON.stringify({ sub: user.id, exp: 4102444800 })).toString('base64url')
  let codesSent = 0
  let deletionAttempts = 0
  let submittedCode = ''
  await page.route(/\/(auth|rest)\//, route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)!
    if (name === 'send-verification-otp') codesSent++
    const replies: Record<string, unknown> = {
      'get-session': { user, session: { id: 'session', userId: user.id, token: 'session',
        expiresAt: '2099-01-01T00:00:00Z' } },
      token: { token: `eyJhbGciOiJIUzI1NiJ9.${tokenClaims}.mock` },
      my_profile: [{ user_id: user.id, name: 'Marisol', locale: 'en', time_zone: 'America/Bogota' }],
      consume_account_notices: { worker_deleted: false, witness_deleted: false },
      link: [],
      payment: [],
    }
    return route.fulfill({ json: replies[name] ?? {} })
  })
  await page.route('**/api/account/delete', route => {
    deletionAttempts++
    submittedCode = route.request().postDataJSON().code
    if (deletionAttempts === 1) return route.fulfill({ status: 400, json: { error: 'invalid_code' } })
    if (deletionAttempts === 2) return route.fulfill({ status: 500, json: { error: 'deletion_failed' } })
    return route.fulfill({ json: { deletion_id: 'test-deletion-reference', deleted_at: '2026-12-09T12:00:00Z' } })
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Profile', exact: true }).click()
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await expect(page.getByRole('heading', { name: 'Delete your account?' })).toBeVisible()
  await expect(page.getByText("This can't be undone.")).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('delete-confirmation.png'), fullPage: true })
  await page.getByRole('button', { name: 'Cancel' }).click()
  expect(codesSent).toBe(0)
  expect(deletionAttempts).toBe(0)
  await page.getByRole('button', { name: 'Your data', exact: true }).click()
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await page.getByRole('button', { name: 'Delete my account' }).click()
  expect(codesSent).toBe(1)
  expect(deletionAttempts).toBe(0)
  const code = page.getByLabel(/6-digit.*code/i)
  await code.fill('123456')
  await page.screenshot({ path: testInfo.outputPath('delete-email-code.png'), fullPage: true })
  await page.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(page.getByText(/code.*(invalid|expired)|expired.*code/i)).toBeVisible()
  expect(submittedCode).toBe('123456')
  await page.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(page.getByText(/couldn't delete your account/i)).toBeVisible()
  await page.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(page.getByText(/Your account was deleted on .*Reference: test-deletion-reference/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Profile', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Back to home page' })).toHaveAttribute('href', '/')
  await page.screenshot({ path: testInfo.outputPath('delete-receipt.png'), fullPage: true })
  await page.getByRole('button', { name: 'Español' }).click()
  const home = page.getByRole('link', { name: 'Volver al inicio' })
  await expect(home).toHaveAttribute('href', '/')
  await home.click()
  await expect(page.getByText('test-deletion-reference', { exact: false })).toHaveCount(0)
})

test('AC-12/13/26: former witnesses are numbered and deletion notices are shown once', async ({ page }) => {
  const user = { id: 'surviving-worker', email: 'surviving@example.test' }
  const claims = Buffer.from(JSON.stringify({ sub: user.id, exp: 4102444800 })).toString('base64url')
  const seen = new Set<string>()
  await page.route(/\/(auth|rest)\//, route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)!
    if (name === 'consume_account_notices') {
      const kind: string = route.request().postDataJSON().notice_kind
      const show = !seen.has(kind)
      seen.add(kind)
      return route.fulfill({ json: { worker_deleted: show && kind === 'worker_deleted',
        witness_deleted: show && kind === 'witness_deleted' } })
    }
    const replies: Record<string, unknown> = {
      'get-session': { user, session: { id: 'session', userId: user.id, token: 'session',
        expiresAt: '2099-01-01T00:00:00Z' } },
      token: { token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` },
      my_profile: [{ user_id: user.id, name: 'Marisol', locale: 'en', time_zone: 'America/Bogota',
        worker_deleted_notice: !seen.has('worker_deleted'), witness_deleted_notice: !seen.has('witness_deleted') }],
      link: ['2026-12-02T00:00:00Z', '2026-12-01T00:00:00Z'].map((created_at, index) => ({
        id: `closed-${index}`, worker_id: user.id, witness_id: null, display_name: 'Former witness',
        status: 'closed', created_at, accepted_at: null,
      })),
      payment: [],
    }
    return route.fulfill({ json: replies[name] ?? {} })
  })

  await page.goto('/')
  await expect(page.getByText('One of your witnesses deleted their account.', { exact: false })).toBeVisible()
  expect(seen.has('worker_deleted')).toBe(false)
  await page.getByRole('button', { name: 'My witnesses' }).click()
  await expect(page.getByText('A link was closed because the other person deleted their account.', { exact: false })).toBeVisible()
  await expect(page.getByText('Former witness (account deleted)', { exact: true })).toBeVisible()
  await expect(page.getByText('Former witness 2 (account deleted)', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'My witnesses' }).click()
  await expect(page.getByText('Former witness 2 (account deleted)', { exact: true })).toBeVisible()
  await expect(page.getByText('One of your witnesses deleted their account.', { exact: false })).toHaveCount(0)
  await expect(page.getByText('A link was closed because the other person deleted their account.', { exact: false })).toHaveCount(0)
})

// Spec 009 AC-17 (rev. 7): a deleted account keeps only the "new account" boolean.
const newAccountLine = {
  en: 'New account: created less than 30 days before its first confirmation',
  es: 'Cuenta nueva: creada menos de 30 días antes de su primera confirmación',
}

for (const flagged of [false, true]) test(`AC-17: issue and verify a certificate with a former witness and no account dates${
  flagged ? ' (new-account flag kept)' : ''}`, async ({ page }, info) => {
  const user = { id: 'demo-former-owner', email: 'demo-former@example.test' }
  const claims = Buffer.from(JSON.stringify({ sub: user.id, exp: 4102444800 })).toString('base64url')
  const token = 'a'.repeat(42) + 'A'
  const snapshot = {
    demo: 'true', worker_name: 'Demo Worker', from_date: '2026-11-01', to_date: '2026-12-01',
    issued_on: '2026-12-01', expires_on: '2027-01-01', declared_count: '1', disputed_count: '0',
    witness_count: '1', witnesses: [flagged ? { former_witness: 'true', new_account: 'true' } : { former_witness: 'true' }],
    months: [{ month: '2026-12', confirmed_count: '1', totals_minor: { COP: '10000' } }],
  }
  let issuedContent = ''
  await page.route(/\/(auth|rest)\//, async route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)!
    if (name === 'prepare_certificate') {
      expect(route.request().postDataJSON().link_ids).toEqual(['former-link'])
      return route.fulfill({ json: snapshot })
    }
    if (name === 'issue_certificate') {
      issuedContent = route.request().postDataJSON().content
      expect(JSON.parse(issuedContent)).toEqual(snapshot)
      return route.fulfill({ json: { id: 'cert', token, expires_at: '2027-01-01T00:00:00Z' } })
    }
    if (name === 'verify_certificate') {
      return route.fulfill({ json: { status: 'active', content: issuedContent, chain_intact: true,
        digest: createHash('sha256').update(issuedContent).digest('hex') } })
    }
    const replies: Record<string, unknown> = {
      'get-session': { user, session: { id: 'session', userId: user.id, token: 'session',
        expiresAt: '2099-01-01T00:00:00Z' } },
      token: { token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` },
      my_profile: [{ user_id: user.id, name: 'Demo Worker', locale: 'en', time_zone: 'America/Bogota', demo: true }],
      link: [{ id: 'former-link', worker_id: user.id, witness_id: null, display_name: 'Former witness',
        status: 'closed', created_at: '2026-11-01T00:00:00Z', accepted_at: null }],
      list_certificates: [],
      payment: [],
    }
    return route.fulfill({ json: replies[name] ?? {} })
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await page.getByRole('button', { name: 'Issue a certificate' }).click()
  await expect(page.getByRole('checkbox', { name: 'Former witness (account deleted)' })).toBeChecked()
  await page.getByRole('button', { name: 'Preview certificate' }).click()
  await expect(page.getByText('Former witness (account deleted)', { exact: true }).first()).toBeVisible()
  await expect(page.getByText(newAccountLine.en, { exact: true })).toHaveCount(flagged ? 1 : 0)
  await page.getByRole('button', { name: 'Issue certificate', exact: true }).click()
  await expect(page.getByText('Former witness (account deleted)', { exact: true }).first()).toBeVisible()
  await expect(page.getByText(newAccountLine.en, { exact: true })).toHaveCount(flagged ? 1 : 0)
  await page.goto('/v#t=' + token)
  const witnesses = page.locator('.verifier-witnesses li')
  await expect(page.locator('main > :first-child')).toHaveText("Demo data: not a real person's payments")
  await expect(witnesses).toHaveText([flagged ? `Former witness (account deleted)${newAccountLine.en}` : 'Former witness (account deleted)'])
  await expect(witnesses).not.toContainText(/Account created|Cuenta creada|account closed|cuenta cerrada/i)
  await page.screenshot({ path: info.outputPath(`former-witness${flagged ? '-new' : ''}-en.png`), fullPage: true })
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.locator('main > :first-child')).toHaveText('Datos de demostración: no son pagos de una persona real')
  await expect(witnesses).toHaveText([flagged ? `Testigo anterior (cuenta eliminada)${newAccountLine.es}` : 'Testigo anterior (cuenta eliminada)'])
  await page.screenshot({ path: info.outputPath(`former-witness${flagged ? '-new' : ''}-es.png`), fullPage: true })
})
