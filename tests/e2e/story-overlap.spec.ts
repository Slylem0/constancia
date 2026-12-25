import { expect, test, type Page } from '@playwright/test'

// Spec 011 AC-21, AC-22 and AC-26: at every scroll position, at every width, no story text touches a
// drawing, no two drawings are drawn over each other, every drawing stays inside the window, and on a
// wide screen the drawing changes side scene by scene.

async function signedOut(page: Page) {
  await page.route(/\/(auth|rest)\//, route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)
    const body = name === 'methods' ? { magicLink: false, emailOtp: true, social: [] } : null
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
}

const stage = (page: Page) => page.locator('.cs-root')
const scenes = (page: Page) => page.locator('.story-scene')

type Box = { left: number; top: number; right: number; bottom: number }
type Frame = {
  y: number
  texts: (Box & { label: string })[]
  visuals: (Box & { label: string; visual: string; opacity: number })[]
  width: number
}

// Everything visible at this scroll position: each piece of story text, and each drawn object with the
// drawing (`data-visual`) it belongs to and how opaque it is.
function measure(page: Page): Promise<Frame> {
  return page.evaluate(() => {
    const box = (node: Element) => {
      const r = node.getBoundingClientRect()
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    }
    const onScreen = (b: { top: number; bottom: number; left: number; right: number }) =>
      b.bottom > 0 && b.top < window.innerHeight && b.right > b.left && b.bottom > b.top
    const texts = [...document.querySelectorAll('.story-text > :not(.sr-only)')]
      .map(node => ({ ...box(node), label: `${node.closest('.story-scene')?.getAttribute('data-scene')}:${node.tagName}` }))
      .filter(onScreen)
    const wide = getComputedStyle(document.querySelector('.story-stage')!).display !== 'none'
    const nodes = wide
      ? [...document.querySelectorAll('.cs-root [data-object], .cs-root .cs-stamp')]
      : [...document.querySelectorAll('.story-figure')]
    const visuals = nodes.map(node => {
      let opacity = 1
      for (let at: Element | null = node; at && at !== document.body; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity)
      const label = wide ? node.getAttribute('data-object') ?? 'stamp' : `figure ${node.closest('.story-scene')?.getAttribute('data-scene')}`
      const visual = wide ? node.closest('[data-visual]')?.getAttribute('data-visual') ?? label : label
      return { ...box(node), label, visual, opacity }
    }).filter(v => v.opacity > 0.05 && onScreen(v))
    return { y: window.scrollY, texts, visuals, width: document.documentElement.clientWidth }
  })
}

const overlap = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1

function problems(frame: Frame) {
  const found: string[] = []
  for (const v of frame.visuals) {
    for (const t of frame.texts) if (overlap(v, t)) found.push(`text ${t.label} under ${v.label} (${v.opacity.toFixed(2)})`)
    if (v.left < -0.5 || v.right > frame.width + 0.5) found.push(`${v.label} outside the window (${Math.round(v.left)}..${Math.round(v.right)})`)
  }
  for (const [i, a] of frame.visuals.entries()) {
    for (const b of frame.visuals.slice(i + 1)) {
      if (a.visual !== b.visual && overlap(a, b)) found.push(`${a.label} (${a.opacity.toFixed(2)}) over ${b.label} (${b.opacity.toFixed(2)})`)
    }
  }
  return found.map(problem => `y=${frame.y}: ${problem}`)
}

// The wide stage follows the scroll through a spring; measure once it has come to rest.
async function settled(page: Page) {
  if (!(await stage(page).count())) return
  await expect.poll(async () => {
    const first = await stage(page).getAttribute('data-at')
    await page.waitForTimeout(90)
    return first === await stage(page).getAttribute('data-at')
  }, { timeout: 10_000, intervals: [0] }).toBe(true)
}

async function sweep(page: Page, always: boolean, step = 40) {
  const { start, end } = await page.locator('.story-steps').evaluate(node => {
    const r = node.getBoundingClientRect()
    return { start: Math.max(0, r.top + window.scrollY - window.innerHeight), end: r.bottom + window.scrollY }
  })
  // Between the first and the last centered text the stage is pinned: there is always a text and a drawing (AC-26).
  const [first, last] = await page.locator('.story-text').evaluateAll(nodes => [nodes[0], nodes[nodes.length - 1]].map(node => {
    const r = node.getBoundingClientRect()
    return r.top + window.scrollY + r.height / 2 - window.innerHeight / 2
  }))
  const found: string[] = []
  for (let y = start; y <= end; y += step) {
    await page.evaluate(value => window.scrollTo(0, value), y)
    await settled(page)
    const frame = await measure(page)
    found.push(...problems(frame))
    if (always && y >= first && y <= last) {
      if (!frame.texts.length) found.push(`y=${y}: no text`)
      if (!frame.visuals.some(v => v.opacity > 0.5)) found.push(`y=${y}: no drawing`)
    }
  }
  return found
}

const sizes = [
  { width: 1280, height: 900, locale: 'en-US', wide: true },
  { width: 1568, height: 773, locale: 'es-CO', wide: true },
  { width: 1568, height: 773, locale: 'en-US', wide: true },
  { width: 1366, height: 657, locale: 'es-CO', wide: true },
  { width: 960, height: 600, locale: 'es-CO', wide: true },
  { width: 390, height: 844, locale: 'es-CO', wide: false },
]

for (const size of sizes) {
  test(`011 AC-21: no text under a drawing and no drawing over another, at every scroll step (${size.width}x${size.height}, ${size.locale})`, async ({ browser }, info) => {
    test.skip(info.project.name !== 'desktop', 'checked once, at set sizes')
    test.setTimeout(240_000)
    const context = await browser.newContext({ locale: size.locale, viewport: { width: size.width, height: size.height } })
    const page = await context.newPage()
    await signedOut(page)
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    if (size.wide) await expect(stage(page)).toBeAttached()
    const found = await sweep(page, size.wide)
    expect(found, found.slice(0, 25).join('\n')).toEqual([])
    await context.close()
  })
}

test('011 AC-22: on a wide screen the text and the drawing swap sides every scene', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'wide layout is checked once')
  await page.setViewportSize({ width: 1280, height: 900 })
  await signedOut(page)
  await page.goto('/')
  await expect(stage(page)).toBeAttached()
  const centre = await page.locator('.landing-story').evaluate(node => {
    const r = node.getBoundingClientRect()
    return r.left + r.width / 2
  })
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
    await scenes(page).nth(n - 1).locator('.story-text').evaluate(node => {
      const r = node.getBoundingClientRect()
      window.scrollTo(0, r.top + window.scrollY + r.height / 2 - window.innerHeight / 2)
    })
    await expect(stage(page)).toHaveAttribute('data-scene', String(n))
    await settled(page)
    const frame = await measure(page)
    const text = frame.texts.filter(t => t.label.startsWith(`${n}:`))
    const textCentre = (Math.min(...text.map(t => t.left)) + Math.max(...text.map(t => t.right))) / 2
    const shown = frame.visuals.filter(v => v.opacity > 0.9)
    expect(shown.length, `scene ${n} shows a drawing`).toBeGreaterThan(0)
    const left = Math.min(...shown.map(v => v.left))
    const right = Math.max(...shown.map(v => v.right))
    const textSide = n % 2 === 1 ? 'left' : 'right'
    expect(textSide === 'left' ? textCentre < centre : textCentre > centre, `scene ${n} text on the ${textSide}`).toBe(true)
    if (textSide === 'left') expect(left, `scene ${n} drawing on the right`).toBeGreaterThan(Math.max(...text.map(t => t.right)))
    else expect(right, `scene ${n} drawing on the left`).toBeLessThan(Math.min(...text.map(t => t.left)))
  }
})

// Evidence for review: a frame every ~120 px of scroll, and a video of one full scroll. Run with
// STORY_SHOTS=1; it writes into test-results/story-motion/.
test.describe('frames', () => {
  test.skip(!process.env.STORY_SHOTS, 'set STORY_SHOTS=1 to write the frame sequence and the video')
  const out = 'test-results/story-motion'

  for (const size of [
    { width: 1568, height: 773, locale: 'es-CO' },
    { width: 1568, height: 773, locale: 'en-US' },
    { width: 390, height: 844, locale: 'es-CO' },
  ]) {
    test(`frame sequence ${size.width}x${size.height} ${size.locale}`, async ({ browser }, info) => {
      test.skip(info.project.name !== 'desktop', 'one project takes them')
      test.setTimeout(300_000)
      const context = await browser.newContext({ locale: size.locale, viewport: { width: size.width, height: size.height } })
      const page = await context.newPage()
      await signedOut(page)
      await page.goto('/')
      await page.evaluate(() => document.fonts.ready)
      const wide = size.width >= 880
      if (wide) await expect(stage(page)).toBeAttached()
      const { start, end } = await page.locator('.story-steps').evaluate(node => {
        const r = node.getBoundingClientRect()
        return { start: Math.max(0, r.top + window.scrollY - window.innerHeight / 2), end: r.bottom + window.scrollY - window.innerHeight / 2 }
      })
      let i = 0
      for (let y = start; y <= end; y += 120) {
        await page.evaluate(value => window.scrollTo(0, value), y)
        if (wide) await settled(page)
        else await page.waitForTimeout(700)
        await page.screenshot({ path: `${out}/${size.width}-${size.locale}/${String(i++).padStart(3, '0')}-y${Math.round(y)}.png` })
      }
      await context.close()
    })
  }

  test('video of a full scroll at 1568x773', async ({ browser }, info) => {
    test.skip(info.project.name !== 'desktop', 'one project records it')
    test.setTimeout(300_000)
    const size = { width: 1568, height: 773 }
    const context = await browser.newContext({ locale: 'es-CO', viewport: size, recordVideo: { dir: `${out}/video`, size } })
    const page = await context.newPage()
    await signedOut(page)
    await page.goto('/')
    await expect(stage(page)).toBeAttached()
    const { start, end } = await page.locator('.story-steps').evaluate(node => {
      const r = node.getBoundingClientRect()
      return { start: r.top + window.scrollY - window.innerHeight / 2, end: r.bottom + window.scrollY - window.innerHeight / 2 }
    })
    // A steady glide, about 400 px a second, the way a person reads.
    for (let y = start; y <= end; y += 7) {
      await page.evaluate(value => window.scrollTo(0, value), y)
      await page.waitForTimeout(16)
    }
    await page.waitForTimeout(800)
    await context.close()
  })
})
