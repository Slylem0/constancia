import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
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
const stage = (page: Page) => page.locator('.story-stage .sv')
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
    'Quiere arrendar una habitación. El arrendador le pide un desprendible de pago.',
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

// The page is hydrated once the wide drawing has gone to its empty start (it does so on mount).
async function hydrated(page: Page) {
  await expect(stage(page)).toHaveAttribute('data-scene', '0')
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
  await expect(scenes(page).nth(1)).toContainText('el 54,5 % de las personas ocupadas')
})

test('011 AC-14: the last scene links to the sample certificate and to sign-in', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  const last = scenes(page).last()
  await expect(last).toContainText('It is evidence two people agreed on.')
  await expect(last.getByRole('link', { name: 'Sign in or create an account' })).toHaveAttribute('href', '#sign-in')
  const sample = last.getByRole('link', { name: 'See a sample certificate' })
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

  test('011 AC-10: one drawing stays in view, on the same horizontal axis as the active text', async ({ page }) => {
    await expect(stage(page)).toBeAttached()
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      await reachScene(page, n)
      const drawing = (await stage(page).boundingBox())!
      const text = (await scenes(page).nth(n - 1).locator('.story-text').boundingBox())!
      expect(drawing.y, `drawing top at scene ${n}`).toBeGreaterThanOrEqual(0)
      expect(drawing.y + drawing.height, `drawing bottom at scene ${n}`).toBeLessThanOrEqual(800)
      expect(Math.abs((drawing.y + drawing.height / 2) - (text.y + text.height / 2)), `centers at scene ${n}`).toBeLessThanOrEqual(2)
      // The per-scene figures are not shown beside the text: one drawing, not eight.
      await expect(figure(page, n)).toBeHidden()
    }
    await reachScene(page, 3)
    await reachScene(page, 2) // and back: scroll drives it both ways
  })

  test('011 AC-10: jumping down the page lands on the scene in view', async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.evaluate(() => window.scrollBy(0, -1))
    await reachScene(page, 7)
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(stage(page)).toHaveAttribute('data-scene', '0')
  })

  test('011 AC-10: scene 2 sends the cash away and marks the payslip field as missing, quietly', async ({ page }) => {
    await reachScene(page, 1)
    await expect(page.locator('.story-stage .sv-cash').first()).toHaveCSS('opacity', '1')
    await expect(page.locator('.story-stage .sv-missing')).toHaveCSS('opacity', '0')
    await reachScene(page, 2)
    await expect(page.locator('.story-stage .sv-cash').first()).toHaveCSS('opacity', '0')
    const missing = page.locator('.story-stage .sv-missing')
    await expect(missing).toHaveCSS('opacity', '1')
    await expect(missing).toHaveCSS('stroke-dasharray', /\d/)
    await expect(page.locator('.story-stage .sv-pencil')).toHaveText('Nothing to attach')
    await expect(page.locator('.story-stage .sv-pencil')).toHaveCSS('font-style', 'italic')
    // No alarm color: the note and the outline use the muted inks.
    expect(await missing.evaluate(node => getComputedStyle(node).stroke)).toBe('rgb(107, 112, 144)')
    expect(await page.locator('.story-stage .sv-pencil').evaluate(node => getComputedStyle(node).fill)).toBe('rgb(74, 80, 112)')
  })

  test('011 AC-10: scrolling is left alone: no scroll-snap, no scroll listeners that move the page', async ({ page }) => {
    const snap = await page.evaluate(() => [document.documentElement, document.body, ...document.querySelectorAll('.landing-story, .landing-story *')]
      .map(node => getComputedStyle(node).scrollSnapType).filter(value => value !== 'none'))
    expect(snap).toEqual([])
    await page.mouse.wheel(0, 300)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300)
  })

  test('011 AC-10: only transform and opacity animate', async ({ page }) => {
    const properties = await page.evaluate(() => [...document.querySelectorAll('.landing-story .sv, .landing-story .sv *')]
      .flatMap(node => getComputedStyle(node).transitionProperty.split(',').map(value => value.trim()))
      .filter(value => value !== 'all' && value !== ''))
    expect([...new Set(properties)].sort()).toEqual(['opacity', 'transform'])
    const all = await page.evaluate(() => [...document.querySelectorAll('.landing-story .sv, .landing-story .sv *')]
      .some(node => getComputedStyle(node).transitionProperty.split(',').some(value => value.trim() === 'all' && parseFloat(getComputedStyle(node).transitionDuration) > 0)))
    expect(all).toBe(false)
  })

  test('011 AC-10: the scene 4 carbon copy slides out from behind the slip', async ({ page }) => {
    await reachScene(page, 3)
    const copy4 = page.locator('.story-stage .sv-copy-4')
    await expect(copy4).toHaveCSS('opacity', '0')
    await reachScene(page, 4)
    await expect(copy4).toHaveCSS('opacity', '1')
    await expect.poll(() => copy4.evaluate(node => getComputedStyle(node).transform)).toBe('matrix(1, 0, 0, 1, 8, 8)')
  })

  test('011 AC-12: the page does not shift while the story plays, and axe finds nothing', async ({ page }) => {
    await watchShifts(page)
    for (const n of [1, 2, 3, 4, 5, 6, 7]) await reachScene(page, n)
    await page.waitForTimeout(1200)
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
    await hydrated(page)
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

  test('screenshots of scenes 1, 2, 4 and 6 at 390 and 1280 px', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'one project takes them')
    mkdirSync(shots, { recursive: true })
    await signedOut(page)
    for (const [width, height] of [[390, 844], [1280, 800]]) {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await hydrated(page)
      for (const n of [1, 2, 4, 6]) {
        if (width === 1280) await reachScene(page, n)
        else {
          await scenes(page).nth(n - 1).evaluate(node => {
            const top = node.getBoundingClientRect().top + window.scrollY
            window.scrollTo(0, top - 24)
          })
          await expect(figure(page, n)).toHaveAttribute('data-scene', String(n))
        }
        await page.waitForTimeout(1800)
        await page.screenshot({ path: `${shots}/story-${width}-scene${n}.png` })
      }
    }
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
    // Scroll the way a person reads: glide to each scene (about 600 px a second), then rest on it.
    let y = 0
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      const target = await scenes(page).nth(n - 1).evaluate(node => node.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.5)
      while (Math.abs(target - y) > 1) {
        y += Math.sign(target - y) * Math.min(10, Math.abs(target - y))
        await page.evaluate(value => window.scrollTo(0, value), y)
        await page.waitForTimeout(16)
      }
      await page.waitForTimeout(1500)
    }
    const video = page.video()!
    await context.close()
    renameSync(await video.path(), `${shots}/story.webm`)
  })
})
