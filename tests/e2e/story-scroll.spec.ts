import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { mkdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'

// Spec 011 AC-8 to AC-14 and AC-24 to AC-26 (rev. 10): the scroll story below the hero.
// NEXT_PUBLIC_DEMO_CERTIFICATE_URL is baked in at build time (see landing.spec.ts); the call to
// action is checked for whichever value this run was built with.
const demoUrl = process.env.NEXT_PUBLIC_DEMO_CERTIFICATE_URL ?? ''
const shots = 'test-results/story-premium'

async function signedOut(page: Page) {
  await page.route(/\/(auth|rest)\//, route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)
    const body = name === 'methods' ? { magicLink: false, emailOtp: true, social: [] } : null
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
}

const story = (page: Page) => page.getByRole('region', { name: /How Emily shows her payments|Cómo Mariana muestra sus pagos/ })
const scenes = (page: Page) => page.locator('.story-scene')
const stage = (page: Page) => page.locator('.cs-root')
const object = (page: Page, name: string) => page.locator(`.cs-root [data-object="${name}"]`).first()
const figure = (page: Page, n: number) => scenes(page).nth(n - 1).locator('.story-figure .sv')

const copy = {
  en: [
    'Emily Carter looks after Margaret Collins three days a week.',
    'She wants to rent a room. The landlord asks for a payslip.',
    'After each payment, Emily writes it down.',
    'Margaret confirms from her own phone.',
    'In December, Margaret corrects the amount.',
    'Confirmed payments add up, month after month.',
    'She shares one link or a printout. The landlord scans the QR code.',
    'It is not a government or bank document.',
  ],
  'es-CO': [
    'Mariana Torres cuida a Laura Restrepo tres días a la semana.',
    'Quiere arrendar una pieza. El arrendador le pide un desprendible.',
    'Después de cada pago, Mariana lo anota.',
    'Laura lo confirma desde su propio celular.',
    'En diciembre, Laura corrige el monto.',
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

// What December's slip and its counter say right now (AC-24), under `.cs-root` (wide) or `.sv-fix` (phone).
const correction = (page: Page, root: string) => page.locator(root).evaluate(node => {
  const seen = (selector: string) => Number(getComputedStyle(node.querySelector(selector)!).opacity) > 0.95
  const count = [...node.querySelectorAll('.cs-count b')].filter(b => Number(getComputedStyle(b).opacity) > 0.95)
  const strike = new DOMMatrix(getComputedStyle(node.querySelector('.cs-december .cs-strike')!).transform).a
  const clip = getComputedStyle(node.querySelector('.cs-december .cs-new')!).clipPath
  return {
    struck: strike > 0.97 ? 1 : strike < 0.03 ? 0 : strike,
    old: seen('.cs-december .cs-old'),
    written: clip === 'none' || Number(clip.match(/inset\(-10% ([\d.]+)%/)?.[1] ?? 0) < 1,
    copy: seen('.cs-december .cs-copy'),
    dashed: seen('.cs-december .cs-edge'),
    stamp: seen('.cs-december .confirmed') ? 'confirmed' : seen('.cs-december .declared') ? 'declared' : '',
    signed: [...node.querySelectorAll('.cs-december .cs-tick')].map(tick => Number(getComputedStyle(tick).opacity) > 0.95),
    counted: count.map(b => b.textContent!.replace(/\s/g, ' ')), // the amounts use a no-break space
  }
})
const states = {
  before: { struck: 0, old: true, written: false, copy: true, dashed: false, stamp: 'confirmed', signed: [true, true], counted: ['USD 100.00'] },
  waiting: { struck: 1, old: true, written: true, copy: false, dashed: true, stamp: 'declared', signed: [false, true], counted: ['USD 0.00'] },
  after: { struck: 1, old: true, written: true, copy: true, dashed: false, stamp: 'confirmed', signed: [true, true], counted: ['USD 90.00'] },
}

// Scroll to a share of the focal scene's hold.
const toBeat = (page: Page, beat: number) => scenes(page).nth(4).evaluate((node, value) => {
  const box = node.getBoundingClientRect()
  window.scrollTo(0, box.top + window.scrollY + (box.height - window.innerHeight) * value)
}, beat)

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
  else await expect(figure(page, 7)).toHaveAttribute('data-scene', '6')
}

async function noHorizontalScroll(page: Page) {
  const { scroll, client } = await page.evaluate(() =>
    ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(scroll).toBeLessThanOrEqual(client)
}

test('011 AC-8/9/13: eight scenes in order, in en and es-CO, as an ordered list with headings', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  await expect(story(page)).toBeVisible()
  for (const [locale, titles] of Object.entries(copy)) {
    if (locale === 'es-CO') await page.getByRole('button', { name: 'Español' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    const list = story(page).getByRole('list')
    await expect(list.getByRole('listitem')).toHaveCount(8)
    await expect(story(page).getByRole('heading', { level: 3 })).toHaveText(titles)
    await expect(scenes(page)).toHaveCount(8)
    // DOM order is reading order: each scene's heading comes after the previous one.
    const tops = await scenes(page).evaluateAll(nodes => nodes.map(node => node.compareDocumentPosition(nodes[nodes.length - 1])))
    expect(tops.slice(0, -1).every(position => position & 4 /* DOCUMENT_POSITION_FOLLOWING */)).toBe(true)
  }
})

test('011 AC-9: the story is a made-up example, uses the sample certificate\'s amount, and cites DANE', async ({ page }) => {
  await signedOut(page)
  await page.goto('/')
  await expect(story(page)).toContainText('A made-up example. Emily and Margaret are not real people.')
  await expect(scenes(page).nth(2)).toContainText('For example, USD 100.00 on October 14.')
  await expect(scenes(page).nth(1)).toContainText('54.5% of employed people were in informal work in July to September 2026.')
  await expect(scenes(page).nth(1).getByRole('link', { name: 'Source: DANE, GEIH bulletin' }))
    .toHaveAttribute('href', 'https://www.dane.gov.co/files/operaciones/GEIH/bol-GEIHEISS-jul-sep2026.pdf#page=4')
  await expect(scenes(page).nth(5)).toContainText('October and November: USD 100.00 each. December: USD 90.00. USD 290.00 in all.')
  await expect(story(page)).not.toContainText('300.00')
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
  await expect(page.locator('.story-scene')).toHaveCount(8)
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

test('011 AC-10: a phone drawing waits below the fold without playing, and moves only when it arrives', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'checked once, at a set size')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const parts = page.locator('.story-scene[data-scene="8"] .sv-p')
  const durations = () => parts.evaluateAll(nodes => [...new Set(nodes.map(node => getComputedStyle(node).transitionDuration))])
  // Going from the finished server drawing back to the waiting one is a reset: nothing fades off screen.
  await expect.poll(() => page.locator('.story-scene[data-scene="8"] .sv').getAttribute('data-scene')).toBe('7')
  expect(await durations()).toEqual(['0s'])
  await page.locator('.story-scene[data-scene="8"] .story-figure').scrollIntoViewIfNeeded()
  await expect(page.locator('.story-scene[data-scene="8"] .sv')).toHaveAttribute('data-scene', '8')
  expect(await durations()).not.toContain('0s')
})

test.describe('wide screen (880 px and up)', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'wide layout is checked once')
    await page.setViewportSize({ width: 1280, height: 800 })
    await signedOut(page)
    await page.goto('/')
    await hydrated(page)
  })

  test('011 AC-20: every scene but the focal one is at most half the viewport tall', async ({ page }) => {
    const heights = await scenes(page).evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height))
    expect(heights).toHaveLength(8)
    for (const [i, height] of heights.entries()) if (i !== 4) expect(height, `scene ${i + 1}`).toBeLessThanOrEqual(800 / 2 + 1)
    expect(heights[4], 'the focal scene is the longest').toBe(Math.max(...heights))
    const list = (await page.locator('.story-steps').boundingBox())!
    expect(list.height - heights[4], 'seven half-screen scenes, a quarter screen above and below, and the focal scene\'s margins').toBeLessThanOrEqual(800 * 4.2 + 2)
  })

  test('011 AC-10: one stage stays in view and shares its horizontal axis with the active text', async ({ page }) => {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      await reachScene(page, n)
      const box = (await stage(page).boundingBox())!
      const text = (await scenes(page).nth(n - 1).locator('.story-text').boundingBox())!
      expect(box.y, `stage top at scene ${n}`).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height, `stage bottom at scene ${n}`).toBeLessThanOrEqual(801)
      expect(Math.abs((box.y + box.height / 2) - (text.y + text.height / 2)), `centers at scene ${n}`).toBeLessThanOrEqual(2)
      // The per-scene figures are not shown beside the text: one stage, not nine drawings.
      await expect(figure(page, n)).toBeHidden()
    }
  })

  test('011 AC-22: text and drawing swap sides every scene; the slip changes side with them', async ({ page }) => {
    const mid = (await page.locator('.landing-story').boundingBox())!
    const centre = mid.x + mid.width / 2
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      await reachScene(page, n)
      const text = (await scenes(page).nth(n - 1).locator('.story-text').boundingBox())!
      const textCentre = text.x + text.width / 2
      const side = n % 2 === 1 ? 'left' : 'right'
      expect(side === 'left' ? textCentre < centre : textCentre > centre, `text of scene ${n} on the ${side}`).toBe(true)
    }
    await reachScene(page, 3)
    expect((await look(page, 'slip')).x, 'slip on the right while Emily writes it').toBeGreaterThan(centre)
    await reachScene(page, 4)
    expect((await look(page, 'slip')).x, 'slip on the left, by Margaret\'s phone').toBeLessThan(centre)
    await reachScene(page, 5)
    expect((await look(page, 'december')).x, 'the corrected slip on the right').toBeGreaterThan(centre)
    await reachScene(page, 6)
    expect((await look(page, 'slip')).x, 'slip filed with the others on the left').toBeLessThan(centre)
  })

  test('011 AC-10: the same slip travels from Emily to Margaret, into the stack, and folds into the certificate', async ({ page }) => {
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
    expect(five.x - four.x, 'travels back right, behind December').toBeGreaterThan(200)
    expect((await look(page, 'phone')).opacity).toBeLessThan(0.03)
    expect((await look(page, 'stack-slip')).opacity).toBeGreaterThan(0.97)
    await reachScene(page, 6)
    const six = await look(page, 'slip')
    expect(five.x - six.x, 'and left again, filed with the other months').toBeGreaterThan(200)
    expect(six.width, 'smaller').toBeLessThan(five.width * 0.8)
    await reachScene(page, 7)
    expect((await look(page, 'slip')).opacity, 'the stack has gone into the certificate').toBe(0)
    expect((await look(page, 'certificate')).opacity).toBeGreaterThan(0.97)
    // One element all the way: it was moved, not swapped for another picture.
    expect(await handle!.evaluate(node => node.isConnected && node.getAttribute('data-object'))).toBe('slip')
  })

  test('011 AC-10: scrolling back up reverses the story to exactly where it was', async ({ page }) => {
    await reachScene(page, 4)
    const before = await look(page, 'slip')
    await reachScene(page, 7)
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
      await expect(stage(page)).toHaveAttribute('data-scene', '8', { timeout: 1500 })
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

  test('011 AC-10: the months fill from the left in scene 6, and the certificate rises in scene 7', async ({ page }) => {
    await reachScene(page, 5)
    expect(await page.locator('.cs-root .cs-fill').first().evaluate(node => new DOMMatrix(getComputedStyle(node).transform).a)).toBeLessThan(0.03)
    await reachScene(page, 6)
    for (const fill of await page.locator('.cs-root .cs-fill').all()) {
      expect(await fill.evaluate(node => new DOMMatrix(getComputedStyle(node).transform).a)).toBeGreaterThan(0.97)
    }
    await reachScene(page, 7)
    await expect.poll(() => alpha(page.locator('.cs-root .cs-seal'))).toBeGreaterThan(0.97)
    await reachScene(page, 8)
    await expect.poll(() => alpha(page.locator('.cs-root .cs-footer'))).toBeGreaterThan(0.97)
    await expect(page.locator('.cs-root .cs-footer')).toHaveText('Not from the government or a bank')
  })

  test('011 AC-24: scene 5 acts out the correction rule, and scrolling back runs it back', async ({ page }) => {
    for (const [beat, state] of [[0.03, 'before'], [0.5, 'waiting'], [0.97, 'after'], [0.5, 'waiting'], [0.03, 'before']] as const) {
      await toBeat(page, beat)
      await expect(stage(page)).toHaveAttribute('data-scene', '5')
      await expect.poll(() => correction(page, '.cs-root'), { message: `beat ${beat}` }).toEqual(states[state])
    }
    await expect(scenes(page).nth(4)).toContainText('If either of them changes the amount, both confirm again. Until then, it doesn’t count.')
  })

  for (const [width, height] of [[1280, 800], [1440, 810], [1920, 1080]]) {
    test(`011 AC-26: each centered scene's drawing is big (${width}x${height})`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
        await reachScene(page, n)
        const size = await page.evaluate(() => {
          const boxes = [...document.querySelectorAll('.cs-root [data-object]')]
            .filter(node => Number(getComputedStyle(node).opacity) > 0.9).map(node => node.getBoundingClientRect())
          return {
            width: (Math.max(...boxes.map(b => b.right)) - Math.min(...boxes.map(b => b.left))) / window.innerWidth,
            height: (Math.max(...boxes.map(b => b.bottom)) - Math.min(...boxes.map(b => b.top))) / window.innerHeight,
          }
        })
        expect(size.width >= 0.4 || size.height >= 0.6, `scene ${n}: ${JSON.stringify(size)}`).toBe(true)
      }
    })
  }

  test('011 AC-28: Margaret presses the app\'s own confirm button, and the slip is signed after it answers', async ({ page }) => {
    await reachScene(page, 3)
    const phone = object(page, 'phone')
    await expect(phone.locator('.ph-camera')).toHaveCount(1)
    await expect(phone.locator('.pc-title')).toHaveText('Review payment')
    await expect(phone.locator('.pc-ask')).toHaveText('Confirm payment')
    expect(await alpha(phone.locator('.pc-done'))).toBeLessThan(0.03)
    await reachScene(page, 4)
    await expect.poll(() => alpha(phone.locator('.pc-done'))).toBeGreaterThan(0.97)
    await expect(phone.locator('.pc-done')).toHaveText('Payment confirmed.')
    expect(await alpha(phone.locator('.pc-touch')), 'the finger has left').toBeLessThan(0.03)
  })

  test('011 AC-29: the camera sees the certificate and the result slides up', async ({ page }) => {
    await reachScene(page, 7)
    const scan = object(page, 'scan')
    await expect(scan.locator('.ph-camera')).toHaveCount(1)
    await expect(scan.locator('.sc-paper .cs-qr')).toHaveCount(1)
    await expect(scan.locator('.sc-result')).toContainText('Matches the record')
    await expect(scan.locator('.sc-result')).toContainText(/USD\s290\.00/)
    await expect.poll(async () => {
      const screen = (await scan.locator('.ph-screen').boundingBox())!
      const result = (await scan.locator('.sc-result').boundingBox())!
      return result.y + result.height <= screen.y + screen.height + 12
    }).toBe(true)
  })

  test('011 AC-30: December enters the focal scene as solid paper', async ({ page }) => {
    await reachScene(page, 4)
    const from = await page.evaluate(() => window.scrollY)
    let seen = 0
    for (let y = from; y < from + 760; y += 40) {
      await page.evaluate(value => window.scrollTo(0, value), y)
      await settled(page)
      const slip = await object(page, 'december').evaluate(node => {
        const box = node.getBoundingClientRect()
        return { share: (window.innerHeight - box.top) / box.height, opacity: Number(getComputedStyle(node).opacity) }
      })
      if (slip.share < 0.25) continue
      seen++
      expect(slip.opacity, `y=${y}, ${slip.share.toFixed(2)} in view`).toBeGreaterThan(0.97)
    }
    expect(seen).toBeGreaterThan(5)
  })

  test('011 AC-12: the page does not shift while the story plays, and axe finds nothing', async ({ page }) => {
    await watchShifts(page)
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) await reachScene(page, n)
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
    await expect(figure(page, 7)).toHaveAttribute('data-scene', '6')
    await figure(page, 7).scrollIntoViewIfNeeded()
    await expect(figure(page, 7)).toHaveAttribute('data-scene', '7')
    await expect(figure(page, 7).locator('.sv-cert')).toHaveCSS('opacity', '1')
    // A scene skipped by a jump builds when the visitor reaches it.
    await expect(figure(page, 2)).toHaveAttribute('data-scene', '1')
    await figure(page, 2).scrollIntoViewIfNeeded()
    await expect(figure(page, 2)).toHaveAttribute('data-scene', '2')
  })

  test('011 AC-24: the focal scene is held while the scroll plays the correction, both ways', async ({ page }) => {
    for (const [beat, state] of [[0.03, 'before'], [0.5, 'waiting'], [0.97, 'after'], [0.5, 'waiting'], [0.03, 'before']] as const) {
      await toBeat(page, beat)
      await expect.poll(() => correction(page, '.sv-fix'), { message: `beat ${beat}` }).toEqual(states[state])
      // Text, slip and counter are all on screen for the whole of it.
      for (const part of ['h3', '.cs-december', '.cs-counter']) {
        await expect(scenes(page).nth(4).locator(part)).toBeInViewport({ ratio: 0.99 })
      }
    }
  })

  test('011 AC-28/29: on a phone the device hides nothing that matters', async ({ page }) => {
    for (const width of [360, 390, 600]) {
      await page.setViewportSize({ width, height: 844 })
      for (const n of [4, 7]) {
        await figure(page, n).scrollIntoViewIfNeeded()
        await expect(figure(page, n)).toHaveAttribute('data-scene', String(n))
      }
      await page.waitForTimeout(1800)
      const at = await page.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
        return {
          phone4: box('.sv-4 .cs-phone'), slip: box('.sv-4 .cs-slip'), button: box('.sv-4 .pc-button'), figure4: box('.sv-4'),
          phone7: box('.sv-7 .cs-phone'), total: box('.sv-7 .cs-total'), figure7: box('.sv-7'),
        }
      })
      expect(at.button.bottom, `${width}: the button is above the slip`).toBeLessThan(at.slip.top)
      expect(at.phone4.bottom, `${width}: the phone ends behind the slip`).toBeLessThan(at.slip.bottom)
      expect(at.phone7.top, `${width}: the phone is below the total`).toBeGreaterThanOrEqual(at.total.bottom - 1)
      expect(at.phone7.bottom, `${width}: the whole phone is drawn`).toBeLessThanOrEqual(at.figure7.bottom + 8)
    }
    await expect(figure(page, 4).locator('.pc-done')).toHaveCSS('opacity', '1')
    await expect(figure(page, 7).locator('.sc-result')).toContainText('Matches the record')
  })

  test('011 AC-12: no layout shift while the drawings arrive; no horizontal scroll from 360 to 1920 px; axe is clean', async ({ page }) => {
    await watchShifts(page)
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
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
    test(`011 AC-11: all eight scenes show finished and still, in order, at ${size.width} px`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'checked once, at set sizes')
      await page.setViewportSize(size)
      await page.goto('/')
      await expect(page.locator('.story-stage')).toBeHidden()
      for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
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
      // Scene 7 shows the certificate; scene 1 has none.
      await expect(figure(page, 7).locator('.sv-cert')).toHaveCSS('opacity', '1')
      await expect(figure(page, 1).locator('.sv-cert')).toHaveCount(0)
      // The correction stands finished: the old amount struck, the new one confirmed and counted once.
      await expect.poll(() => correction(page, '.sv-fix')).toEqual(states.after)
      // In reading order: each scene lies below the one before.
      const tops = await scenes(page).evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top + window.scrollY))
      expect([...tops].sort((a, b) => a - b)).toEqual(tops)
      await noHorizontalScroll(page)
    })
  }
})

// Evidence for the delivery. Run with STORY_SHOTS=1: frames and one full scroll, down and back up.
test.describe('evidence', () => {
  test.skip(!process.env.STORY_SHOTS, 'set STORY_SHOTS=1 to write the frames and the video')

  for (const [width, height] of [[1440, 810], [1280, 800], [390, 844]]) {
    for (const locale of ['en-US', 'es-CO']) {
      for (const motion of ['no-preference', 'reduce'] as const) {
        test(`frames ${width}x${height} ${locale} ${motion}`, async ({ browser }, info) => {
          test.skip(info.project.name !== 'desktop', 'one project takes them')
          test.setTimeout(90_000)
          mkdirSync(shots, { recursive: true })
          const context = await browser.newContext({ locale, viewport: { width, height }, reducedMotion: motion })
          const page = await context.newPage()
          await signedOut(page)
          await page.goto('/')
          await page.evaluate(() => document.fonts.ready)
          const wide = width >= 880 && motion !== 'reduce'
          if (motion !== 'reduce') await hydrated(page, wide)
          const name = `${shots}/${width}x${height}-${locale}${motion === 'reduce' ? '-reduced' : ''}`
          for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
            if (n === 5 && motion !== 'reduce') {
              for (const [i, beat] of [0, 0.18, 0.5, 0.97].entries()) {
                await toBeat(page, beat)
                await page.waitForTimeout(900)
                await page.screenshot({ path: `${name}-scene5-${i + 1}.png` })
              }
              continue
            }
            if (wide) await reachScene(page, n)
            else {
              await scenes(page).nth(n - 1).evaluate(node => window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY - 24))
              await page.waitForTimeout(1200)
            }
            await page.screenshot({ path: `${name}-scene${n}.png` })
          }
          await context.close()
        })
      }
    }
  }

  test('a scroll through the story at 1280x720 (video)', async ({ browser }, info) => {
    test.skip(info.project.name !== 'desktop', 'one project records it')
    test.setTimeout(120_000)
    const size = { width: 1280, height: 720 }
    const context = await browser.newContext({ viewport: size, recordVideo: { dir: join('test-results', 'story-video'), size } })
    const page = await context.newPage()
    await signedOut(page)
    await page.goto('/')
    await hydrated(page)
    const { start, end } = await page.locator('.story-steps').evaluate(node => {
      const box = node.getBoundingClientRect()
      return { start: box.top + window.scrollY - 500, end: box.bottom + window.scrollY - window.innerHeight }
    })
    // A steady glide, the way a person reads, then quickly back up to show that it reverses.
    const glide = (from: number, to: number, speed: number) => page.evaluate(([a, b, v]) => new Promise<void>(done => {
      const began = performance.now()
      const step = (now: number) => {
        const y = a + Math.sign(b - a) * Math.min(Math.abs(b - a), (now - began) * v / 1000)
        window.scrollTo(0, y)
        if (y === b) done()
        else requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }), [from, to, speed])
    await glide(start, end, 230)
    await page.waitForTimeout(800)
    await glide(end, start, 900)
    await page.waitForTimeout(400)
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
    const seal = (await page.locator('.cs-root .cs-seal').boundingBox())!
    const footer = (await page.locator('.cs-root .cs-footer').boundingBox())!
    expect(footer.y).toBeGreaterThanOrEqual(seal.y + seal.height)
    await context.close()
  })
}
