import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { mkdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'

// Spec 011 AC-8 to AC-14: the scroll story below the hero.
// NEXT_PUBLIC_DEMO_CERTIFICATE_URL is baked in at build time (see landing.spec.ts); the call to
// action is checked for whichever value this run was built with.
const demoUrl = process.env.NEXT_PUBLIC_DEMO_CERTIFICATE_URL ?? ''
const shots = 'docs/team/judging/2026-12-20-shots'

async function signedOut(page: Page) {
  await page.route(/\/(auth|rest)\//, route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)
    const body = name === 'methods' ? { magicLink: false, emailOtp: true, social: [] } : null
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
}

const story = (page: Page) => page.getByRole('region', { name: /How Marisol shows her payments|Cómo Marisol muestra sus pagos/ })
const scenes = (page: Page) => page.locator('.story-scene')
const stage = (page: Page) => page.locator('.cs-root')
const object = (page: Page, name: string) => page.locator(`.cs-root [data-object="${name}"]`).first()
const figure = (page: Page, n: number) => scenes(page).nth(n - 1).locator('.story-figure .sv')

const copy = {
  en: [
    'Marisol looks after Doña Luz three days a week.',
    'She wants to rent a room. The landlord asks for a payslip.',
    'After each payment, Marisol writes it down.',
    'Doña Luz confirms from her own phone.',
    'Confirmed payments add up, month after month.',
    'She shares one link or a printout. The landlord scans the QR code.',
    'It is not a government or bank document.',
  ],
  'es-CO': [
    'Marisol cuida a doña Luz tres días a la semana.',
    'Quiere arrendar una pieza. El arrendador le pide un desprendible.',
    'Después de cada pago, Marisol lo anota.',
    'Doña Luz lo confirma desde su propio celular.',
    'Los pagos confirmados se suman, mes tras mes.',
    'Comparte un enlace o una copia impresa. El arrendador escanea el código QR.',
    'No es un documento del Estado ni de un banco.',
  ],
}

// Put a scene's text in the middle of the viewport, where the wide layout centers its drawing, and
// wait for the drawing to follow.
async function reachScene(page: Page, n: number) {
  await scenes(page).nth(n - 1).locator('.story-text').evaluate(node => {
    const box = node.getBoundingClientRect()
    window.scrollTo(0, box.top + window.scrollY + box.height / 2 - window.innerHeight / 2)
  })
  await expect(stage(page)).toHaveAttribute('data-scene', String(n))
  await settled(page, n)
}

// The stage follows the scroll through a spring; wait until it has arrived (`data-at` is the exact scene).
async function settled(page: Page, n?: number) {
  await expect.poll(async () => {
    const first = Number(await stage(page).getAttribute('data-at'))
    await page.waitForTimeout(120)
    const second = Number(await stage(page).getAttribute('data-at'))
    return Math.abs(second - first) < 0.0005 && (n === undefined || Math.abs(second - n) < 0.02)
  }, { timeout: 10_000 }).toBe(true)
}

const alpha = (target: Locator) => target.evaluate(node => Number(getComputedStyle(node).opacity))

// Where an object is on screen (its center) and how visible it is.
async function look(page: Page, name: string) {
  return object(page, name).evaluate(node => {
    const box = node.getBoundingClientRect()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width, opacity: Number(getComputedStyle(node).opacity) }
  })
}

// Counts layout shifts from now on (fonts and hydration have settled first, so only the story's own
// movement can add to it).
async function watchShifts(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    (window as unknown as { shifts: number }).shifts = 0
    new PerformanceObserver(list => {
      for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
        if (!entry.hadRecentInput) (window as unknown as { shifts: number }).shifts += entry.value
      }
    }).observe({ type: 'layout-shift' })
  })
}

// The page is hydrated once the stage has mounted (wide) or the later scenes' drawings have been
// set one scene back (phone).
async function hydrated(page: Page, wide = true) {
  if (wide) await expect(stage(page)).toBeAttached()
  else await expect(figure(page, 6)).toHaveAttribute('data-scene', '5')
}

async function noHorizontalScroll(page: Page) {
  const { scroll, client } = await page.evaluate(() =>
    ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(scroll).toBeLessThanOrEqual(client)
}

test('011 AC-8/9/13: seven scenes in order, in en and es-CO, as an ordered list with headings', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  await expect(story(page)).toBeVisible()
  for (const [locale, titles] of Object.entries(copy)) {
    if (locale === 'es-CO') await page.getByRole('button', { name: 'Español' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    const list = story(page).getByRole('list')
    await expect(list.getByRole('listitem')).toHaveCount(7)
    await expect(story(page).getByRole('heading', { level: 3 })).toHaveText(titles)
    await expect(scenes(page)).toHaveCount(7)
    // DOM order is reading order: each scene's heading comes after the previous one.
    const tops = await scenes(page).evaluateAll(nodes => nodes.map(node => node.compareDocumentPosition(nodes[nodes.length - 1])))
    expect(tops.slice(0, -1).every(position => position & 4 /* DOCUMENT_POSITION_FOLLOWING */)).toBe(true)
  }
})

test('011 AC-9: the story is a made-up example, uses the sample certificate\'s amount, and cites DANE', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  await expect(story(page)).toContainText('A made-up example. Marisol and Doña Luz are not real people.')
  await expect(scenes(page).nth(2)).toContainText('For example, COP 100,000 on October 14.')
  await expect(scenes(page).nth(1)).toContainText('54.5% of employed people were in informal work in July to September 2026.')
  await expect(scenes(page).nth(1).getByRole('link', { name: 'Source: DANE, GEIH bulletin' }))
    .toHaveAttribute('href', 'https://www.dane.gov.co/files/operaciones/GEIH/bol-GEIHEISS-jul-sep2026.pdf#page=4')
  await expect(scenes(page).nth(4)).toContainText('October, November and December: COP 100,000 each, COP 300,000 in all.')
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(scenes(page).nth(2)).toContainText('Por ejemplo, $ 100.000 el 14 de octubre.')
  const last = scenes(page).last()
  await expect(last.getByText('Ilustración · octubre–diciembre', { exact: true })).toBeVisible()
  const sample = last.getByRole('link', { name: 'Abrir la muestra de junio a noviembre' })
  if (demoUrl) await expect(sample).toHaveAttribute('href', demoUrl)
  else await expect(sample).toHaveCount(0)
  await expect(scenes(page).nth(1)).toContainText('el 54,5 % de las personas ocupadas')
})

test('011 AC-14: the last scene links to the sample certificate and to sign-in', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  const last = scenes(page).last()
  await expect(last).toContainText('It is evidence two people agreed on.')
  await expect(last.getByRole('link', { name: 'Sign in or create an account' })).toHaveAttribute('href', '/sign-in')
  await expect(last.getByText('Illustration · October–December', { exact: true })).toBeVisible()
  const sample = last.getByRole('link', { name: 'Open the June–November sample' })
  if (!demoUrl) {
    await expect(sample).toHaveCount(0)
    return
  }
  await expect(sample).toHaveAttribute('href', demoUrl)
  await page.route(url => url.href.startsWith(demoUrl.split('#')[0]) && !url.href.includes('/_next/'),
    route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>demo</title>' }))
  await sample.click()
  await expect(page).toHaveURL(demoUrl)
})

test('011 AC-13: the scenes are in the static HTML, with no script', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto('/')
  await expect(page.locator('.story-scene')).toHaveCount(7)
  await expect(page.getByRole('heading', { level: 3, name: copy.en[0] })).toBeAttached()
  await expect(page.locator('.story-scene h3')).toHaveText(copy.en)
  await context.close()
})

test('011 AC-13: keyboard order follows the story: hero actions, then the story links, then sign-in', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  const links = await page.locator('main a[href], main button').evaluateAll(nodes =>
    nodes.filter(node => !node.closest('[aria-hidden="true"]')).map(node => node.textContent?.trim() ?? ''))
  const source = links.indexOf('Source: DANE, GEIH bulletin')
  const signIn = links.lastIndexOf('Sign in or create an account')
  expect(source).toBeGreaterThan(links.indexOf('Share'))
  expect(signIn).toBeGreaterThan(source)
})

test.describe('wide screen (880 px and up)', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'wide layout is checked once')
    await page.setViewportSize({ width: 1280, height: 800 })
    await signedOut(page)
    await page.goto('/')
    await hydrated(page)
  })

  test('011 AC-20: each scene is at most half the viewport tall, so the story is shorter', async ({ page }) => {
    const heights = await scenes(page).evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height))
    expect(heights).toHaveLength(7)
    for (const height of heights) expect(height).toBeLessThanOrEqual(800 / 2 + 1)
    const list = (await page.locator('.story-steps').boundingBox())!
    expect(list.height, 'seven half-screen scenes plus a quarter screen above and below').toBeLessThanOrEqual(800 * 4 + 2)
  })

  test('011 AC-10: one stage stays in view and shares its horizontal axis with the active text', async ({ page }) => {
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      await reachScene(page, n)
      const box = (await stage(page).boundingBox())!
      const text = (await scenes(page).nth(n - 1).locator('.story-text').boundingBox())!
      expect(box.y, `stage top at scene ${n}`).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height, `stage bottom at scene ${n}`).toBeLessThanOrEqual(801)
      expect(Math.abs((box.y + box.height / 2) - (text.y + text.height / 2)), `centers at scene ${n}`).toBeLessThanOrEqual(2)
      // The per-scene figures are not shown beside the text: one stage, not eight drawings.
      await expect(figure(page, n)).toBeHidden()
    }
  })

  test('011 AC-22: text and drawing swap sides every scene; the slip changes side with them', async ({ page }) => {
    const mid = (await page.locator('.landing-story').boundingBox())!
    const centre = mid.x + mid.width / 2
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      await reachScene(page, n)
      const text = (await scenes(page).nth(n - 1).locator('.story-text').boundingBox())!
      const textCentre = text.x + text.width / 2
      const side = n % 2 === 1 ? 'left' : 'right'
      expect(side === 'left' ? textCentre < centre : textCentre > centre, `text of scene ${n} on the ${side}`).toBe(true)
    }
    await reachScene(page, 3)
    expect((await look(page, 'slip')).x, 'slip on the right while Marisol writes it').toBeGreaterThan(centre)
    await reachScene(page, 4)
    expect((await look(page, 'slip')).x, 'slip on the left, by Doña Luz\'s phone').toBeLessThan(centre)
    await reachScene(page, 5)
    expect((await look(page, 'slip')).x, 'slip in the stack on the right').toBeGreaterThan(centre)
    expect((await look(page, 'disputed')).x).toBeGreaterThan(centre)
  })

  test('011 AC-10: the same slip travels from Marisol to Doña Luz, into the stack, and folds into the certificate', async ({ page }) => {
    await reachScene(page, 3)
    const handle = await object(page, 'slip').elementHandle()
    const three = await look(page, 'slip')
    expect(three.opacity).toBeGreaterThan(0.97)
    await reachScene(page, 4)
    const four = await look(page, 'slip')
    expect(three.x - four.x, 'travels left to the phone').toBeGreaterThan(300)
    expect((await look(page, 'phone')).opacity).toBeGreaterThan(0.97)
    await reachScene(page, 5)
    const five = await look(page, 'slip')
    expect(five.x - four.x, 'travels back right into the stack').toBeGreaterThan(200)
    expect(five.width, 'and gets smaller').toBeLessThan(four.width * 0.8)
    expect((await look(page, 'phone')).opacity).toBeLessThan(0.03)
    expect((await look(page, 'stack-slip')).opacity).toBeGreaterThan(0.97)
    await reachScene(page, 6)
    expect((await look(page, 'slip')).opacity, 'the stack has gone into the certificate').toBe(0)
    expect((await look(page, 'certificate')).opacity).toBeGreaterThan(0.97)
    // One element all the way: it was moved, not swapped for another picture.
    expect(await handle!.evaluate(node => node.isConnected && node.getAttribute('data-object'))).toBe('slip')
  })

  test('011 AC-10: scrolling back up reverses the story to exactly where it was', async ({ page }) => {
    await reachScene(page, 4)
    const before = await look(page, 'slip')
    await reachScene(page, 6)
    await reachScene(page, 4)
    const after = await look(page, 'slip')
    expect(Math.abs(after.x - before.x)).toBeLessThan(2)
    expect(Math.abs(after.y - before.y)).toBeLessThan(2)
    await reachScene(page, 2)
    expect((await look(page, 'slip')).opacity).toBeLessThan(0.03)
    expect((await look(page, 'form')).opacity).toBeGreaterThan(0.97)
  })

  test('011 AC-10: the stage follows jumps down and up the page', async ({ page }) => {
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await expect(stage(page)).toHaveAttribute('data-scene', '7', { timeout: 1500 })
    }).toPass({ timeout: 10_000 })
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(stage(page)).toHaveAttribute('data-scene', '1')
  })

  test('011 AC-10: scrolling is left alone: no scroll-snap, and the page scrolls by exactly what the wheel gives', async ({ page }) => {
    const snap = await page.evaluate(() => [document.documentElement, document.body, ...document.querySelectorAll('.landing-story, .landing-story *')]
      .map(node => getComputedStyle(node).scrollSnapType).filter(value => value !== 'none'))
    expect(snap).toEqual([])
    await page.mouse.wheel(0, 300)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300)
  })

  test('011 AC-10: the stage moves with transform and opacity only, on promoted layers', async ({ page }) => {
    const layers = await page.evaluate(() => [...document.querySelectorAll('.cs-root .cs-obj, .cs-root .cs-stamp')].map(node => {
      const style = getComputedStyle(node)
      return { name: node.getAttribute('data-object') ?? 'stamp', willChange: style.willChange, transition: style.transitionDuration, left: style.left, top: style.top }
    }))
    expect(layers.length).toBeGreaterThanOrEqual(12)
    for (const layer of layers) {
      expect(layer.willChange, layer.name).toBe('transform, opacity')
      expect(layer.transition, layer.name).toBe('0s') // driven by scroll, not by timers
      expect([layer.left, layer.top], layer.name).toEqual(['0px', '0px']) // never moved with layout properties
    }
    // The phone-sized drawings still animate only transform and opacity.
    const properties = await page.evaluate(() => [...document.querySelectorAll('.landing-story .sv, .landing-story .sv *')]
      .flatMap(node => getComputedStyle(node).transitionProperty.split(',').map(value => value.trim()))
      .filter(value => value !== 'all' && value !== ''))
    expect([...new Set(properties)].sort()).toEqual(['opacity', 'transform'])
  })

  test('011 AC-10: scene 4 stamps the slip and the carbon copy slides out from behind it', async ({ page }) => {
    await reachScene(page, 3)
    const copy = object(page, 'slip').locator('.cs-copy')
    await expect.poll(() => alpha(copy)).toBeLessThan(0.03)
    await expect.poll(() => alpha(page.locator('.cs-stamp.declared'))).toBeGreaterThan(0.97)
    await reachScene(page, 4)
    await expect.poll(() => alpha(copy)).toBeGreaterThan(0.97)
    expect(await copy.evaluate(node => new DOMMatrix(getComputedStyle(node).transform).e), 'the copy has slid out').toBeGreaterThan(11.5)
    await expect.poll(() => alpha(page.locator('.cs-stamp.confirmed'))).toBeGreaterThan(0.97)
    await expect.poll(() => alpha(page.locator('.cs-stamp.declared'))).toBeLessThan(0.03)
  })

  test('011 AC-10: scene 2 sends the cash away and marks the payslip field as missing, quietly', async ({ page }) => {
    await reachScene(page, 1)
    expect((await look(page, 'cash')).opacity).toBeGreaterThan(0.97)
    await expect.poll(() => alpha(page.locator('.cs-root .cs-missing'))).toBeLessThan(0.03)
    await reachScene(page, 2)
    expect((await look(page, 'cash')).opacity).toBeLessThan(0.03)
    const missing = page.locator('.cs-root .cs-missing')
    await expect.poll(() => alpha(missing)).toBeGreaterThan(0.97)
    await expect(missing).toHaveCSS('border-top-style', 'dashed')
    await expect(page.locator('.cs-root .cs-pencil')).toHaveText('Nothing to attach')
    await expect(page.locator('.cs-root .cs-pencil')).toHaveCSS('font-style', 'italic')
    // No alarm color: the note and the outline use the muted inks.
    await expect(missing).toHaveCSS('border-top-color', 'rgb(107, 112, 144)')
    await expect(page.locator('.cs-root .cs-pencil')).toHaveCSS('color', 'rgb(74, 80, 112)')
  })

  test('011 AC-10: the months fill from the left in scene 5, and the certificate rises in scene 6', async ({ page }) => {
    await reachScene(page, 4)
    expect(await page.locator('.cs-root .cs-fill').first().evaluate(node => new DOMMatrix(getComputedStyle(node).transform).a)).toBeLessThan(0.03)
    await reachScene(page, 5)
    for (const fill of await page.locator('.cs-root .cs-fill').all()) {
      expect(await fill.evaluate(node => new DOMMatrix(getComputedStyle(node).transform).a)).toBeGreaterThan(0.97)
    }
    await reachScene(page, 6)
    await expect.poll(() => alpha(page.locator('.cs-root .cs-seal'))).toBeGreaterThan(0.97)
    await reachScene(page, 7)
    await expect.poll(() => alpha(page.locator('.cs-root .cs-footer'))).toBeGreaterThan(0.97)
    await expect(page.locator('.cs-root .cs-footer')).toHaveText('Not from the government or a bank')
  })

  test('011 AC-12: the page does not shift while the story plays, and axe finds nothing', async ({ page }) => {
    await watchShifts(page)
    for (const n of [1, 2, 3, 4, 5, 6, 7]) await reachScene(page, n)
    await page.waitForTimeout(600)
    expect(await page.evaluate(() => (window as unknown as { shifts: number }).shifts)).toBe(0)
    await noHorizontalScroll(page)
    expect((await new AxeBuilder({ page }).include('.landing-story').analyze()).violations).toEqual([])
  })
})

test.describe('phone', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'checked once, at set sizes')
    await page.setViewportSize({ width: 390, height: 844 })
    await signedOut(page)
    await page.goto('/')
    await hydrated(page, false)
  })

  test('011 AC-10: each scene holds its own drawing, drawn one scene behind until it arrives', async ({ page }) => {
    await expect(page.locator('.story-stage')).toBeHidden()
    await expect(figure(page, 6)).toHaveAttribute('data-scene', '5')
    await figure(page, 6).scrollIntoViewIfNeeded()
    await expect(figure(page, 6)).toHaveAttribute('data-scene', '6')
    await expect(figure(page, 6).locator('.sv-cert')).toHaveCSS('opacity', '1')
    // A scene skipped by a jump builds when the visitor reaches it.
    await expect(figure(page, 2)).toHaveAttribute('data-scene', '1')
    await figure(page, 2).scrollIntoViewIfNeeded()
    await expect(figure(page, 2)).toHaveAttribute('data-scene', '2')
  })

  test('011 AC-12: no layout shift while the drawings arrive; no horizontal scroll from 360 to 1920 px; axe is clean', async ({ page }) => {
    await watchShifts(page)
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      await figure(page, n).scrollIntoViewIfNeeded()
      await page.waitForTimeout(150)
    }
    await page.waitForTimeout(1200)
    expect(await page.evaluate(() => (window as unknown as { shifts: number }).shifts)).toBe(0)
    for (const width of [360, 390, 600, 879, 880, 1100, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      await noHorizontalScroll(page)
      await page.waitForTimeout(100)
    }
    await page.setViewportSize({ width: 360, height: 800 })
    await page.reload()
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(1200)
    expect((await new AxeBuilder({ page }).include('.landing-story').analyze()).violations).toEqual([])
  })
})

test.describe('reduced motion', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await signedOut(page)
  })

  for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    test(`011 AC-11: all seven scenes show finished and still, in order, at ${size.width} px`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'checked once, at set sizes')
      await page.setViewportSize(size)
      await page.goto('/')
      await expect(page.locator('.story-stage')).toBeHidden()
      for (const n of [1, 2, 3, 4, 5, 6, 7]) {
        await expect(figure(page, n)).toBeVisible()
        await expect(figure(page, n)).toHaveAttribute('data-scene', String(n))
      }
      // Nothing is waiting to appear: each drawing shows exactly the parts of its scene, and none animates.
      const durations = await page.evaluate(() => [...document.querySelectorAll('.landing-story .sv-p')]
        .map(node => getComputedStyle(node).transitionDuration).filter(value => value !== '0s'))
      expect(durations).toEqual([])
      const sticky = await page.evaluate(() => [...document.querySelectorAll('.landing-story *')]
        .filter(node => getComputedStyle(node).position === 'sticky').length)
      expect(sticky).toBe(0)
      // Scene 6 shows the certificate; scene 1 does not.
      await expect(figure(page, 6).locator('.sv-cert')).toHaveCSS('opacity', '1')
      await expect(figure(page, 1).locator('.sv-cert')).toHaveCSS('opacity', '0')
      // In reading order: each scene lies below the one before.
      const tops = await scenes(page).evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top + window.scrollY))
      expect([...tops].sort((a, b) => a - b)).toEqual(tops)
      await noHorizontalScroll(page)
    })
  }
})

// Evidence for the delivery. Run with STORY_SHOTS=1: it writes into docs/team/judging.
test.describe('evidence', () => {
  test.skip(!process.env.STORY_SHOTS, 'set STORY_SHOTS=1 to write the screenshots and the video')

  test('screenshots of scenes 1, 2, 4 and 6 at 390 and 1280 px, and the slip in flight', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one project takes them')
    mkdirSync(shots, { recursive: true })
    await signedOut(page)
    for (const [width, height] of [[390, 844], [1280, 800]]) {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await hydrated(page, width === 1280)
      for (const n of width === 1280 ? [1, 2, 3, 4, 5, 6] : [1, 2, 4, 6]) {
        if (width === 1280) await reachScene(page, n)
        else {
          await scenes(page).nth(n - 1).evaluate(node => {
            const top = node.getBoundingClientRect().top + window.scrollY
            window.scrollTo(0, top - 24)
          })
          await expect(figure(page, n)).toHaveAttribute('data-scene', String(n))
          await page.waitForTimeout(1800)
        }
        await page.screenshot({ path: `${shots}/story-${width}-scene${n}.png` })
      }
    }
    // Halfway between scenes 4 and 5: the slip is in the air on its way to the stack.
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await hydrated(page)
    await reachScene(page, 4)
    const four = await page.evaluate(() => window.scrollY)
    await reachScene(page, 5)
    const five = await page.evaluate(() => window.scrollY)
    await page.evaluate(y => window.scrollTo(0, y), (four + five) / 2)
    await settled(page)
    await page.screenshot({ path: `${shots}/story-1280-flight.png` })
  })

  test('a scroll through the story at 1280 px (video)', async ({ browser }, info) => {
    test.skip(info.project.name !== 'desktop', 'one project records it')
    mkdirSync(shots, { recursive: true })
    const dir = join('test-results', 'story-video')
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } })
    const page = await context.newPage()
    await signedOut(page)
    await page.goto('/')
    await hydrated(page)
    // Scroll the way a person reads: a steady glide (about 450 px a second) with a short rest on each scene.
    const center = (n: number) => scenes(page).nth(n - 1).locator('.story-text').evaluate(node => {
      const box = node.getBoundingClientRect()
      return box.top + window.scrollY + box.height / 2 - window.innerHeight / 2
    })
    let y = await center(1) - 500
    await page.evaluate(value => window.scrollTo(0, value), y)
    await page.waitForTimeout(600)
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      const target = await center(n)
      while (Math.abs(target - y) > 1) {
        y += Math.sign(target - y) * Math.min(7, Math.abs(target - y))
        await page.evaluate(value => window.scrollTo(0, value), y)
        await page.waitForTimeout(16)
      }
      await page.waitForTimeout(1100)
    }
    // And back up, to show it reverses.
    for (const n of [6, 5, 4]) {
      const target = await center(n)
      while (Math.abs(target - y) > 1) {
        y += Math.sign(target - y) * Math.min(14, Math.abs(target - y))
        await page.evaluate(value => window.scrollTo(0, value), y)
        await page.waitForTimeout(16)
      }
    }
    await page.waitForTimeout(800)
    const video = page.video()!
    await context.close()
    renameSync(await video.path(), `${shots}/story.webm`)
  })
})

for (const locale of ['en-US', 'es-CO']) {
  test(`011 AC-8: the certificate card's last lines do not overlap (${locale})`, async ({ browser }) => {
    const context = await browser.newContext({ locale, viewport: { width: 1280, height: 800 } })
    const page = await context.newPage()
    await signedOut(page)
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', locale === 'es-CO' ? 'es-CO' : 'en')
    await page.evaluate(() => document.fonts.ready)
    // Layout does not depend on the scroll position: every object is always in the tree.
    const seal = (await page.locator('.cs-seal').boundingBox())!
    const footer = (await page.locator('.cs-footer').boundingBox())!
    expect(footer.y).toBeGreaterThanOrEqual(seal.y + seal.height)
    await context.close()
  })
}
