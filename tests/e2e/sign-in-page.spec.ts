import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'

// Spec 001 AC-25 to AC-28 and spec 011 AC-1/AC-8: sign-in is its own page, `/sign-in`.
// The mock answers the same /auth and /rest calls as the other specs; nothing here touches a backend.
const worker = { id: 'worker', email: 'worker@example.test', emailVerified: true }

async function mock(page: Page, options: { signedIn?: boolean; magicLink?: boolean; google?: boolean } = {}) {
  let user = options.signedIn ? worker : undefined
  const requests: { name: string; body: Record<string, unknown> | null }[] = []
  await page.route(/\/(auth|rest)\//, async route => {
    const request = route.request()
    const name = new URL(request.url()).pathname.split('/').at(-1)!
    const origin = request.headers().origin
    const cors = origin ? {
      'access-control-allow-origin': origin,
      'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
    } : undefined
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const reply = (json: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(json), headers: cors })
    const body = request.postDataJSON() as Record<string, unknown> | null
    requests.push({ name, body })
    const session = () => user ? {
      user, session: { id: 'session', userId: user.id, token: 'mock', expiresAt: '2099-01-01T00:00:00Z' },
    } : null
    switch (name) {
      case 'methods': return reply({
        magicLink: options.magicLink === true, emailOtp: true,
        social: options.google ? [{ id: 'google', name: 'Google' }] : [],
      })
      case 'get-session': return reply(session())
      case 'token': {
        if (!user) return reply(null, 401)
        const claims = Buffer.from(JSON.stringify({ sub: user.id, email: user.email, exp: 4102444800 })).toString('base64url')
        return reply({ token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` })
      }
      case 'send-verification-otp': return reply({ success: true })
      case 'magic-link': return reply({ status: true })
      case 'email-otp':
        if (body?.otp !== '123456') return reply({ code: 'INVALID_OTP', message: 'Invalid OTP' }, 400)
        user = worker
        return reply(session())
      case 'my_profile': return reply(user ? [{ user_id: user.id, name: 'Emily Carter', locale: 'en', time_zone: 'America/Bogota' }] : [])
      case 'link': case 'payment': return reply([])
      default: return reply(null)
    }
  })
  return requests
}

async function noHorizontalScroll(page: Page) {
  const { scroll, client } = await page.evaluate(() =>
    ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(scroll).toBeLessThanOrEqual(client)
}

const email = (page: Page) => page.getByLabel('Email address')
const sendCode = (page: Page) => page.getByRole('button', { name: 'Send code', exact: true })
const code = (page: Page) => page.getByLabel('6-digit code', { exact: true })
const steps = (page: Page) => page.getByRole('list', { name: 'Sign-in progress' }).getByRole('listitem')

test('001 AC-25: the page renders in English and in es-CO with the email code form', async ({ page }) => {
  await mock(page)
  await page.goto('/sign-in')
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
  await expect(email(page)).toBeVisible()
  await expect(sendCode(page)).toBeVisible()
  await expect(steps(page)).toHaveText([/Email/, /Code/, /Done/])
  await expect(page.getByRole('link', { name: 'Back to Constancia' })).toHaveAttribute('href', '/')
  const privacy = page.getByRole('link', { name: 'Read the privacy notice' })
  await expect(privacy).toHaveAttribute('href', '/privacy?lang=en')
  for (const route of ['help', 'status', 'changes']) {
    await expect(page.locator('footer a[href="/' + route + '?lang=en"]')).toBeVisible()
  }
  if (process.env.FRONT_SHOTS) {
    await page.screenshot({ path: '/tmp/front-shots/sign-in-' + page.viewportSize()?.width + '.png', fullPage: true })
  }
  await expect(page.getByText('Your payments, confirmed by the people who paid you.')).toBeVisible()
  await noHorizontalScroll(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO')
  await expect(page.getByRole('heading', { level: 1, name: 'Inicia sesión' })).toBeVisible()
  await expect(page.getByLabel('Correo electrónico')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Enviar código', exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Progreso del inicio de sesión' }).getByRole('listitem'))
    .toHaveText([/Correo/, /Código/, /Listo/])
  await expect(page.getByRole('link', { name: 'Volver a Constancia' })).toHaveAttribute('href', '/')
  await expect(page.getByRole('link', { name: 'Lee el aviso de privacidad' })).toHaveAttribute('href', '/privacy?lang=es-CO')
  await expect(page.getByText('Tus pagos, confirmados por quienes te pagaron.')).toBeVisible()
  await noHorizontalScroll(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('001 AC-25: every method is present, and each hides when it is not configured', async ({ page }) => {
  await mock(page, { magicLink: true, google: true })
  await page.goto('/sign-in')
  await expect(sendCode(page)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Email me a sign-in link' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()

  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await mock(page)
  await page.goto('/sign-in')
  await expect(sendCode(page)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Email me a sign-in link' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0)
})

test('001 AC-24/25: in an embedded browser Google is replaced by the notice', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 WhatsApp/2.26.1' })
  })
  await mock(page, { google: true })
  await page.goto('/sign-in')
  await expect(page.getByText('Open in Chrome/Safari to use Google')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0)
  await expect(sendCode(page)).toBeVisible()
})

test('001 AC-26: the email link comes back to `/`', async ({ page }) => {
  const requests = await mock(page, { magicLink: true })
  await page.goto('/sign-in')
  await email(page).fill(worker.email)
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click()
  await expect(page.getByText('Check your email for the sign-in link. It may open in another browser.')).toBeVisible()
  const sent = requests.find(request => request.name === 'magic-link')
  expect(sent?.body).toMatchObject({ email: worker.email, callbackURL: new URL('/', page.url()).href })
})

test('001 AC-25/26: keyboard-only flow through the six boxes ends on the home screen', async ({ page }) => {
  await mock(page)
  await page.goto('/sign-in')
  // Tab order: back link, theme, language switch, then the form.
  await expect(email(page)).toBeEnabled()
  await page.getByRole('link', { name: 'Back to Constancia' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('.theme-button')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Español' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(email(page)).toBeFocused()
  await expect(steps(page).nth(0)).toHaveAttribute('aria-current', 'step')
  await page.keyboard.type(worker.email)
  await page.keyboard.press('Enter')

  await expect(code(page)).toBeFocused()
  await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step')
  await expect(steps(page).nth(0)).not.toHaveAttribute('aria-current', 'step')
  await expect(page.locator('.code-cell')).toHaveCount(6)
  await page.keyboard.type('12')
  await expect(page.locator('.code-cell').nth(2)).toHaveClass(/active/)
  await page.keyboard.press('Backspace')
  await expect(page.locator('.code-cell').nth(1)).toHaveClass(/active/)
  await page.keyboard.type('34567')
  await expect(page.locator('.code-cell')).toHaveText(['1', '3', '4', '5', '6', '7'])
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main').getByRole('alert')).toContainText('The code is invalid or expired; request a new one')
  await expect(code(page)).toBeFocused()
  await expect(code(page)).toHaveValue('')
  await page.keyboard.type('123456')
  await page.keyboard.press('Enter')
  await expect(steps(page).nth(2)).toHaveAttribute('aria-current', 'step')
  await expect(page).toHaveURL(url => url.pathname === '/')
  await expect(page.getByRole('heading', { name: 'My payments' })).toBeVisible()
})

test('001 AC-25: Escape goes back from the code step to the email step with the address kept', async ({ page }) => {
  await mock(page)
  await page.goto('/sign-in')
  await email(page).fill(worker.email)
  await sendCode(page).click()
  await expect(code(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(email(page)).toHaveValue(worker.email)
  await expect(email(page)).toBeFocused()
  await expect(steps(page).nth(0)).toHaveAttribute('aria-current', 'step')
})

test('001 AC-26: a visitor who is already signed in is sent to `/`', async ({ page }) => {
  await mock(page, { signedIn: true })
  await page.goto('/sign-in')
  await expect(page).toHaveURL(url => url.pathname === '/')
  await expect(page.getByRole('heading', { name: 'My payments' })).toBeVisible()
})

test('011 AC-1/15: the landing links to /sign-in, holds no form, and `/#sign-in` is redirected', async ({ page }) => {
  await mock(page)
  await page.goto('/')
  await expect(page.getByLabel('Email address')).toHaveCount(0)
  await expect(page.locator('#sign-in')).toHaveCount(0)
  const link = page.getByRole('link', { name: 'Sign in or create an account' }).first()
  await expect(link).toHaveAttribute('href', '/sign-in')
  await link.click()
  await expect(page).toHaveURL(url => url.pathname === '/sign-in')
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()

  await page.goto('/#sign-in')
  await expect(page).toHaveURL(url => url.pathname === '/sign-in')
})

test('001 AC-27: /join and /confirm still carry the form and return to their own URL', async ({ page }) => {
  await mock(page)
  for (const path of ['/join#i=abc', '/confirm#p=abc']) {
    await page.goto(path)
    await expect(email(page)).toBeVisible()
    await expect(page.getByRole('list', { name: 'Sign-in progress' })).toHaveCount(0)
    await expect(page).toHaveURL(url => url.pathname + url.hash === path)
  }
})

test('001 AC-26: the page reports an unreachable backend and offers a retry', async ({ page }) => {
  await page.route(/\/(auth|rest)\//, route => route.abort('connectionrefused'))
  await page.goto('/sign-in')
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test.describe('motion', () => {
  const animated = (page: Page) => page.locator('.signin-slip, .signin-slip *').evaluateAll(nodes =>
    nodes.map(node => getComputedStyle(node).animationName).filter(name => name !== 'none'))

  test('001 AC-28: the receipt loop runs, and the page itself stays calm', async ({ page }) => {
    await mock(page)
    await page.goto('/sign-in')
    await expect(page.locator('.signin-slip')).toBeAttached()
    expect((await animated(page)).length).toBeGreaterThan(0)
    // The panel is decoration: hidden from the accessibility tree.
    await expect(page.locator('.signin-slip')).toHaveAttribute('aria-hidden', 'true')
  })

  test('001 AC-28: with reduced motion nothing in the panel moves and the slip shows its final frame', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await mock(page)
    await page.goto('/sign-in')
    await expect(page.locator('.signin-slip')).toBeAttached()
    expect(await animated(page)).toEqual([])
    const stamp = page.locator('.signin-slip .slip-stamp')
    await expect(stamp).toHaveCSS('opacity', '1')
    await email(page).fill(worker.email)
    await sendCode(page).click()
    await expect(code(page)).toBeFocused()
  })
})

test('001 AC-28: the layout holds from 360 to 1920 px, and a step change moves nothing above or around it', async ({ page }) => {
  await mock(page)
  for (const width of [360, 390, 768, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/sign-in')
    await expect(email(page)).toBeEnabled()
    await noHorizontalScroll(page)
    const brand = (await page.locator('.signin-brand').boundingBox())!
    const form = (await page.getByRole('heading', { level: 1, name: 'Sign in' }).boundingBox())!
    if (width >= 880) expect(brand.x + brand.width, `panel beside the form at ${width}`).toBeLessThanOrEqual(form.x)
    else expect(brand.y + brand.height, `band above the form at ${width}`).toBeLessThanOrEqual(form.y + 1)
    // The heading, the indicator and the footer link keep their place between the email and code steps.
    const privacy = page.getByRole('link', { name: 'Read the privacy notice' })
    const before = (await privacy.boundingBox())!.y
    const title = page.getByRole('heading', { level: 1, name: 'Sign in' })
    const indicator = page.getByRole('list', { name: 'Sign-in progress' })
    const titleY = (await title.boundingBox())!.y
    const indicatorY = (await indicator.boundingBox())!.y
    await email(page).fill(worker.email)
    await sendCode(page).click()
    await expect(code(page)).toBeFocused()
    await page.waitForTimeout(500)
    expect(Math.abs((await privacy.boundingBox())!.y - before), `footer shift at ${width}`).toBeLessThanOrEqual(1)
    expect(Math.abs((await title.boundingBox())!.y - titleY), `heading shift at ${width}`).toBeLessThanOrEqual(1)
    expect(Math.abs((await indicator.boundingBox())!.y - indicatorY), `indicator shift at ${width}`).toBeLessThanOrEqual(1)
    await noHorizontalScroll(page)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  }
})

test('001 AC-28: es-CO copy does not overflow at 360 px', async ({ page }) => {
  await mock(page, { magicLink: true, google: true })
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/sign-in')
  await page.getByRole('button', { name: 'Español' }).click()
  await page.getByLabel('Correo electrónico').fill(worker.email)
  await page.getByRole('button', { name: 'Enviar código', exact: true }).click()
  await expect(page.getByLabel('Código de 6 dígitos', { exact: true })).toBeFocused()
  await noHorizontalScroll(page)
})

// Screenshots for the judging notes: SIGNIN_SHOTS=1 npx playwright test sign-in-page --project desktop -g screenshots
test('screenshots of the email and code steps at 390 and 1280 px', async ({ page }, info) => {
  test.skip(!process.env.SIGNIN_SHOTS || info.project.name !== 'desktop', 'run on demand')
  const dir = 'docs/team/judging/2026-12-20-shots'
  mkdirSync(dir, { recursive: true })
  await mock(page, { magicLink: true, google: true })
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/sign-in')
    await expect(email(page)).toBeEnabled()
    await email(page).fill(worker.email)
    await page.waitForTimeout(5000) // the receipt loop is at its confirmed frame
    await page.screenshot({ path: `${dir}/signin-email-${width}.png` })
    await sendCode(page).click()
    await expect(code(page)).toBeFocused()
    await page.keyboard.type('123')
    await page.waitForTimeout(800)
    await page.screenshot({ path: `${dir}/signin-code-${width}.png` })
  }
})

test('001 AC-30: stalled session offers recovery', async ({ page }) => {
  await mock(page)
  await page.route('**/get-session*', () => {}, { times: 1 })
  await page.goto('/join#i=abc')
  await expect(page.getByText('We couldn’t start sign-in.')).toBeVisible({ timeout: 12000 })
  await expect(page.getByRole('link', { name: 'Try the demo' })).toHaveAttribute('href', '/demo')
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(email(page)).toBeVisible()
})
