import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { appScreens, publicScreens, settle } from './theme-screens'

// Spec 024. The values are those of src/app/tokens.css; tests/unit/theme.test.ts covers their contrast.
const table = { light: 'rgb(251, 251, 248)', dark: 'rgb(20, 23, 42)' }
const barOf = (page: Page) => page.evaluate(() =>
  [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].find(meta => !meta.media || matchMedia(meta.media).matches)?.content)
const expectTheme = async (page: Page, theme: 'light' | 'dark') => {
  await expect(page.locator('body')).toHaveCSS('background-color', table[theme])
  await expect(page.locator('html')).toHaveCSS('color-scheme', theme)
  await expect.poll(() => barOf(page)).toBe(theme === 'dark' ? '#14172a' : '#fbfbf8')
}
const control = (page: Page) => page.locator('.theme-button').filter({ visible: true })
const room = { worker: true, joined: false, original: null, amount: null, total: 0, deadline: '2099-01-01T00:00:00Z',
  joinedAt: null, recordedAt: null, correctedAt: null, confirmedAt: null }
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('constancia.theme'))

test.describe('AC-1: the control', () => {
  const words = {
    en: { button: 'Theme: System', group: 'Theme', choices: ['System', 'Light', 'Dark'] },
    'es-CO': { button: 'Tema: Sistema', group: 'Tema', choices: ['Sistema', 'Claro', 'Oscuro'] },
  }
  for (const [locale, copy] of Object.entries(words)) test(`is in ${locale} on every public page, beside the language`, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem('constancia.locale', value), locale)
    for (const path of ['/', '/demo', '/live', '/ask', '/say', '/check', '/format', '/sign-in', '/v', ...['/help', '/status', '/changes'].map(p => `${p}?lang=${locale}`)]) {
      await page.goto(path)
      await expect(page.getByRole('button', { name: copy.button }), path).toBeVisible()
      await expect(page.locator('.prefs').filter({ visible: true }).locator('.lang, a[lang]'), path).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
    }
    await page.getByRole('button', { name: copy.button }).click()
    const group = page.getByRole('radiogroup', { name: copy.group })
    for (const choice of copy.choices) await expect(group.getByRole('radio', { name: choice })).toBeVisible()
  })

  test('works with the keyboard and tells its value', async ({ page }) => {
    await page.goto('/')
    const button = page.getByRole('button', { name: 'Theme: System' })
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('radio', { name: 'System' })).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked()
    await expectTheme(page, 'dark')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('radiogroup')).toHaveCount(0)
    const after = page.getByRole('button', { name: 'Theme: Dark' })
    await expect(after).toBeFocused()
    await expect(after).toHaveAttribute('aria-expanded', 'false')
    await after.click()
    await page.mouse.click(5, 500)
    await expect(page.getByRole('radiogroup')).toHaveCount(0)
  })

  test('every target is 48 px and the panel stays on the screen', async ({ page }) => {
    await page.goto('/')
    await control(page).click()
    const boxes = await page.locator('.theme-button, .theme-panel label').evaluateAll(all => all.map(el => {
      const box = el.getBoundingClientRect()
      return { width: box.width, height: box.height, left: box.left, right: innerWidth - box.right }
    }))
    expect(boxes).toHaveLength(4)
    for (const box of boxes) {
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48)
      expect(Math.min(box.left, box.right)).toBeGreaterThanOrEqual(0)
    }
    expect((await new AxeBuilder({ page }).include('.site-header').analyze()).violations).toEqual([])
  })

  test('is in the signed-in app, and its panel can be used there', async ({ page }) => {
    await appScreens.payments(page)
    await control(page).click()
    const dark = page.getByRole('radio', { name: 'Dark' })
    await expect(dark).toBeInViewport({ ratio: 1 })
    await dark.click()
    await expectTheme(page, 'dark')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
})

test.describe('AC-2: the choice', () => {
  test('without one the page follows the device live and stores nothing', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    await expectTheme(page, 'light')
    await page.emulateMedia({ colorScheme: 'dark' })
    await expectTheme(page, 'dark')
    expect(await stored(page)).toBeNull()
  })

  test('is kept on other pages and in other tabs, until System', async ({ page, context }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    const other = await context.newPage()
    await other.goto('/help')
    await control(page).click()
    await page.getByRole('radio', { name: 'Dark' }).click()
    await expectTheme(other, 'dark')
    await expect(other.getByRole('button', { name: 'Theme: Dark' })).toBeVisible()
    await page.goto('/check')
    await expectTheme(page, 'dark')
    await control(page).click()
    await page.getByRole('radio', { name: 'System' }).click()
    await expectTheme(page, 'light')
    expect(await stored(page)).toBeNull()
  })

  test('an unknown stored value is System', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('constancia.theme', 'sepia'))
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')
    await expectTheme(page, 'dark')
    await expect(page.getByRole('button', { name: 'Theme: System' })).toBeVisible()
  })

  test('blocked storage: the page works, and a choice lasts for the page', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError') } }))
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    await expectTheme(page, 'light')
    await control(page).click()
    await page.getByRole('radio', { name: 'Dark' }).click()
    await expectTheme(page, 'dark')
  })
})

test.describe('AC-3: the first paint', () => {
  for (const [choice, device] of [['dark', 'light'], ['light', 'dark']] as const)
    test(`${choice} on a ${device} device never shows ${device}`, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', message => { if (message.type() === 'error' && /hydrat|react/i.test(message.text())) errors.push(message.text()) })
      await page.addInitScript(value => {
        localStorage.setItem('constancia.theme', value)
        const seen: string[] = []
        Object.assign(window, { seen })
        const frame = () => {
          if (document.body) seen.push(getComputedStyle(document.body).backgroundColor)
          if (seen.length < 40) requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      }, choice)
      await page.emulateMedia({ colorScheme: device })
      for (const path of ['/', '/help', '/v']) {
        await page.goto(path)
        await expect(page.getByRole('button', { name: choice === 'dark' ? 'Theme: Dark' : 'Theme: Light' })).toBeVisible()
        await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen.length)).toBe(40)
        expect([...new Set(await page.evaluate(() => (window as unknown as { seen: string[] }).seen))], path).toEqual([table[choice]])
      }
      expect(errors).toEqual([])
    })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })
    test('the device decides', async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.goto('/')
      await expect(page.locator('body')).toHaveCSS('background-color', table.dark)
      await page.emulateMedia({ colorScheme: 'light' })
      await expect(page.locator('body')).toHaveCSS('background-color', table.light)
    })
  })
})

test.describe('AC-4: axe in dark', () => {
  for (const [name, open] of Object.entries({ ...publicScreens, ...appScreens })) test(name, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
    await open(page)
    await settle(page)
    await expect(page.locator('body')).toHaveCSS('background-color', table.dark)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  })
})

test.describe('AC-6: codes and paper', () => {
  test('every QR is dark on white with its quiet zone', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
    await page.route('**/live/rpc', route => route.fulfill({ json: { token: 'mock', code: 'A1B2C3D4E5F6', ...room } }))
    const codes: [(page: Page) => Promise<unknown>, string][] = [
      [publicScreens.landing, '.hs-qr'],
      [publicScreens.check, 'main svg:has(rect[fill="white"])'],
      [appScreens.certificate, 'main svg:has(rect[fill="white"])'],
      [async () => { await page.goto('/ask'); await page.getByText('Create request').click() }, '.ask .share svg'],
      [async () => { await page.goto('/live'); await page.getByText('Create a room').click() }, '.live-pair svg'],
    ]
    for (const [open, code] of codes) {
      await open(page)
      const qr = page.locator(code).first()
      await expect(qr, code).toBeAttached()
      const { fill, back } = await qr.evaluate(svg => {
        const quiet = svg.querySelector('rect')
        return { fill: getComputedStyle(svg.querySelector('path')!).fill, back: quiet ? getComputedStyle(quiet).fill : getComputedStyle(svg).backgroundColor }
      })
      expect(['rgb(0, 0, 0)', 'rgb(27, 33, 64)'], code).toContain(fill)
      expect(back, code).toBe('rgb(255, 255, 255)')
    }
  })

  test('a printed page is light, whatever the choice', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('constancia.theme', 'dark'))
    for (const open of [publicScreens.landing, publicScreens.check, publicScreens.verifier, appScreens.certificate]) {
      await page.emulateMedia({ media: 'screen', colorScheme: 'dark' })
      await open(page)
      await expect(page.locator('body')).toHaveCSS('background-color', table.dark)
      await page.emulateMedia({ media: 'print' })
      await expect(page.locator('body')).toHaveCSS('background-color', table.light)
      await expect(page.locator('body')).toHaveCSS('color', 'rgb(27, 33, 64)')
      await expect(page.locator('html')).toHaveCSS('color-scheme', 'light')
    }
  })
})
