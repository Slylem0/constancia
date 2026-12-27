import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Signed-in layout on desktop and phone. With DESKTOP_UX_SHOTS set, the spec also writes full-page
// screenshots of each screen into that folder (see docs/team/briefs/2026-12-10-desktop-ux.md).
// The backend is mocked, as in the rest of tests/e2e.

const worker = { id: 'worker', email: 'worker@example.test', emailVerified: true }
const now = '2026-12-10T15:00:00Z'
const shots = process.env.DESKTOP_UX_SHOTS

type Link = {
  id: string; worker_id: string; witness_id: string | null; display_name: string
  status: 'invited' | 'active' | 'inactive' | 'closed'; created_at: string; accepted_at: string | null
}
const link = (id: string, name: string, status: Link['status'] = 'active'): Link => ({
  id, worker_id: worker.id, witness_id: status === 'invited' ? null : `w-${id}`, display_name: name, status,
  created_at: '2026-10-01T12:00:00Z', accepted_at: status === 'invited' ? null : '2026-10-01T12:00:00Z',
})
const luz = link('luz', 'Margaret Collins')
const patricia = link('patricia', 'Karen Hughes')
const hernandez = link('hernandez', 'Robert Hayes')

type Decision = 'confirm' | 'unrecognized'
function payment(id: string, owner: Link, date: string, amount: number, state: 'confirmed' | 'declared' | 'disputed') {
  const confirmation = (role: string, decision: Decision) => ({
    signer_id: role === 'worker' ? worker.id : owner.witness_id, role, decision, created_at: `${date}T12:00:00Z`,
  })
  return {
    id, link: owner, payment_version: [{
      id: `${id}-v1`, version_number: 1, amount_minor: amount * 100, currency: 'COP', payment_date: date,
      method: 'wallet', author_id: worker.id, created_at: `${date}T12:00:00Z`, hash: `${id}-hash`,
      confirmation: [
        confirmation('worker', 'confirm'),
        ...(state === 'confirmed' ? [confirmation('witness', 'confirm')] : []),
        ...(state === 'disputed' ? [confirmation('witness', 'unrecognized')] : []),
      ],
    }],
  }
}
const sixPayments = () => [
  payment('p1', luz, '2026-12-09', 450000, 'confirmed'),
  payment('p2', patricia, '2026-12-08', 120000, 'declared'),
  payment('p3', hernandez, '2026-12-05', 300000, 'declared'),
  payment('p4', luz, '2026-12-02', 450000, 'confirmed'),
  payment('p5', patricia, '2026-11-28', 180000, 'disputed'),
  payment('p6', luz, '2026-11-20', 450000, 'confirmed'),
]
const certificateRows = [
  { id: 'c1', status: 'active', short_code: '4413-6FA3-55B3-678A', from_date: '2026-10-01', to_date: '2026-12-09',
    witnesses: [{ display_name: 'Margaret Collins', signed_up_on: '2026-10-01', new_account: 'false' }],
    expires_at: '2027-01-08T15:00:00Z', witness_withdrawal: false },
  { id: 'c2', status: 'expired', short_code: '0F2A-91CC-7B10-2E4D', from_date: '2026-07-01', to_date: '2026-09-30',
    witnesses: [{ display_name: 'Margaret Collins', signed_up_on: '2026-07-01', new_account: 'false' }],
    expires_at: '2026-10-30T15:00:00Z', witness_withdrawal: false },
]

async function mock(page: Page, options: {
  links?: Link[]; payments?: ReturnType<typeof sixPayments>; certificates?: typeof certificateRows; locale?: string
  signedIn?: boolean
} = {}) {
  const { links = [luz, patricia, hernandez], payments = [], certificates = [], locale = 'en', signedIn = true } = options
  const session = { user: worker, session: { id: 'session', userId: worker.id, token: 'mock', expiresAt: '2099-01-01T00:00:00Z' } }
  await page.route(/\/(auth|rest)\//, async route => {
    const request = route.request()
    const url = new URL(request.url())
    const name = url.pathname.split('/').at(-1)!
    const reply = (json: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(json) })
    switch (name) {
      case 'get-session': return reply(signedIn ? session : null)
      case 'methods': return reply({ magicLink: false, emailOtp: true, social: [] })
      case 'token': {
        const claims = Buffer.from(JSON.stringify({ sub: worker.id, email: worker.email, exp: 4102444800 })).toString('base64url')
        return reply({ token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` })
      }
      case 'my_profile': return reply([{ user_id: worker.id, name: 'Emily Carter', locale, time_zone: 'America/Bogota' }])
      case 'link': return reply(links)
      case 'payment': {
        const id = url.searchParams.get('id')?.replace('eq.', '')
        return reply(id ? payments.find(entry => entry.id === id) ?? null : payments)
      }
      case 'list_certificates': return reply(certificates)
      default: return reply(null)
    }
  })
}

async function shoot(page: Page, size: 'desktop' | 'phone', name: string) {
  if (shots) await page.screenshot({ path: `${shots}/${size}-${name}.png`, fullPage: true })
}

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
}

const sizes = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const

test.describe('desktop-ux screens', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'one project covers both viewports') })
  test.use({ locale: 'en-US', timezoneId: 'America/Bogota' })

  for (const [size, viewport] of Object.entries(sizes) as [keyof typeof sizes, { width: number; height: number }][]) {
    test(`screens at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.clock.setFixedTime(now)
      await page.setViewportSize(viewport)

      await mock(page, { signedIn: false })
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
      for (const route of ['help', 'status', 'changes']) {
        await expect(page.locator('a[href="/' + route + '?lang=en"]')).toBeVisible()
      }
      await shoot(page, size, '01-landing')
      await noSideScroll(page)
      await page.unroute(/\/(auth|rest)\//)

      await mock(page, { links: [] })
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'My payments' })).toBeVisible()
      await shoot(page, size, '02-payments-new-user')
      await noSideScroll(page)
      await page.unroute(/\/(auth|rest)\//)

      await mock(page, { links: [luz], payments: [] })
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'My payments' })).toBeVisible()
      await shoot(page, size, '03-payments-empty')
      await noSideScroll(page)
      await page.unroute(/\/(auth|rest)\//)

      await mock(page, { payments: sixPayments(), certificates: certificateRows })
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'My payments' })).toBeVisible()
      await expect(page.getByText('Karen Hughes').first()).toBeVisible()
      await shoot(page, size, '04-payments')
      await noSideScroll(page)

      await page.getByRole('button', { name: /120,000/ }).click()
      await expect(page.getByRole('link', { name: 'Ask for confirmation', exact: true })).toBeVisible()
      await shoot(page, size, '05-payment-detail')
      await noSideScroll(page)

      await page.goto('/')
      await page.getByRole('button', { name: 'My clients', exact: true }).click()
      await expect(page.getByText('Robert Hayes').first()).toBeVisible()
      await shoot(page, size, '06-clients')
      await noSideScroll(page)

      await page.getByRole('button', { name: 'My certificates', exact: true }).click()
      await expect(page.getByText('4413-6FA3-55B3-678A')).toBeVisible()
      await shoot(page, size, '07-certificates')
      await noSideScroll(page)

      await page.getByRole('button', { name: 'Issue a certificate' }).click()
      await expect(page.getByRole('button', { name: 'Preview certificate' })).toBeVisible()
      await shoot(page, size, '08-certificate-form')
      await noSideScroll(page)

      await page.getByRole('button', { name: 'Profile', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible()
      for (const route of ['help', 'status', 'changes']) {
        await expect(page.locator('a[href="/' + route + '?lang=en"]')).toBeVisible()
      }
      await shoot(page, size, '09-profile')
      await noSideScroll(page)

      await page.getByRole('button', { name: 'My payments', exact: true }).click()
      await page.getByRole('button', { name: 'Record payment' }).click()
      await expect(page.getByRole('button', { name: 'Save payment' })).toBeVisible()
      await shoot(page, size, '10-record-payment')
      await noSideScroll(page)
    })
  }

  test('the Spanish payments screen', async ({ page }) => {
    await page.clock.setFixedTime(now)
    await page.setViewportSize(sizes.desktop)
    await mock(page, { payments: sixPayments(), certificates: certificateRows, locale: 'es-CO' })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Mis pagos' })).toBeVisible()
    await shoot(page, 'desktop', '11-payments-es')
    await noSideScroll(page)
  })
})

test.describe('desktop-ux widths', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'one project covers every width') })
  test.use({ locale: 'en-US', timezoneId: 'America/Bogota' })

  for (const width of [360, 600, 768, 1024, 1180, 1280, 1440, 1920]) {
    test(`no horizontal scroll at ${width}px`, async ({ page }) => {
      await page.clock.setFixedTime(now)
      await page.setViewportSize({ width, height: 900 })
      await mock(page, { payments: sixPayments(), certificates: certificateRows })
      await page.goto('/')
      await expect(page.getByText('Karen Hughes').first()).toBeVisible()
      await noSideScroll(page)
      await page.getByRole('button', { name: /120,000/ }).click()
      await expect(page.getByRole('link', { name: 'Ask for confirmation', exact: true })).toBeVisible()
      await noSideScroll(page)
      await page.goto('/')
      await page.getByRole('button', { name: 'My clients', exact: true }).click()
      await expect(page.getByText('Robert Hayes').first()).toBeVisible()
      await noSideScroll(page)
      await page.getByRole('button', { name: 'My certificates', exact: true }).click()
      await expect(page.getByText('4413-6FA3-55B3-678A')).toBeVisible()
      await noSideScroll(page)
    })
  }
})

test.describe('desktop shell', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'desktop only') })
  test.use({ locale: 'en-US', timezoneId: 'America/Bogota', viewport: { width: 1440, height: 900 } })

  test('sidebar, the month in two totals, list with detail panel and next-step guidance', async ({ page }) => {
    await page.clock.setFixedTime(now)
    await mock(page, { payments: sixPayments(), certificates: [] })
    await page.goto('/')
    const sidebar = page.getByRole('banner')
    await expect(sidebar.getByRole('navigation')).toBeVisible()
    for (const name of ['My payments', 'My clients', 'My certificates', 'Profile']) {
      await expect(sidebar.getByRole('button', { name, exact: true })).toBeVisible()
    }
    await expect(sidebar.getByRole('button', { name: 'My payments', exact: true })).toHaveAttribute('aria-current', 'page')
    await expect(sidebar.getByText('Emily Carter')).toBeVisible()
    await expect(sidebar.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await expect(sidebar.getByRole('button', { name: 'Español' })).toBeVisible()
    await expect(page.getByRole('main').getByRole('button', { name: 'Record payment', exact: true })).toBeVisible()

    // Spec 017 AC-1 to AC-4: the month, its two totals and its sections replace the table and its filters.
    const lines = page.locator('.month-sheet .line')
    await expect(lines).toHaveCount(4)
    await expect(page.locator('.total.confirmed')).toContainText(/900,000\s*2 payments/)
    await expect(page.locator('.total.declared')).toContainText(/420,000\s*2 payments/)
    await expect(page.locator('.turn.theirs .line')).toHaveCount(2)
    await page.getByRole('navigation', { name: 'Months' }).getByRole('button', { name: 'Nov' }).click()
    await expect(lines).toHaveCount(2)
    await expect(page.locator('.turn.mine')).toContainText('Karen Hughes doesn’t recognise it')
    await page.getByRole('navigation', { name: 'Months' }).getByRole('button', { name: 'Dec' }).click()

    // Waiting payments carry their own action.
    const ask = page.getByRole('main').getByRole('link', { name: /Ask for confirmation/ })
    await expect(ask).toHaveCount(2)
    await expect(ask.first()).toHaveAttribute('href', /^https:\/\/wa\.me\//)

    // The first steps end with the first confirmed payment; what follows is the certificate (017 AC-15, AC-17).
    await expect(page.getByRole('list', { name: 'Next steps' })).toHaveCount(0)
    await expect(page.getByRole('main').getByRole('button', { name: 'Issue a certificate' })).toBeVisible()

    // Selecting a payment keeps the list and opens the detail beside it.
    await page.locator('.line', { hasText: '120,000' }).click()
    await expect(lines).toHaveCount(4)
    const panel = page.getByRole('region', { name: 'Payment details' })
    await expect(panel).toContainText('Karen Hughes')
    await expect(panel.getByRole('link', { name: 'Ask for confirmation', exact: true })).toBeVisible()
    await expect(page.locator('.line-open', { hasText: '120,000' })).toHaveAttribute('aria-current', 'true')
    await page.getByRole('button', { name: 'Close details' }).click()
    await expect(panel).toHaveCount(0)
  })

  test('keyboard reaches the list and the sidebar; no accessibility violations', async ({ page }) => {
    await page.clock.setFixedTime(now)
    await mock(page, { payments: sixPayments() })
    await page.goto('/')
    await expect(page.locator('.month-sheet .line').first()).toBeVisible()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.getByRole('button', { name: /120,000/ }).click()
    await expect(page.getByRole('region', { name: 'Payment details' })).toBeVisible()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.keyboard.press('Tab')
    const focus = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement
      const style = getComputedStyle(el)
      return { outline: style.outlineStyle, width: style.outlineWidth }
    })
    expect(focus.outline).not.toBe('none')
  })

  test('every section passes axe in both languages and keeps one h1 and one main', async ({ page }) => {
    await page.clock.setFixedTime(now)
    for (const [locale, names] of [
      ['en', ['My payments', 'My clients', 'My certificates', 'Profile']],
      ['es-CO', ['Mis pagos', 'Mis clientes', 'Mis constancias', 'Perfil']],
    ] as const) {
      await page.unroute(/\/(auth|rest)\//).catch(() => undefined)
      await mock(page, { payments: sixPayments(), certificates: certificateRows, locale })
      await page.goto('/')
      for (const name of names) {
        await page.getByRole('button', { name, exact: true }).click()
        await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible()
        await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-current', 'page')
        await expect(page.getByRole('main')).toHaveCount(1)
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      }
    }
  })

  test('a new user sees the four steps and no empty month', async ({ page }) => {
    await page.clock.setFixedTime(now)
    await mock(page, { links: [] })
    await page.goto('/')
    const steps = page.getByRole('list', { name: 'Next steps' })
    await expect(steps.getByRole('listitem')).toHaveCount(4)
    await expect(page.locator('.month-sheet .line')).toHaveCount(0)
    await expect(page.getByRole('main').getByRole('button', { name: 'Invite a client' }).first()).toBeVisible()
  })
})

for (const locale of ['es-CO', 'en']) {
  test(`phone navigation stays on one row in ${locale}`, async ({ page }, info) => {
    await page.clock.setFixedTime(now)
    await page.setViewportSize({ width: 360, height: 740 })
    await mock(page, { payments: sixPayments(), locale })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: locale === 'en' ? 'My payments' : 'Mis pagos' })).toBeVisible()
    const tabs = page.locator('.core-nav').getByRole('button')
    await expect(tabs).toHaveCount(4)
    await page.evaluate(() => document.fonts.ready)
    const boxes = await tabs.evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()))
    expect(new Set(boxes.map(box => box.top)).size).toBe(1)
    expect(boxes.every(box => box.height >= 44 && box.width >= 44)).toBe(true)
    await noSideScroll(page)
    if (shots && info.project.name === 'desktop') {
      await page.screenshot({ path: `${shots}/360x740-${locale}.png` })
      await page.setViewportSize(sizes.desktop)
      await expect(page.locator('.core-nav')).toHaveCount(0)
      await page.screenshot({ path: `${shots}/1440x900-${locale}.png` })
    }
  })
}
