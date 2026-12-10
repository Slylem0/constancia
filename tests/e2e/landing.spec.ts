import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'

// Spec 011: public landing at `/` for signed-out visitors.
// NEXT_PUBLIC_DEMO_CERTIFICATE_URL is baked in at build time; playwright.config passes the shell's
// environment to the build, so AC-2 checks whichever value this run was built with. Run the suite
// once without it and once with it to cover both branches.
const demoUrl = process.env.NEXT_PUBLIC_DEMO_CERTIFICATE_URL ?? ''
const worker = { id: 'worker', email: 'worker@example.test', emailVerified: true }

async function signedOut(page: Page) {
  await page.route(/\/(auth|rest)\//, route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)
    const body = name === 'methods' ? { magicLink: false, emailOtp: true, social: [] } : null
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
}

async function signedIn(page: Page) {
  const session = { user: worker, session: { id: 'session', userId: worker.id, token: 'mock', expiresAt: '2099-01-01T00:00:00Z' } }
  await page.route(/\/(auth|rest)\//, route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)
    const reply = (json: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(json) })
    switch (name) {
      case 'get-session': return reply(session)
      case 'token': {
        const claims = Buffer.from(JSON.stringify({ sub: worker.id, email: worker.email, exp: 4102444800 })).toString('base64url')
        return reply({ token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` })
      }
      case 'my_profile': return reply([{ user_id: worker.id, name: 'Marisol', locale: 'en', time_zone: 'America/Bogota' }])
      case 'link': case 'payment': return reply([])
      default: return reply(null)
    }
  })
}

async function noHorizontalScroll(page: Page) {
  const { scroll, client } = await page.evaluate(() =>
    ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(scroll).toBeLessThanOrEqual(client)
}

async function screenshot(page: Page, name: string) {
  mkdirSync('test-results/landing', { recursive: true })
  await page.screenshot({ path: `test-results/landing/${name}.png`, fullPage: true })
}

const landing = (page: Page) => page.getByRole('main')
const title = { en: 'Your payments, confirmed by the people who paid you.', es: 'Tus pagos, confirmados por quienes te pagaron.' }

test('011 AC-1/5: signed-out visitors see the statement, three steps and both actions, in en and es-CO', async ({ page }, info) => {
  await signedOut(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: title.en })).toBeVisible()
  const steps = landing(page).getByRole('list', { name: 'How it works' }).getByRole('listitem')
  await expect(steps).toHaveCount(3)
  await expect(steps.nth(0)).toContainText('Record a payment')
  await expect(steps.nth(1)).toContainText('The person who paid confirms')
  await expect(steps.nth(2)).toContainText('Share a verifiable certificate')
  const signIn = page.getByRole('link', { name: 'Sign in or create an account' })
  await expect(signIn).toHaveAttribute('href', '#sign-in')
  // The sign-in form is the existing flow, on the same page, and must not steal the first view.
  await expect(page.getByLabel('Email address')).toBeAttached()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await noHorizontalScroll(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await screenshot(page, `${info.project.name}-en`)

  await signIn.click()
  await expect(page.getByLabel('Email address')).toBeInViewport()

  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO')
  await expect(page.getByRole('heading', { name: title.es })).toBeVisible()
  await expect(landing(page).getByRole('list', { name: 'Cómo funciona' }).getByRole('listitem')).toHaveCount(3)
  await expect(page.getByRole('link', { name: 'Inicia sesión o crea tu cuenta' })).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 0))
  await noHorizontalScroll(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await screenshot(page, `${info.project.name}-es-CO`)
})

test('judge-polish: the example card tells the demo certificate\'s story, in en and es-CO', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  const card = page.locator('.landing-receipt-sheet')
  await expect(card).toContainText('COP 105,000')
  await expect(card).toContainText('Paid by Demo household Luz · Bank transfer')
  await expect(card).toContainText('Confirmed by Demo Worker and Demo household Luz')
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(card).toContainText('$ 105.000')
  await expect(card).toContainText('Pagó Demo household Luz · Transferencia bancaria')
  await expect(card).toContainText('Confirmado por Demo Worker y Demo household Luz')
})

test('011 AC-2: "See a sample certificate" opens the demo URL, or is absent when none is configured', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: title.en })).toBeVisible()
  const sample = page.getByRole('link', { name: 'See a sample certificate' })
  if (!demoUrl) {
    await expect(sample).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Sign in or create an account' })).toBeVisible()
    return
  }
  await expect(sample).toHaveAttribute('href', demoUrl)
  await page.route(url => url.href.startsWith(demoUrl.split('#')[0]) && !url.href.includes('/_next/'),
    route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>demo</title>' }))
  await sample.click()
  await expect(page).toHaveURL(demoUrl)
})

test('011 AC-3: with the backend unreachable the landing renders completely; only sign-in reports it', async ({ page }) => {
  await page.route(/\/(auth|rest)\//, route => route.abort('connectionrefused'))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: title.en })).toBeVisible()
  await expect(landing(page).getByRole('list', { name: 'How it works' }).getByRole('listitem')).toHaveCount(3)
  await expect(page.getByRole('link', { name: 'Sign in or create an account' })).toBeVisible()
  const signIn = page.locator('#sign-in')
  await expect(signIn.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(page.locator('.landing-intro, .landing-steps').getByText(/try again|couldn't/i)).toHaveCount(0)
})

test('011 AC-3: the landing is in the static HTML, before any script or backend call', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  const backend: string[] = []
  page.on('request', request => { if (/\/(auth|rest)\//.test(request.url())) backend.push(request.url()) })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: title.en })).toBeVisible()
  await expect(page.getByRole('list', { name: 'How it works' }).getByRole('listitem')).toHaveCount(3)
  await expect(page.getByRole('link', { name: 'Sign in or create an account' })).toBeVisible()
  expect(backend).toEqual([])
  await context.close()
})

test('011 AC-4: signed-in users still land on their home screen', async ({ page }) => {
  await signedIn(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'My payments' })).toBeVisible()
  await expect(page.getByRole('heading', { name: title.en })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Sign in or create an account' })).toHaveCount(0)
})
