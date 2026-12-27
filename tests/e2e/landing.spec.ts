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
      case 'my_profile': return reply([{ user_id: worker.id, name: 'Emily Carter', locale: 'en', time_zone: 'America/Bogota' }])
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
  // The three steps: the hero drawing (Record, Confirm, Share) and story scenes 3, 4 and 7 (AC-8).
  const steps = landing(page).getByRole('list', { name: 'How Emily shows her payments' }).getByRole('listitem')
  await expect(steps).toHaveCount(8)
  await expect(steps.nth(2)).toContainText('writes it down')
  await expect(steps.nth(3)).toContainText('confirms from her own phone')
  await expect(steps.nth(6)).toContainText('scans the QR code')
  const signIn = page.getByRole('link', { name: 'Sign in or create an account' }).first()
  // Sign-in is a page of its own (spec 001 AC-25): the landing holds a link, not the form.
  await expect(signIn).toHaveAttribute('href', '/sign-in')
  await expect(page.getByLabel('Email address')).toHaveCount(0)
  await expect(page.locator('#sign-in')).toHaveCount(0)
  await noHorizontalScroll(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await screenshot(page, `${info.project.name}-en`)

  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO')
  await expect(page.getByRole('heading', { name: title.es })).toBeVisible()
  await expect(landing(page).getByRole('list', { name: 'Cómo Mariana muestra sus pagos' }).getByRole('listitem')).toHaveCount(8)
  await expect(page.getByRole('link', { name: 'Inicia sesión o crea tu cuenta' }).first()).toHaveAttribute('href', '/sign-in')
  await noHorizontalScroll(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await screenshot(page, `${info.project.name}-es-CO`)
})

test('011 AC-7/18: the hero tells the story\'s made-up example, tagged as such, in en and es-CO', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  const scene = page.locator('.hero-scene')
  const caption = page.locator('.hero-caption[data-active="true"]')
  await expect(scene).toContainText('USD 100.00')
  await expect(page.locator('.story-scene').nth(2).locator('.sv-amount')).toHaveText('USD 100.00')
  await expect(scene.locator('.hs-code')).toHaveText(/^[A-F0-9]{4}(-[A-F0-9]{4}){3}$/)
  await page.getByRole('button', { name: 'Confirm', exact: true }).click()
  await expect(caption).toContainText('Confirmed by Emily Carter and Margaret Collins')
  await expect(page.locator('.hero-demo').getByText('Made-up example')).toBeVisible()
  await expect(page.locator('.landing-hero')).not.toContainText(/Demo Worker|Demo household/)
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(scene).toContainText('$ 100.000')
  await expect(page.locator('.story-scene').nth(2).locator('.sv-amount')).toHaveText('$ 100.000')
  await expect(scene.locator('.hs-code')).toHaveText(/^[A-F0-9]{4}(-[A-F0-9]{4}){3}$/)
  await expect(caption).toContainText('Confirmado por Mariana Torres y Laura Restrepo')
  await expect(page.locator('.hero-demo').getByText('Ejemplo inventado')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Elige un paso' }).getByRole('button')).toHaveText(['Registrar', 'Confirmar', 'Compartir'])
})

test('011 AC-16/17/19: the rule above the fold, one h1, and a footer with the source code, in en and es-CO', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  const h1 = page.getByRole('heading', { level: 1 })
  await expect(h1).toHaveCount(1)
  await expect(h1).toHaveText(title.en)
  await expect(page.getByRole('link', { name: 'constancia' }).first()).toHaveAttribute('href', '/')
  const rule = page.locator('.landing-hero .landing-rule')
  await expect(rule).toContainText('If anyone changes the amount, both of you confirm again. Until then, it doesn’t count.')
  // Above the fold on the first screen, before the first action.
  const ruleBox = (await rule.boundingBox())!
  expect(ruleBox.y + ruleBox.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  expect(ruleBox.y).toBeLessThan((await page.getByRole('link', { name: 'Try the demo' }).first().boundingBox())!.y)
  await expect(page.locator('.story-scene').nth(4)).toContainText('If either of them changes the amount, both confirm again.')
  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('link', { name: 'Source code (MIT license)' })).toHaveAttribute('href', 'https://github.com/Slylem0/constancia')
  await expect(footer.getByRole('link', { name: 'Read the privacy notice' })).toHaveAttribute('href', '/privacy?lang=en')

  await page.getByRole('button', { name: 'Español' }).click()
  await expect(h1).toHaveText(title.es)
  await expect(rule).toContainText('Si alguien cambia el monto, los dos vuelven a confirmar. Mientras tanto, no cuenta.')
  await expect(footer.getByRole('link', { name: 'Código fuente (licencia MIT)' })).toHaveAttribute('href', 'https://github.com/Slylem0/constancia')
})

// The hero drawing: three steps that cycle every ~2 s, three buttons that pick one and stop the cycle.
const heroStep = (page: Page) => page.locator('.hero-scene').getAttribute('data-step')
const heroButtons = (page: Page) => page.getByRole('group', { name: 'Choose a step' }).getByRole('button')

test('hero: it cycles through the three steps, and picking a step stops the cycle', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  // With the sample link on mobile, the hero starts below the fold and pauses until visible.
  await page.locator('.hero-demo').scrollIntoViewIfNeeded()
  const buttons = heroButtons(page)
  await expect(buttons).toHaveText(['Record', 'Confirm', 'Share'])
  await expect(buttons.nth(0)).toHaveAttribute('aria-pressed', 'true')
  await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.hero-scene')).toHaveAttribute('data-step', '2', { timeout: 4000 })
  await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.hero-scene')).toHaveAttribute('data-step', '3', { timeout: 4000 })

  await buttons.nth(0).click()
  await expect(page.locator('.hero-scene')).toHaveAttribute('data-step', '1')
  await expect(buttons.nth(0)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.hero-caption[data-active="true"]')).toContainText('You record the payment')
  await page.mouse.move(0, 0)
  await page.waitForTimeout(4600)
  expect(await heroStep(page)).toBe('1')
  await buttons.nth(2).click()
  await expect(page.locator('.hero-caption[data-active="true"]')).toContainText('Both confirmations go into a certificate')
  await expect(page.locator('[aria-live="polite"].sr-only')).toContainText('Both confirmations')
})

test('hero: the buttons work from the keyboard', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  const buttons = heroButtons(page)
  await buttons.nth(0).click() // proves the page is hydrated and focuses the first button
  await expect(buttons.nth(0)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(buttons.nth(1)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(2600)
  expect(await heroStep(page)).toBe('2')
})

test('hero: with reduced motion nothing cycles, and the buttons still pick a step', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await signedOut(page)
  await page.goto('/')
  await page.waitForTimeout(4600)
  expect(await heroStep(page)).toBe('1')
  await heroButtons(page).nth(2).click()
  expect(await heroStep(page)).toBe('3')
})

test('hero: nothing moves around it while the steps change, and it fits 360 to 1920 px', async ({ page }) => {
  await signedOut(page)
  for (const width of [360, 600, 900, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const figure = page.locator('.hero-demo')
    await expect(figure).toBeVisible()
    const heights: number[] = []
    for (const index of [0, 1, 2]) {
      await heroButtons(page).nth(index).click()
      heights.push(Math.round((await figure.boundingBox())!.height))
    }
    expect(new Set(heights).size, `figure height at ${width}px: ${heights}`).toBe(1)
    await noHorizontalScroll(page)
    await page.waitForTimeout(1200) // axe must not read colors mid-fade
    expect((await new AxeBuilder({ page }).include('.landing-hero').analyze()).violations).toEqual([])
  }
})

test('hero: screenshots of the three steps', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one project takes them at both sizes')
  await signedOut(page)
  mkdirSync('test-results/hero', { recursive: true })
  for (const [name, size] of [['390x844', { width: 390, height: 844 }], ['1440x900', { width: 1440, height: 900 }]] as const) {
    await page.setViewportSize(size)
    await page.goto('/')
    for (const index of [0, 1, 2]) {
      await heroButtons(page).nth(index).click()
      await page.waitForTimeout(1500)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: `test-results/hero/${name}-step${index + 1}.png` })
    }
  }
})

test('011 AC-2: "See a sample certificate" opens the demo URL, or is absent when none is configured', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: title.en })).toBeVisible()
  const sample = page.getByRole('link', { name: 'See a sample certificate' }).first()
  if (!demoUrl) {
    await expect(sample).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Sign in or create an account' }).first()).toBeVisible()
    return
  }
  await expect(sample).toHaveAttribute('href', demoUrl)
  await page.route(url => url.href.startsWith(demoUrl.split('#')[0]) && !url.href.includes('/_next/'),
    route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>demo</title>' }))
  await sample.click()
  await expect(page).toHaveURL(demoUrl)
})

test('011 AC-3: with the backend unreachable the landing renders completely; only /sign-in reports it', async ({ page }) => {
  await page.route(/\/(auth|rest)\//, route => route.abort('connectionrefused'))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: title.en })).toBeVisible()
  await expect(landing(page).getByRole('list', { name: 'How Emily shows her payments' }).getByRole('listitem')).toHaveCount(8)
  await expect(page.getByRole('link', { name: 'Sign in or create an account' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await expect(page.locator('.landing-intro, .landing-story').getByText(/try again|couldn't/i)).toHaveCount(0)
  await page.getByRole('link', { name: 'Sign in or create an account' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('011 AC-3: the landing is in the static HTML, before any script or backend call', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  const backend: string[] = []
  page.on('request', request => { if (/\/(auth|rest)\//.test(request.url())) backend.push(request.url()) })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: title.en })).toBeVisible()
  await expect(page.getByRole('list', { name: 'How Emily shows her payments' }).getByRole('listitem')).toHaveCount(8)
  await expect(page.getByRole('link', { name: 'Sign in or create an account' }).first()).toBeVisible()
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

for (const locale of ['en-US', 'es-CO']) {
  test(`011 AC-13: the server and client render the same landing text (${locale})`, async ({ browser }) => {
    const context = await browser.newContext({ locale })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await signedOut(page)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', locale === 'es-CO' ? 'es-CO' : 'en')
    await page.waitForLoadState('networkidle')
    expect(errors).toEqual([])
    await context.close()
  })
}

test('011 AC-27: paper moves through confirmation and a chosen seal stays still under reduced motion', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  const buttons = heroButtons(page)
  await buttons.nth(1).click()
  const moving = () => page.locator('.hs-phone').evaluate(svg =>
    svg.getAnimations({ subtree: true }).flatMap(animation =>
      (animation.effect as KeyframeEffect).getKeyframes().map(frame => frame.transform).filter(Boolean)))
  expect((await moving()).length).toBeGreaterThan(0)
  await buttons.nth(2).click()
  await expect(buttons.nth(2)).toHaveAttribute('aria-pressed', 'true')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await buttons.first().click()
  await buttons.nth(2).click()
  expect(await moving()).toEqual([])
  expect(await page.locator('.hero-scene').evaluate(svg => svg.getAnimations({ subtree: true }).length)).toBe(0)
  await expect(page.locator('.hs-seal')).toHaveCSS('opacity', '1')
  await expect(page.locator('.hs-cert')).toHaveCSS('clip-path', 'none')
})
