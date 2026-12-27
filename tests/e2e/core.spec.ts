import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mkdirSync, readFileSync } from 'node:fs'

const worker = { id: 'worker', email: 'worker@example.test', emailVerified: true }
const witness = { id: 'witness', email: 'witness@example.test', emailVerified: true }
const token = 'ad30bc56'.repeat(8)
const paymentId = '109b51a3-78db-4aa2-823c-e6eade3cf092'
const link = {
  id: 'link', worker_id: worker.id, witness_id: witness.id, display_name: 'Karen Hughes',
  status: 'active', created_at: '2024-12-01T12:00:00Z', accepted_at: '2024-12-01T12:00:00Z',
}
const payment = {
  id: 'payment', link: link, payment_version: [{
    id: 'v1', version_number: 1, amount_minor: 11000000, currency: 'COP', payment_date: '2024-12-01',
    method: 'cash', reference: null as string | null, author_id: worker.id, created_at: '2024-12-01T12:00:00Z', hash: 'hash-v1',
    confirmation: [{ signer_id: worker.id, role: 'worker', decision: 'confirm', created_at: '2024-12-01T12:00:00Z' }],
  }],
}

async function mock(page: Page, options: {
  signedIn?: typeof worker
  newProfile?: boolean
  magicLink?: boolean
  googleUser?: typeof worker
  locale?: string
  zone?: string
  rpcError?: Record<string, string>
  receipt?: typeof payment
  links?: (Omit<typeof link, 'witness_id' | 'accepted_at'> & { witness_id: string | null; accepted_at: string | null })[]
} = {}) {
  let user = options.signedIn
  let googleCallback: string | undefined
  let hasProfile = !options.newProfile
  let locale = options.locale ?? 'en'
  const writes: { name: string; body: Record<string, unknown> }[] = []
  const receipt = structuredClone(options.receipt ?? payment)
  const profile = () => user && hasProfile ? {
    user_id: user.id, name: user.id === worker.id ? 'Emily Carter' : 'Karen Hughes', locale: locale, time_zone: options.zone ?? 'America/Bogota',
  } : null
  const session = () => user ? {
    user, session: { id: 'session', userId: user.id, token: 'mock-session', expiresAt: '2099-01-01T00:00:00Z' },
  } : null
  await page.route(/\/(auth|rest)\//, async route => {
    const request = route.request()
    const url = new URL(request.url())
    const name = url.pathname.split('/').at(-1)!
    const body = request.postDataJSON() as Record<string, unknown> | null
    const origin = request.headers().origin
    const cors = origin ? {
      'access-control-allow-origin': origin,
      'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-expose-headers': 'X-AmplifyGen3-Set-Session',
    } : undefined
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const reply = (json: unknown, status = 200, headers?: Record<string, string>) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(json), headers: { ...cors, ...headers } })
    const error = options.rpcError?.[name]
    if (error) return reply({ message: error }, 400)
    switch (name) {
      case 'methods': return reply({
        magicLink: options.magicLink === true, emailOtp: true,
        social: options.googleUser ? [{ id: 'google', name: 'Google' }] : [],
      })
      case 'social': {
        expect(body?.provider).toBe('google')
        const callback = new URL(String(body?.callbackURL))
        googleCallback = callback.href
        return reply({ url: new URL('/auth/mock-google', url).href }, 200, body?.amplifygen3Resume ? {
          'X-AmplifyGen3-Set-Session': JSON.stringify(['amplifygen3.state=mock-state; Path=/; HttpOnly']),
        } : undefined)
      }
      case 'mock-google': {
        const callback = new URL(googleCallback!)
        if (callback.origin !== url.origin) callback.searchParams.set('amplifygen3_resume', 'mock-handle')
        else user = options.googleUser
        return route.fulfill({ status: 302, headers: { location: callback.href } })
      }
      case 'exchange':
        expect(body?.code).toBe('mock-email-code')
        user = witness
        return reply({ success: true }, 200, {
          'X-AmplifyGen3-Set-Session': JSON.stringify(['amplifygen3.session_token=mock-session; Path=/; HttpOnly']),
        })
      case 'resume':
        expect(body?.handle).toBe('mock-handle')
        expect(request.headers()['x-amplifygen3-session']).toContain('amplifygen3.state=mock-state')
        user = options.googleUser
        return reply({ redirectTo: googleCallback }, 200, {
          'X-AmplifyGen3-Set-Session': JSON.stringify(['amplifygen3.session_token=mock-session; Path=/; HttpOnly']),
        })
      case 'get-session': return reply(session())
      case 'token': {
        if (!user) return reply(null, 401)
        const claims = Buffer.from(JSON.stringify({ sub: user.id, email: user.email, exp: 4102444800 })).toString('base64url')
        return reply({ token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` })
      }
      case 'send-verification-otp': return reply({ success: true })
      case 'email-otp':
        if (body?.otp !== '123456') return reply({ code: 'INVALID_OTP', message: 'Invalid OTP' }, 400)
        user = body.email === witness.email ? witness : worker
        return reply(session())
      case 'my_profile': return reply(profile() ? [profile()] : [])
      case 'payment': return reply(url.searchParams.has('id') ? receipt : [receipt])
      case 'link': return reply(options.links ?? [link])
      case 'list_certificates': return reply([])
      case 'preview_invitation': return reply([{ worker_name: 'Emily Carter', display_name: link.display_name, expires_at: '2099-01-01T00:00:00Z' }])
    }
    if (body) writes.push({ name, body })
    switch (name) {
      case 'update_profile': locale = String(body?.locale); return reply(profile())
      case 'sign-out': user = undefined; return reply({ success: true })
      case 'create_profile': hasProfile = true; return reply(null)
      case 'invite_witness': return reply(token)
      case 'record_payment': return reply('payment')
      case 'respond_to_version': {
        const version = receipt.payment_version.at(-1)!
        if (body?.seen_hash !== version.hash) return reply({ message: 'payment_changed' }, 400)
        version.confirmation.push({
          signer_id: user!.id, role: user!.id === worker.id ? 'worker' : 'witness',
          decision: String(body.decision), created_at: version.created_at,
        })
        return reply(null)
      }
      case 'correct_payment': {
        const version = receipt.payment_version.at(-1)!
        receipt.payment_version.push({
          ...version, id: 'v' + (version.version_number + 1), version_number: version.version_number + 1, amount_minor: Number(body?.amount_minor), hash: 'hash-v2', author_id: user!.id,
          payment_date: String(body?.paid_on), reference: (body?.reference ?? null) as string | null,
          confirmation: [{ signer_id: user!.id, role: user!.id === worker.id ? 'worker' : 'witness', decision: 'confirm', created_at: version.created_at }],
        })
        return reply(null)
      }
      default: return reply(null)
    }
  })
  return writes
}

async function screenshot(page: Page, name: string, project: string) {
  if (process.env.CONSTANCIA_SCREENSHOTS) {
    await page.screenshot({ path: `${process.env.CONSTANCIA_SCREENSHOTS}/${project}-${name}.png`, fullPage: true })
  }
}

test('001 AC-1/2/3/5/8/17/20: same-tab code, separate consent and invitation notice', async ({ page }, info) => {
  const writes = await mock(page, { newProfile: true })
  await page.goto(`/join#i=${token}`)
  await page.getByLabel('Email address').fill(witness.email)
  await screenshot(page, 'sign-in', info.project.name)
  await page.getByRole('button', { name: 'Send code', exact: true }).click()
  await page.getByLabel('6-digit code').fill('654321')
  await screenshot(page, 'email-code', info.project.name)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('The code is invalid or expired; request a new one')
  await page.getByLabel('6-digit code').fill('123456')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByLabel('Your name').fill('Karen Hughes')
  await expect(page.getByRole('checkbox')).toHaveCount(2)
  await expect(page.getByRole('checkbox').first()).not.toBeChecked()
  await expect(page.getByRole('checkbox').last()).not.toBeChecked()
  await screenshot(page, 'profile', info.project.name)
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText('Constancia is only for people 18 or older.')).toBeVisible()
  await page.getByRole('checkbox').last().check()
  await page.getByRole('button', { name: 'Save profile' }).click()
  expect(writes).toEqual([])
  await page.getByRole('checkbox').first().check()
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByRole('heading', { name: 'Emily Carter asks you to confirm the payments you make to them.' })).toBeVisible()
  await expect(page.getByText('Karen Hughes', { exact: true })).toBeVisible()
  await screenshot(page, 'accept-invitation', info.project.name)
  await page.getByRole('button', { name: 'Accept and continue' }).click()
  await expect(page.getByText('Invitation accepted.')).toBeVisible()
  expect(writes.map(({ name }) => name)).toEqual(['create_profile', 'accept_invitation'])
  expect(writes[0].body.notice_version).toBe(writes[1].body.notice_version)
})

test('001 AC-4/11/18 and 002 AC-1/2/8/9/10/15: witnesses, payment form, duplicate and sharing', async ({ page }, info) => {
  const writes = await mock(page, { signedIn: worker })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'My payments' })).toBeVisible()
  await expect(page.getByText('Declared', { exact: true })).toBeVisible()
  await screenshot(page, 'payments', info.project.name)
  await page.getByRole('button', { name: 'My clients' }).click()
  await expect(page.getByText('Karen Hughes', { exact: true })).toBeVisible()
  await screenshot(page, 'witnesses', info.project.name)
  await page.getByRole('button', { name: 'Invite a client' }).click()
  await page.getByLabel('Client display name').fill('Karen Hughes2')
  await page.getByRole('button', { name: 'Create invitation' }).click()
  expect(writes).toEqual([])
  await page.getByLabel('Client display name').fill('Karen Hughes')
  await screenshot(page, 'invite-witness', info.project.name)
  await page.getByRole('button', { name: 'Create invitation' }).click()
  await expect(page.getByRole('link', { name: 'Share on WhatsApp' })).toHaveAttribute('href', /join%23i%3D/)
  await screenshot(page, 'share-invitation', info.project.name)
  await page.getByRole('button', { name: 'My payments', exact: true }).click()
  await page.getByRole('button', { name: 'Record payment' }).click()
  await expect(page.getByRole('textbox')).toHaveCount(2)
  await expect(page.locator('textarea')).toHaveCount(0)
  await page.getByLabel('Amount').fill('1.5')
  await page.getByRole('button', { name: 'Save payment' }).click()
  await expect(page.getByText('Enter a valid amount for this currency.')).toBeVisible()
  await page.getByLabel('Amount').fill('110000')
  await page.getByLabel('Payment date').fill('2024-12-01')
  await screenshot(page, 'record-payment', info.project.name)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Save payment' }).click()
  await expect(page.getByText('You already recorded an identical payment. Is this another one?')).toBeVisible()
  await page.getByRole('button', { name: 'Record another payment' }).click()
  await expect(page.getByRole('link', { name: 'Ask for confirmation', exact: true })).toHaveAttribute('href', /confirm%23p%3Dpayment/)
  await screenshot(page, 'share-payment', info.project.name)
  expect(writes.map(({ name }) => name)).toEqual(['invite_witness', 'record_payment'])
})

test('003 AC-1/2/4/5/6/10/13: review, correct or confirm the exact receipt', async ({ page }, info) => {
  const writes = await mock(page, { signedIn: witness })
  await page.goto('/confirm#p=payment')
  await expect(page.getByText('COP 110,000', { exact: true })).toBeVisible()
  await expect(page.locator('article').getByText('Version 1', { exact: true })).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await screenshot(page, 'review-payment', info.project.name)
  await page.getByRole('button', { name: 'Doesn’t match' }).click()
  // Cash keeps the correction form and its texts as they were before spec 013.
  await expect(page.getByText('Change the amount or date. The other party will review the new version.', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Reference (optional)')).toHaveCount(0)
  await page.getByLabel('Amount').fill('120000')
  await screenshot(page, 'correct-payment', info.project.name)
  await page.getByRole('button', { name: 'Save correction' }).click()
  await expect(page.getByText('COP 120,000', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirm payment' })).toHaveCount(0)
  await page.getByText('Version history').click()
  await expect(page.getByText('Replaced', { exact: true })).toBeVisible()
  await screenshot(page, 'version-history', info.project.name)
  expect(writes).toEqual([{ name: 'correct_payment', body: {
    payment_id: 'payment', current_hash: 'hash-v1', amount_minor: 12000000, currency: 'COP', paid_on: '2024-12-01', method: 'cash',
    reference: null,
  } }])
})

test('003 AC-2/4: confirming adds the carbon copy and removes the action', async ({ page }, info) => {
  const writes = await mock(page, { signedIn: witness })
  await page.goto('/confirm#p=payment')
  await page.getByRole('button', { name: 'Confirm payment' }).click()
  await expect(page.getByText('Payment confirmed.', { exact: true })).toBeVisible()
  await expect(page.locator('.receipt.confirmed')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirm payment' })).toHaveCount(0)
  await screenshot(page, 'confirmed-payment', info.project.name)
  expect(writes).toEqual([{ name: 'respond_to_version', body: {
    version_id: 'v1', seen_hash: 'hash-v1', decision: 'confirm',
  } }])
})

for (const [message, copy] of [
  ['self_witness', "You can't be your own client"],
  ['invalid_invitation', 'This link was already used or has expired. Ask for a new one.'],
]) {
  test(`001 AC-6/7: rejected invitations block acceptance (${message})`, async ({ page }) => {
    const writes = await mock(page, { signedIn: worker, rpcError: { preview_invitation: message } })
    await page.goto(`/join#i=${token}`)
    await expect(page.getByText(copy, { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Accept and continue' })).toHaveCount(0)
    expect(writes).toEqual([])
  })
}

test('001 AC-10/11/12/13: link states, three independent links, leaving and invite limit', async ({ page }, info) => {
  const links = [
    { ...link, id: 'one', display_name: 'Karen Hughes' },
    { ...link, id: 'two', display_name: 'Sofia' },
    { ...link, id: 'three', display_name: 'Luis' },
    { ...link, id: 'four', witness_id: null, accepted_at: null, status: 'invited', display_name: 'Lucía',
      created_at: new Date().toISOString() },
    { ...link, id: 'incoming', witness_id: worker.id, worker_id: witness.id, display_name: 'Emily Carter' },
  ]
  const writes = await mock(page, { signedIn: worker, links, rpcError: { invite_witness: 'invitation_daily_limit' } })
  await page.goto('/')
  await page.getByRole('button', { name: 'My clients' }).click()
  // Phones list each client as a card; desktop shows a table. Both name the state and then explain it (017 AC-20).
  const desktop = info.project.name === 'desktop'
  const own = desktop ? page.getByRole('table').first() : page.getByRole('list').first()
  await expect(own.getByText('Active', { exact: true })).toHaveCount(3)
  await expect(own.getByText('Pending invitation', { exact: true })).toHaveCount(1)
  await page.getByRole('button', { name: 'Leave this link' }).click()
  await expect(page.getByText('Your earlier confirmations stay in the payment history.')).toBeVisible()
  await page.getByRole('button', { name: 'Leave link', exact: true }).click()
  await expect(page.getByText(/^Inactive/)).toBeVisible()
  await page.getByRole('button', { name: 'Invite a client' }).click()
  await page.getByLabel('Client display name').fill('Elena')
  await page.getByRole('button', { name: 'Create invitation' }).click()
  await expect(page.getByText("You've reached today's invitation limit")).toBeVisible()
  expect(writes).toEqual([{ name: 'leave_link', body: { link_id: 'incoming' } }])
})

test('001 AC-14/15 and 002 AC-12/14: profile locale, Bogotá and translated values', async ({ page }, info) => {
  const writes = await mock(page, { signedIn: worker, locale: 'es-CO' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Mis pagos' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO')
  await expect(page.locator('.line-amount').getByText('$ 110.000')).toBeVisible()
  await page.getByRole('button', { name: 'Perfil', exact: true }).click()
  await expect(page.getByLabel('País')).toHaveValue('America/Bogota')
  await expect(page.getByLabel('País').getByRole('option', { name: 'Colombia' })).toHaveCount(1)
  await expect(page.getByLabel('País').getByRole('option', { name: 'México (Ciudad de México)' })).toHaveCount(1)
  expect(writes).toEqual([])
  await page.getByRole('button', { name: 'English' }).click()
  await expect.poll(() => writes.length).toBe(1)
  await expect(page.getByLabel('Country').getByRole('option', { name: 'Mexico (Mexico City)' })).toHaveCount(1)
  await page.getByLabel('Country').selectOption({ label: 'Peru' })
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText('Profile saved.')).toBeVisible()
  await screenshot(page, 'profile-settings', info.project.name)
  expect(writes.map(({ name, body }) => [name, body.locale, body.time_zone])).toEqual([
    ['update_profile', 'en', 'America/Bogota'],
    ['update_profile', 'en', 'America/Lima'],
  ])
})

test('001 AC-14: a saved zone outside the list stays selectable and is kept', async ({ page }) => {
  const writes = await mock(page, { signedIn: worker, zone: 'Europe/Madrid' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Profile', exact: true }).click()
  await expect(page.getByLabel('Country')).toHaveValue('Europe/Madrid')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText('Profile saved.')).toBeVisible()
  expect(writes.map(({ body }) => body.time_zone)).toEqual(['Europe/Madrid'])
})

test('001 AC-14: a saved zone that is not valid is rejected before any request', async ({ page }) => {
  const writes = await mock(page, { signedIn: worker, zone: 'BogotaTime', locale: 'es-CO' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Perfil', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar perfil' }).click()
  await expect(page.getByText('Elige un país de la lista.')).toBeVisible()
  expect(writes).toEqual([])
})

test('001 AC-3/14: a new profile defaults to the browser zone when listed, else Bogotá', async ({ browser, baseURL }) => {
  for (const [timezoneId, expected] of [['America/Lima', 'America/Lima'], ['Europe/Berlin', 'America/Bogota']]) {
    const context = await browser.newContext({ baseURL, timezoneId })
    const page = await context.newPage()
    await mock(page, { signedIn: worker, newProfile: true })
    await page.goto('/')
    await expect(page.getByLabel('Country')).toHaveValue(expected)
    await context.close()
  }
})

test('002 AC-3/7/13: future dates and server-side rejection keep the form available', async ({ page }) => {
  await mock(page, { signedIn: worker, rpcError: { record_payment: 'payment_daily_limit' } })
  await page.goto('/')
  await page.getByRole('button', { name: 'Record payment' }).click()
  await page.getByLabel('Amount').fill('50000')
  await page.getByLabel('Payment date').fill('2099-12-31')
  await page.getByRole('button', { name: 'Save payment' }).click()
  await expect(page.getByText('Choose a date no later than today.')).toBeVisible()
  await page.getByLabel('Payment date').fill('2024-12-01')
  await page.getByRole('button', { name: 'Save payment' }).click()
  await expect(page.getByText("You've reached today's recording limit")).toBeVisible()
  await expect(page.getByLabel('Amount')).toHaveValue('50000')
})

test('003 AC-3/12: payment link blocks the worker and disables inactive witness actions', async ({ page }) => {
  await mock(page, { signedIn: worker })
  await page.goto('/confirm#p=payment')
  await expect(page.getByText('This payment or action isn’t available to your account.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirm payment' })).toHaveCount(0)
  await page.unroute(/\/(auth|rest)\//)
  await mock(page, { signedIn: witness, receipt: { ...payment, link: { ...link, status: 'inactive' } } })
  await page.reload()
  await expect(page.getByText('This client link is inactive.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirm payment' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Doesn’t match' })).toHaveCount(0)
})

test('003 AC-7/11: worker confirms a witness’s version, then creates a fresh correction', async ({ page }) => {
  const first = { ...payment.payment_version[0], payment_date: '2024-12-01' }
  const second = { ...first, id: 'witness-version', version_number: 2, hash: 'witness-hash', author_id: witness.id,
    amount_minor: 12000000, confirmation: [{ ...first.confirmation[0], role: 'witness', signer_id: witness.id }] }
  const writes = await mock(page, { signedIn: worker, receipt: { ...payment, payment_version: [first, second] } })
  await page.goto('/')
  await page.getByRole('button', { name: /COP 120,000/ }).click()
  await expect(page.locator('article').getByText('Declared', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Confirm payment' }).click()
  await expect(page.locator('.receipt.confirmed')).toBeVisible()
  await page.getByRole('button', { name: 'Ask for a correction' }).click()
  await page.getByLabel('Amount').fill('125000')
  await page.getByRole('button', { name: 'Save correction' }).click()
  await expect(page.locator('article').getByText('COP 125,000', { exact: true })).toBeVisible()
  await expect(page.locator('article').getByText('Declared', { exact: true })).toBeVisible()
  expect(writes[0].body.seen_hash).toBe('witness-hash')
  expect(writes[1].body.current_hash).toBe('witness-hash')
})

test('003 AC-8/13: a witness disputes with no free text', async ({ page }, info) => {
  const writes = await mock(page, { signedIn: witness })
  await page.goto('/confirm#p=payment')
  await page.getByRole('button', { name: "I don't recognise this payment" }).click()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await screenshot(page, 'report-payment', info.project.name)
  await page.getByRole('button', { name: 'Report this payment' }).click()
  await expect(page.getByText('Disputed', { exact: true })).toBeVisible()
  expect(writes[0].body.decision).toBe('unrecognized')
})

test('003 AC-9: stale confirmation asks the witness to review again', async ({ page }) => {
  await mock(page, { signedIn: witness, rpcError: { respond_to_version: 'payment_changed' } })
  await page.goto('/confirm#p=payment')
  await page.getByRole('button', { name: 'Confirm payment' }).click()
  await expect(page.getByText('The payment changed; review the current version')).toBeVisible()
  await expect(page.locator('.receipt.confirmed')).toHaveCount(0)
})

test('001 AC-14/16: browser Spanish localizes the sign-in email request', async ({ page }, info) => {
  await mock(page)
  await page.addInitScript(() => Object.defineProperty(navigator, 'language', { get: () => 'es-CO' }))
  await page.goto('/sign-in')
  await page.getByLabel('Correo electrónico').fill(witness.email)
  const request = page.waitForRequest(req => req.url().endsWith('/email-otp/send-verification-otp'))
  await page.getByRole('button', { name: 'Enviar código' }).click()
  expect((await request).headers()['x-amplifygen3-locale']).toBe('es')
  await expect(page.getByLabel('Código de 6 dígitos')).toBeVisible()
  await page.goto('/privacy?lang=es-CO')
  await expect(page.getByRole('heading', { name: 'Aviso de privacidad' })).toBeVisible()
  await screenshot(page, 'privacy-notice', info.project.name)
})

test('001 AC-1: the configured email link is an alternative to the OTP', async ({ page }) => {
  await mock(page, { magicLink: true })
  await page.goto(`/join#i=${token}`)
  await page.getByLabel('Email address').fill(witness.email)
  const request = page.waitForRequest(req => req.url().endsWith('/sign-in/magic-link'))
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click()
  expect(new URL((await request).postDataJSON().callbackURL).origin).toBe(new URL(page.url()).origin)
  expect((await request).postDataJSON()).toMatchObject({
    email: witness.email,
    callbackURL: expect.stringMatching(/^https?:\/\/[^/]+\/\?resume=[a-f0-9-]{36}$/),
  })
  await expect(page.getByText('Check your email for the sign-in link. It may open in another browser.')).toBeVisible()
})

for (const [path, heading] of [
  ['/', 'My payments'],
  [`/join#i=${token}`, 'Emily Carter asks you to confirm the payments you make to them.'],
  ['/confirm#p=' + paymentId, 'Review payment'],
] as const) {
  test(`001 AC-21/23: Google returns to ${path}`, async ({ page }, info) => {
    const writes = await mock(page, { googleUser: path === '/' ? worker : witness })
    // The worker signs in on the sign-in page (spec 001 AC-25); invitations and payments carry the form.
    await page.goto(path === '/' ? '/sign-in' : path)
    const google = page.getByRole('button', { name: 'Continue with Google' })
    await expect(google).toBeVisible()
    await expect(page.getByRole('button', { name: 'Send code', exact: true })).toBeVisible()
    await screenshot(page, 'google-' + (path.split('#')[0].slice(1) || 'worker'), info.project.name)
    await google.click()
    await expect(page).toHaveURL(url => url.pathname + url.hash === path)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    expect(writes).toEqual([])
  })
}

test('001 AC-21: Google stays hidden when disabled and translates when enabled', async ({ page }) => {
  await mock(page, { magicLink: true })
  await page.goto('/sign-in')
  await expect(page.getByRole('button', { name: 'Email me a sign-in link' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0)
  await mock(page, { googleUser: worker })
  await page.goto('/sign-in')
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.getByRole('button', { name: 'Continuar con Google' })).toBeVisible()
})

test('001 AC-22: Google resumes the same verified worker profile as email code', async ({ page }) => {
  const writes = await mock(page, { googleUser: worker })
  await page.goto('/sign-in')
  await page.getByLabel('Email address').fill(worker.email)
  await page.getByRole('button', { name: 'Send code', exact: true }).click()
  await page.getByLabel('6-digit code').fill('123456')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByText('Declared', { exact: true })).toBeVisible()
  await page.reload()
  await showSignOut(page)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.goto('/sign-in')
  const googlePayments = page.waitForRequest(request =>
    new URL(request.url()).pathname === '/rest/payment')
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  await expect(page.getByText('Declared', { exact: true })).toBeVisible()
  expect(new URL((await googlePayments).url()).searchParams.get('link.worker_id')).toBe('eq.worker')
  expect(writes.filter(({ name }) => name === 'create_profile')).toEqual([])
})

test('001 AC-23: Google still requires profile consent and explicit invitation acceptance', async ({ page }) => {
  const writes = await mock(page, { googleUser: witness, newProfile: true })
  await page.goto(`/join#i=${token}`)
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  await page.getByLabel('Your name').fill('Karen Hughes')
  const choices = page.getByRole('checkbox')
  await expect(choices).toHaveCount(2)
  await expect(choices.first()).not.toBeChecked()
  await expect(choices.last()).not.toBeChecked()
  await choices.last().check()
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'You need to authorize data processing to continue.' })).toBeVisible()
  expect(writes).toEqual([])
  await choices.first().check()
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByRole('heading', { name: 'Emily Carter asks you to confirm the payments you make to them.' })).toBeVisible()
  expect(writes.map(({ name }) => name)).toEqual(['create_profile'])
  await page.getByRole('button', { name: 'Accept and continue' }).click()
  await expect(page.getByText('Invitation accepted.')).toBeVisible()
  expect(writes.map(({ name }) => name)).toEqual(['create_profile', 'accept_invitation'])
  expect(writes[0].body.notice_version).toBe(writes[1].body.notice_version)
})

test('001 AC-24: WhatsApp shows browser guidance and keeps same-tab email code', async ({ page }, info) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 WhatsApp/2.26.1' })
  })
  await mock(page, { googleUser: witness })
  await page.goto(`/join#i=${token}`)
  await expect(page.getByText('Open in Chrome/Safari to use Google')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0)
  await screenshot(page, 'google-whatsapp', info.project.name)
  await page.getByLabel('Email address').fill(witness.email)
  await page.getByRole('button', { name: 'Send code', exact: true }).click()
  await page.getByLabel('6-digit code').fill('123456')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Accept and continue' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/join#i=${token}$`))
})

for (const method of ['Google', 'email link']) {
  for (const [path, value] of [['/join#i=', token], ['/confirm#p=', paymentId]]) {
    test(`001 AC-23/29: cross-origin callback for ${method} returns to a clean URL from ${path}`, async ({ page, context, baseURL }) => {
      await mock(page, { googleUser: witness, magicLink: true })
      const target = new URL(path + value, baseURL)
      target.hostname = target.hostname === 'localhost' ? '127.0.0.1' : 'localhost'
      const observed: string[] = []
      await page.goto(target.href)
      let returned = false
      context.on('response', response => {
        if (response.request().resourceType() === 'document' &&
          new URL(response.url()).pathname === target.pathname) returned = true
      })
      context.on('request', request => {
        if (returned) return
        for (const url of [request.url(), request.headers().referer]) {
          if (!url) continue
          observed.push(url)
          for (const param of new URL(url).searchParams.values()) {
            observed.push(param, Buffer.from(param, 'base64url').toString())
          }
        }
      })
      let destination = page
      if (method === 'Google') {
        const resume = page.waitForRequest(request => new URL(request.url()).pathname === '/auth/token-mode/resume')
        await page.getByRole('button', { name: 'Continue with Google' }).click()
        await resume
      } else {
        await page.getByLabel('Email address').fill(witness.email)
        const sent = page.waitForRequest(req => req.url().endsWith('/sign-in/magic-link') && req.method() === 'POST')
        await page.getByRole('button', { name: 'Email me a sign-in link' }).click()
        const callback = new URL((await sent).postDataJSON().callbackURL)
        callback.searchParams.set('amplifygen3_code', 'mock-email-code')
        destination = await context.newPage()
        await mock(destination)
        await destination.goto(callback.href)
      }
      await expect(destination).toHaveURL(target.href)
      if (value === token) await expect(destination.getByRole('button', { name: 'Accept and continue' })).toBeVisible()
      else await expect(destination.getByRole('heading', { name: 'Review payment' })).toBeVisible()
      expect(returned).toBe(true)
      expect(observed.join('\n')).not.toContain(value)
      expect(await pendingCount(destination)).toBe(0)
    })
  }
}

/** On a phone, signing out lives in Profile (017 AC-26); the desktop sidebar always shows it. */
async function showSignOut(page: Page) {
  if (page.viewportSize()!.width < 1024) await page.getByRole('button', { name: 'Profile', exact: true }).click()
}

const pendingPrefix = 'constancia.signInDestination.'
const pendingCount = (page: Page) => page.evaluate(prefix =>
  [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter(key => key.startsWith(prefix)).length, pendingPrefix)

async function requestLink(page: Page, path: string, email: string) {
  await mock(page, { magicLink: true })
  await page.goto(path)
  await page.getByLabel('Email address').fill(email)
  const sent = page.waitForRequest(req => req.url().endsWith('/sign-in/magic-link') && req.method() === 'POST')
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click()
  const callback = new URL((await sent).postDataJSON().callbackURL)
  expect(callback.origin).toBe(new URL(page.url()).origin)
  expect(callback.pathname + callback.search + callback.hash).toMatch(/^\/\?resume=[a-f0-9-]{36}$/)
  await expect(page.getByText('Check your email for the sign-in link. It may open in another browser.')).toBeVisible()
  return callback.href
}

test('001 AC-29: cookie mode keeps overlapping email returns with their owners', async ({ page, context }) => {
  const join = '/join#i=' + token
  const confirm = '/confirm#p=' + paymentId
  const first = await requestLink(page, join, worker.email.toUpperCase())
  const second = await requestLink(await context.newPage(), confirm, witness.email)
  expect(second).not.toBe(first)
  const other = await context.newPage()
  await mock(other, { signedIn: witness })
  for (const url of ['/', '/?resume=' + crypto.randomUUID(), first]) {
    await other.goto(url)
    await expect(other).toHaveURL('/')
    await expect(other.getByRole('heading', { name: 'What you paid' })).toBeVisible()
    expect(await pendingCount(other)).toBe(2)
  }
  await other.goto(second)
  await expect(other).toHaveURL(confirm)
  await expect(other.getByRole('heading', { name: 'Review payment' })).toBeVisible()
  expect(await pendingCount(other)).toBe(1)
  const owner = await context.newPage()
  await mock(owner, { signedIn: worker })
  await owner.goto(first)
  await expect(owner).toHaveURL(join)
  expect(await pendingCount(owner)).toBe(0)
  await owner.goto(first)
  await expect(owner).toHaveURL('/')
})

test('001 AC-29: the next sign-in page clears an abandoned email request', async ({ page, context }) => {
  await requestLink(page, '/join#i=' + token, witness.email)
  expect(await pendingCount(page)).toBe(1)
  await page.close()
  const next = await context.newPage()
  await next.clock.setFixedTime(new Date(Date.now() + 1801000))
  await mock(next)
  await next.goto('/sign-in')
  await expect(next.getByLabel('Email address')).toBeVisible()
  // The field is in the static HTML; the cleanup runs once the page's script starts.
  await expect.poll(() => pendingCount(next)).toBe(0)
})

test('001 AC-29: an open invitation clears the email request after 30 minutes', async ({ page }) => {
  await page.clock.install()
  await requestLink(page, '/join#i=' + token, witness.email)
  expect(await pendingCount(page)).toBe(1)
  await page.clock.fastForward(1801000)
  expect(await pendingCount(page)).toBe(0)
})

test('001 AC-29: direct sign-in starts fresh and ignores URL hints', async ({ page, context }) => {
  await requestLink(await context.newPage(), '/join#i=' + token, witness.email)
  await mock(page, { googleUser: worker })
  await page.goto('/sign-in?next=' + encodeURIComponent('/join#i=' + token))
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('heading', { name: 'My payments' })).toBeVisible()
  expect(await pendingCount(page)).toBe(0)
})

for (const [reason, destination, age] of [
  ['expired', '/join#i=' + token, 1800000],
  ['unsupported', '/sign-in', 0],
] as const) {
  test(`001 AC-29: home discards an ${reason} destination`, async ({ page }) => {
    await mock(page, { signedIn: worker })
    const id = crypto.randomUUID()
    await page.addInitScript(({ key, destination, age, email }) => {
      localStorage.setItem(key, JSON.stringify({ destination, createdAt: Date.now() - age, email }))
    }, { key: pendingPrefix + id, destination, age, email: worker.email })
    await page.goto('/?resume=' + id + '&next=' + encodeURIComponent('/join#i=' + token))
    await expect(page.getByRole('heading', { name: 'My payments' })).toBeVisible()
    expect(new URL(page.url()).searchParams.has('resume')).toBe(false)
    expect(await pendingCount(page)).toBe(0)
  })
}

test('001 AC-1/2: split code entry, correction and confirmation', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile'
  await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  const capture = async (phase: string) => {
    if (!process.env.CODE_BOXES) return
    if (phase !== 'split') await page.waitForTimeout(400)
    await page.screenshot({
      path: `test-results/code-boxes/${info.project.name}-${phase}.png`, scale: 'css',
    })
  }
  await mock(page, { newProfile: true })
  await page.goto(`/join#i=${token}`)
  const email = page.getByLabel('Email address')
  const send = page.getByRole('button', { name: 'Send code', exact: true })
  const code = page.getByLabel('6-digit code', { exact: true })
  const submit = page.getByRole('button', { name: 'Sign in', exact: true })
  await email.fill(worker.email)
  await capture('email')
  await send.click()
  await expect(code).toBeFocused()
  await capture('split')
  await expect(page.locator('.code-cell')).toHaveCount(6)
  await expect(code).toHaveAttribute('autocomplete', 'one-time-code')
  await expect(code).toHaveAttribute('inputmode', 'numeric')
  await code.press('Escape')
  await expect(email).toHaveValue(worker.email)
  await expect(email).toBeFocused()
  await send.click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await send.click()
  await code.pressSequentially('98')
  await expect(page.locator('.code-cell').nth(2)).toHaveClass(/active/)
  await capture('typing')
  await expect(page.locator('.code-row')).toHaveCSS('column-gap', '6px')
  await code.fill('654321')
  await submit.click()
  await expect(code).toHaveAttribute('aria-invalid', 'true')
  await capture('error')
  await code.evaluate(input => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', '123456')
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true }))
  })
  await expect(code).toHaveValue('123456')
  await capture('filled')
  await submit.click()
  await expect(page.getByRole('status').filter({ hasText: 'Code confirmed' })).toBeVisible()
  await expect(page.locator('.code-check')).toBeVisible()
  await capture('success')
  await expect(page.getByLabel('Your name')).toBeVisible()
})

test('split field respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mock(page)
  await page.goto(`/join#i=${token}`)
  await page.getByLabel('Email address').fill(worker.email)
  await page.getByRole('button', { name: 'Send code', exact: true }).click()
  await expect(page.locator('.code-cell')).toHaveCount(6)
  await expect(page.locator('.code-sweep')).toHaveCount(0)
})

test('001 AC-29: a Google attempt stays in its tab until sign-out', async ({ page, context }) => {
  await mock(page, { googleUser: witness })
  await page.route('**/auth/mock-google', route => route.fulfill({ contentType: 'text/html', body: '<main>Google</main>' }))
  await page.goto('/join#i=' + token)
  const sent = page.waitForRequest(req => req.url().endsWith('/sign-in/social'))
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  const callback = (await sent).postDataJSON().callbackURL
  await expect(page).toHaveURL('/auth/mock-google')
  expect(await pendingCount(page)).toBe(1)
  const other = await context.newPage()
  await mock(other, { signedIn: worker })
  await other.goto(callback)
  await expect(other).toHaveURL('/')
  await expect(other.getByRole('heading', { name: 'My payments' })).toBeVisible()
  expect(await pendingCount(other)).toBe(0)
  expect(await pendingCount(page)).toBe(1)
  await showSignOut(other)
  await other.getByRole('button', { name: 'Sign out' }).click()
  await expect(other.getByRole('button', { name: 'Sign out' })).toHaveCount(0)
  await page.goto(callback)
  await expect(page).toHaveURL('/')
  await expect.poll(() => pendingCount(page)).toBe(0)
})

// Spec 013: payment references. The catalogues are read from disk: the e2e runner cannot import JSON modules.
type Locale = 'en' | 'es-CO'
const catalogs = Object.fromEntries((['en', 'es-CO'] as const).map(locale =>
  [locale, JSON.parse(readFileSync(`src/i18n/${locale}.json`, 'utf8')) as Record<string, string>])) as Record<Locale, Record<string, string>>
const referenced = (values: Partial<(typeof payment.payment_version)[number]> = {}) => ({
  ...payment, payment_version: [{ ...payment.payment_version[0], method: 'wallet', reference: '4821', ...values }],
})
// The form's labelled controls, in order: each label's own text.
const controls = (page: Page) => page.locator('form label.field').evaluateAll(labels =>
  labels.filter(label => label.querySelector('input, select')).map(label => label.firstChild?.textContent))

// REF_UI_SCREENSHOTS=1 saves the delivery screenshots at 390 and 1280 px, once (desktop project).
async function deliveryShots(page: Page, name: string, project: string) {
  if (!process.env.REF_UI_SCREENSHOTS || project !== 'desktop') return
  const original = page.viewportSize()!
  mkdirSync('test-results/ref-ui', { recursive: true })
  for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
    await page.setViewportSize(size)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `test-results/ref-ui/${name}-${size.width}.png`, fullPage: true })
  }
  await page.setViewportSize(original)
}

for (const locale of ['en', 'es-CO'] as const) {
  test(`013 AC-1/2: the reference follows the method, keeps the last 4 letters or numbers, and is saved (${locale})`, async ({ page }, info) => {
    const t = catalogs[locale]
    const writes = await mock(page, { signedIn: worker, locale })
    await page.goto('/')
    await page.getByRole('button', { name: t.recordPayment, exact: true }).click()
    const method = page.getByLabel(t.method)
    const field = page.getByLabel(t.reference)
    await expect(method).toHaveValue('cash')
    await expect(field).toHaveCount(0)
    await page.getByLabel(t.amount, { exact: true }).fill('100000')
    await page.getByLabel(t.date).fill('2024-12-02')
    for (const choice of ['other', 'transfer', 'wallet']) {
      await method.selectOption(choice)
      await expect(field).toHaveCount(choice === 'other' ? 0 : 1)
    }
    expect((await controls(page)).slice(-2)).toEqual([t.method, t.reference])
    await expect(field).toHaveAccessibleDescription(t.referenceHint)
    await expect(field).toHaveAttribute('autocomplete', 'off')
    await expect(field).toHaveAttribute('autocapitalize', 'characters')
    await expect(field).toHaveAttribute('spellcheck', 'false')
    await field.fill('Ref: m8472-91')
    await expect(field).toHaveValue('7291')
    for (const typed of ['48', 'lu-is']) {
      await field.fill('')
      await field.pressSequentially(typed)
      await page.getByRole('button', { name: t.savePayment, exact: true }).click()
      await expect(page.getByText(t.invalidReference, { exact: true })).toBeVisible()
      await expect(field).toHaveAttribute('aria-invalid', 'true')
      await expect(field).toHaveAccessibleDescription(`${t.referenceHint} ${t.invalidReference}`)
    }
    await expect(field).toHaveValue('LUIS')
    expect(writes).toEqual([])
    // Cash drops the ending and its error; choosing Nequi again starts empty.
    await method.selectOption('cash')
    await expect(field).toHaveCount(0)
    await expect(page.getByText(t.invalidReference, { exact: true })).toHaveCount(0)
    await method.selectOption('wallet')
    await expect(field).toHaveValue('')
    await field.pressSequentially('m7k2')
    await expect(field).toHaveValue('M7K2')
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await deliveryShots(page, `form-${locale}`, info.project.name)
    await page.getByRole('button', { name: t.savePayment, exact: true }).click()
    await expect.poll(() => writes.map(({ name }) => name)).toEqual(['record_payment'])
    expect(writes[0].body).toEqual({ request_id: expect.stringMatching(/^[a-f0-9-]{36}$/), link_id: 'link', amount_minor: 10000000, currency: 'COP', method: 'wallet',
      paid_on: '2024-12-02', origin: 'manual', reference: 'M7K2' })
  })
}

test('013 AC-2: an empty reference is saved as null, for wallet, transfer and cash alike', async ({ page }) => {
  const writes = await mock(page, { signedIn: worker })
  await page.goto('/')
  for (const [index, method] of ['transfer', 'cash'].entries()) {
    await page.getByRole('button', { name: 'Record payment', exact: true }).click()
    await page.getByLabel('Amount', { exact: true }).fill(String(100000 + index))
    await page.getByLabel('Payment date').fill('2024-12-02')
    await page.getByLabel('Payment method').selectOption(method)
    await page.getByRole('button', { name: 'Save payment', exact: true }).click()
    await expect.poll(() => writes.length).toBe(index + 1)
    expect(writes[index].body).toMatchObject({ method, reference: null })
    await page.getByRole('button', { name: 'My payments', exact: true }).click()
  }
})

test('013 AC-5: a repeated ending asks first, sends nothing, and keeps every value', async ({ page }) => {
  const writes = await mock(page, { signedIn: worker, receipt: referenced() })
  await page.goto('/')
  await page.getByRole('button', { name: 'Record payment', exact: true }).click()
  await page.getByLabel('Amount', { exact: true }).fill('110000')
  await page.getByLabel('Payment date').fill('2024-12-01')
  await page.getByLabel('Payment method').selectOption('wallet')
  await page.getByLabel('Reference (optional)').fill('4821')
  const save = page.getByRole('button', { name: 'Save payment', exact: true })
  await save.click()
  // Identical to the loaded payment as well: only the identical-payment warning shows (002 AC-9).
  await expect(page.getByText('You already recorded an identical payment. Is this another one?')).toBeVisible()
  await expect(page.getByText(/already has a reference ending in/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Review details' }).click()
  await page.getByLabel('Amount', { exact: true }).fill('120000')
  const requests: string[] = []
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/rest/')) requests.push(request.url()) })
  await save.click()
  const warning = 'Your payment from Karen Hughes on Sun, Dec 1, 2024 already has a reference ending in 4821. Each movement has its own reference. Is this one right?'
  await expect(page.getByText(warning, { exact: true })).toBeVisible()
  expect(requests).toEqual([])
  expect(writes).toEqual([])
  await page.getByRole('button', { name: 'Review details' }).click()
  await expect(page.getByLabel('Who paid')).toHaveValue('link')
  await expect(page.getByLabel('Amount', { exact: true })).toHaveValue('120000')
  await expect(page.getByLabel('Payment date')).toHaveValue('2024-12-01')
  await expect(page.getByLabel('Payment method')).toHaveValue('wallet')
  await expect(page.getByLabel('Reference (optional)')).toHaveValue('4821')
  await save.click()
  await page.getByRole('button', { name: 'Yes, record it' }).click()
  await expect.poll(() => writes.map(({ name }) => name)).toEqual(['record_payment'])
  expect(writes[0].body).toEqual({ request_id: expect.stringMatching(/^[a-f0-9-]{36}$/), link_id: 'link', amount_minor: 12000000, currency: 'COP', method: 'wallet',
    paid_on: '2024-12-01', origin: 'manual', reference: '4821' })
})

for (const locale of ['en', 'es-CO'] as const) {
  test(`013 AC-6: the client sees the ending after the method and the hint above her choices (${locale})`, async ({ page }, info) => {
    const t = catalogs[locale]
    await mock(page, { signedIn: witness, locale, receipt: referenced() })
    await page.goto('/confirm#p=payment')
    const facts = page.locator('article dl.facts')
    await expect(facts.locator('dt')).toHaveText([t.witness, t.date, t.method, t.referenceEnding, t.author])
    await expect(facts.locator('dd').nth(2)).toHaveText(t.wallet)
    await expect(facts.locator('dd').nth(3)).toHaveText('4821')
    await expect(facts.locator('dd').nth(3)).toHaveCSS('font-variant-numeric', 'lining-nums tabular-nums')
    const hint = page.getByText(t.referenceCheck.replace('{action}', t.doesntMatch), { exact: true })
    await expect(hint).toBeVisible()
    const top = async (locator: typeof hint) => (await locator.boundingBox())!.y
    expect(await top(hint)).toBeLessThan(await top(page.getByRole('button', { name: t.confirmPayment })))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await deliveryShots(page, `review-${locale}`, info.project.name)
  })
}

test('013 AC-6: the worker, in the list or the desktop pane, gets the hint only while she has to respond', async ({ page }) => {
  const fromClient = referenced({ id: 'v2', version_number: 2, author_id: witness.id, amount_minor: 12000000, hash: 'hash-v2',
    confirmation: [{ signer_id: witness.id, role: 'witness', decision: 'confirm', created_at: '2024-12-02T12:00:00Z' }] })
  await mock(page, { signedIn: worker, receipt: fromClient })
  await page.goto('/')
  await page.getByRole('button', { name: /COP 120,000/ }).click()
  await expect(page.locator('article dl.facts dd').nth(3)).toHaveText('4821')
  const hint = page.getByText('If your receipt or app shows this reference, check its last 4 characters. If they don’t match, choose “Ask for a correction”.', { exact: true })
  await expect(hint).toBeVisible()
  await page.getByRole('button', { name: 'Confirm payment' }).click()
  await expect(page.locator('.receipt.confirmed')).toBeVisible()
  await expect(hint).toHaveCount(0)
  await expect(page.locator('article dl.facts dd').nth(3)).toHaveText('4821')
})

for (const [typed, saved] of [['4812', '4812'], ['', null]] as const) {
  test(`013 AC-8: “Doesn’t match” changes only the ending (${saved ?? 'cleared'})`, async ({ page }) => {
    const writes = await mock(page, { signedIn: witness, receipt: referenced() })
    await page.goto('/confirm#p=payment')
    await page.getByRole('button', { name: 'Doesn’t match' }).click()
    await expect(page.getByText('Change the amount, date or reference. The other party will review the new version.', { exact: true })).toBeVisible()
    const field = page.getByLabel('Reference (optional)')
    await expect(field).toHaveValue('4821')
    expect(await controls(page)).toEqual(['Amount', 'Payment date', 'Reference (optional)'])
    await page.getByRole('button', { name: 'Save correction' }).click()
    await expect(page.getByText('Change the amount, date or reference to propose a correction.', { exact: true })).toBeVisible()
    expect(writes).toEqual([])
    await field.fill(typed)
    await page.getByRole('button', { name: 'Save correction' }).click()
    await expect(page.locator('article').getByText('Version 2', { exact: true })).toBeVisible()
    expect(writes).toEqual([{ name: 'correct_payment', body: { payment_id: 'payment', current_hash: 'hash-v1',
      amount_minor: 11000000, currency: 'COP', paid_on: '2024-12-01', method: 'wallet', reference: saved } }])
    await expect(page.locator('article').getByText('COP 110,000', { exact: true })).toBeVisible()
    await expect(page.locator('article dl.facts dt')).toHaveText(saved
      ? ['Who paid', 'Payment date', 'Payment method', 'Reference ends in', 'Recorded by']
      : ['Who paid', 'Payment date', 'Payment method', 'Recorded by'])
    await page.getByText('Version history').click()
    const versions = page.locator('.version-history li.receipt')
    await expect(versions.nth(0).locator('p').first()).toHaveText('COP 110,000 · Sun, Dec 1, 2024 · Nequi or Daviplata · ends in 4821')
    await expect(versions.nth(1).locator('p').first()).toHaveText(
      'COP 110,000 · Sun, Dec 1, 2024 · Nequi or Daviplata' + (saved ? ` · ends in ${saved}` : ''))
    await expect(versions.nth(1).locator('dd').nth(2)).toHaveText('Reference')
  })
}
