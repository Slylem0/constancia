import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { StoryScroll } from '../../src/components/story-scroll'
import { catalogs } from '../../src/i18n/catalogs'
import { correction } from '../../src/components/story/paper'
import { beatAt, DWELL, fitFrames, frameOffset, keyed, poseAt, sceneAt, scrollAt, type Stop, type Track } from '../../src/components/story/choreography'

// Spec 011 AC-8 to AC-14: the scroll story below the hero.
const locales = ['en', 'es-CO'] as const
type Locale = (typeof locales)[number]
const demo = 'https://constancia.example/v#t=demo-token'
const render = (locale: Locale, demoUrl = demo) =>
  renderToStaticMarkup(createElement(StoryScroll, { t: catalogs[locale], locale, demoUrl }))
const decode = (html: string) => html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')
const text = (html: string) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ')
const storyEntries = (locale: Locale) =>
  Object.entries(catalogs[locale]).filter(([key]) => key.startsWith('landing.story.'))
const scenes = [1, 2, 3, 4, 5, 6, 7, 8] as const
// The strings of each scene. Scene 5 is the correction (AC-24); the scenes after it kept their names.
const names = ['s1', 's2', 's3', 's4', 'fix', 's5', 's6', 's7'] as const
const scene = (html: string, n: number) => html.split('<li class="story-scene"')[n]
const sentences = (value: string) => value.split(/(?<=[.?!])\s+/).filter(Boolean)
const words = (value: string) => value.trim().split(/\s+/).length

test('AC-9: both catalogs carry the same story keys, all translated', () => {
  const en = storyEntries('en').map(([key]) => key)
  expect(en.length).toBeGreaterThan(20)
  expect(storyEntries('es-CO').map(([key]) => key)).toEqual(en)
  for (const [key, value] of storyEntries('es-CO')) {
    expect(value, key).not.toBe(catalogs.en[key as keyof typeof catalogs.en])
  }
})

test('AC-8: eight scenes in order, each with a heading, in both languages', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const html = render(locale)
    const items = html.match(/<li class="story-scene"/g)
    expect(items, locale).toHaveLength(8)
    let at = -1
    for (const n of scenes) {
      const title = t[`landing.story.${names[n - 1]}.title` as 'landing.story.s1.title']
      const found = decode(html).indexOf(`<h3>${title}</h3>`)
      expect(found, `${locale} scene ${n}`).toBeGreaterThan(at)
      at = found
    }
    expect(html).toContain('<ol')
    expect(text(html)).toContain(t['landing.story.title'])
    expect(text(html)).toContain(t['landing.story.note'])
  }
})

test('AC-8: each scene sentence is short (14 words or fewer)', () => {
  for (const locale of locales) {
    for (const name of names) {
      for (const part of ['title', name === 'fix' ? 'rule' : 'body'] as const) {
        const value = catalogs[locale][`landing.story.${name}.${part}` as 'landing.story.s1.title']
        for (const sentence of sentences(value)) {
          expect(words(sentence), `${locale} ${name}.${part}: ${sentence}`).toBeLessThanOrEqual(14)
        }
      }
    }
  }
})

test('AC-9: plain voice, no marketing words, no emoji, no em dashes', () => {
  const banned = /seamless|empower|revolution|leverage|robust|ingresos verificados|verified income|sin fricci|potenci/i
  for (const locale of locales) {
    for (const [key, value] of storyEntries(locale)) {
      expect(value, `${locale} ${key}`).not.toMatch(banned)
      expect(value, `${locale} ${key}`).not.toMatch(/\p{Extended_Pictographic}|—/u)
    }
  }
})

test('AC-9: the story uses the sample certificate\'s amount and date, and the DANE figure with its source', () => {
  const en = text(render('en'))
  expect(en).toContain('USD 100.00')
  expect(en).toContain('October 14')
  expect(en).toContain('USD 290.00')
  expect(en).not.toContain('USD 300.00')
  expect(en).toContain('54.5%')
  const es = text(render('es-CO'))
  expect(es).toContain('$ 100.000')
  expect(es).toContain('$ 290.000')
  expect(es).not.toContain('$ 300.000')
  expect(es).toContain('14 de octubre')
  expect(es).toContain('54,5 %')
  for (const html of [render('en'), render('es-CO')]) {
    expect(html).toMatch(/href="https:\/\/www\.dane\.gov\.co\/files\/operaciones\/GEIH\/bol-GEIHEISS-jul-sep2026\.pdf#page=4"/)
  }
})

test('AC-10/11: the drawing is decorative, and every scene has its own figure for the stacked and static layouts', () => {
  const html = render('en')
  expect(html.match(/class="story-figure"/g)).toHaveLength(8)
  expect(html.match(/class="story-stage"/g)).toHaveLength(1)
  for (const wrapper of html.match(/<div class="(?:story-stage|story-figure)"[^>]*>/g) ?? []) {
    expect(wrapper).toContain('aria-hidden="true"')
  }
  // The server HTML shows each scene finished: what the visitor sees without scripts.
  const finals = [...html.matchAll(/<div class="story-figure"[^>]*><div class="sv(?: [^"]*)?"[^>]*--s:(\d)/g)].map(match => Number(match[1]))
  expect(finals).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
})

test('AC-8: scene 2 leaves a quiet note on the empty payslip field', () => {
  expect(text(render('en'))).toContain('Nothing to attach')
  expect(text(render('es-CO'))).toContain('Nada que adjuntar')
})

test('AC-13: the month totals have a text equivalent', () => {
  expect(text(render('en'))).toContain('October and November: USD 100.00 each. December: USD 90.00. USD 290.00 in all.')
  expect(text(render('es-CO'))).toContain('Octubre y noviembre: $ 100.000 cada mes. Diciembre: $ 90.000. $ 290.000 en total.')
})

test('AC-24: scene 5 acts out the rule with December, and the rule is told there and not in scene 4', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const html = render(locale)
    const five = text(scene(html, 5))
    expect(five).toContain(t['landing.story.fix.rule'])
    expect(text(html).split(t['landing.story.fix.rule']), 'the rule is told once').toHaveLength(2)
    expect(text(scene(html, 4))).not.toContain(t['landing.story.fix.rule'])
    // Finished: the old amount is still there to read, next to the new one, and December counts once.
    const [old, now, none] = locale === 'en' ? ['USD 100.00', 'USD 90.00', 'USD 0.00'] : ['$ 100.000', '$ 90.000', '$ 0']
    for (const amount of [old, now, none]) expect(five).toContain(amount)
    // The same facts in words, outside the decorative drawing.
    const words = text(scene(html, 5).split('class="story-figure"')[0])
    for (const amount of [old, now, none]) expect(words).toContain(amount)
  }
})

test('AC-24: the correction runs in order: strike, withdraw, count 0, confirm again, copy back, count 90,000', () => {
  const at = (beat: number) => Object.fromEntries(Object.entries(correction).map(([name, keys]) => [name, keyed(keys, beat)]))
  // Starts confirmed at the old amount.
  expect(at(0)).toEqual({ amount: 1, strike: 0, next: 0, marisol: 1, luz: 1, copy: 1, edge: 0, declared: 0, confirmed: 1, count: 0 })
  // Waiting: struck, new amount written, only Margaret stands by it, no copy, dashed edge, counts nothing.
  expect(at(0.5)).toEqual({ amount: 1, strike: 1, next: 1, marisol: 0, luz: 1, copy: 0, edge: 1, declared: 1, confirmed: 0, count: 1 })
  // Ends confirmed at the new amount. The old one stays struck.
  expect(at(1)).toEqual({ amount: 1, strike: 1, next: 1, marisol: 1, luz: 1, copy: 1, edge: 0, declared: 0, confirmed: 1, count: 2 })
  for (let beat = 0; beat <= 1; beat += 0.01) {
    const now = at(beat)
    if (now.copy > 0 && beat > 0.5) expect(now.marisol, `beat ${beat}: no copy before Emily confirms`).toBe(1)
    if (now.count > 1) expect(now.marisol, `beat ${beat}: nothing counts before Emily confirms`).toBe(1)
    expect(now.declared * now.confirmed, `beat ${beat}: one state at a time`).toBe(0)
  }
})

test('AC-25: no disputed payment is left in the story', () => {
  for (const locale of locales) {
    expect(Object.keys(catalogs[locale]).filter(key => /^landing\.story\.v\.(disputed|notCounted)$/.test(key))).toEqual([])
    expect(text(render(locale))).not.toMatch(/disputed?|desacuerdo/i)
  }
})

test('AC-14: the last scene offers the sample certificate and sign-in; without a sample URL, keep the tour and sign-in', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const last = render(locale).split('<li class="story-scene"').at(-1)!
    expect(text(last)).toContain(t['landing.story.s7.title'])
    expect(last).toContain(`href="${demo}"`)
    const label = locale === 'en' ? 'Illustration · October–December' : 'Ilustración · octubre–diciembre'
    const link = locale === 'en' ? 'Open the June–November sample' : 'Abrir la muestra de junio a noviembre'
    expect(text(last)).toContain(label)
    expect(last).toContain(`href="${demo}">${link}</a>`)
    expect(last.indexOf('href="/demo"')).toBeGreaterThan(-1)
    expect(last.indexOf('href="/demo"')).toBeLessThan(last.indexOf(link))
    expect(last.indexOf(link)).toBeLessThan(last.indexOf('href="/sign-in"'))
    const periods = locale === 'en' ? /three months.*separate sample.*six months/i : /tres meses.*otro ejemplo de seis meses/i
    expect(text(last)).toMatch(periods)
    expect(last).toContain('href="/sign-in"')
    expect(text(last)).toContain(t['landing.signIn'])
    const bare = render(locale, '').split('<li class="story-scene"').at(-1)!
    expect(text(bare)).toContain(label)
    expect(bare).not.toContain(link)
    expect(bare).toContain('href="/demo"')
    expect(text(bare)).not.toMatch(periods)
    expect(bare).not.toContain(t['landing.sample'])
    expect(bare).toContain('href="/sign-in"')
  }
})

// Spec 011 AC-21/22 (rev. 8): the frames the wide stage places its drawings on. Scene 5 is held for
// 1000 px of scroll while the correction plays (AC-24).
const track: Track = { centers: [1000, 1400, 1800, 2200, 2800, 4400, 4800, 5240], min: 1000, max: 5240, hold: { scene: 5, length: 1000 } }

test('AC-21: a scene number is whole when its text is centered, and held where the stage is not pinned', () => {
  expect(sceneAt(1000, track)).toBe(1)
  expect(sceneAt(1200, track)).toBeCloseTo(1.5)
  expect(sceneAt(5020, track)).toBeCloseTo(7.5)
  expect(sceneAt(0, track)).toBe(1)
  expect(sceneAt(9000, track)).toBe(8)
  for (const y of [1000, 1333, 2500, 4100, 5000]) expect(scrollAt(sceneAt(y, track), track)).toBeCloseTo(y)
})

test('AC-24: scene 5 holds while its beats run from 0 to 1, and scrolling back runs them back', () => {
  for (const y of [2800, 3300, 3800]) expect(sceneAt(y, track)).toBe(5)
  expect(sceneAt(4100, track)).toBeCloseTo(5.5)
  expect([2000, 2800, 3300, 3800, 5000].map(y => beatAt(y, track))).toEqual([0, 0, 0.5, 1, 1])
})

test('AC-21: a frame parks while its text is centered and otherwise moves exactly with the page', () => {
  for (const y of [1800 - DWELL * 400, 1800, 1800 + DWELL * 400]) expect(frameOffset(3, y, track)).toBeCloseTo(0)
  // 100 px of scroll past the dwell: the frame has gone up by exactly that much.
  expect(frameOffset(3, 1800 + DWELL * 400 + 100, track)).toBeCloseTo(-100)
  expect(frameOffset(4, 2200 - DWELL * 400 - 100, track)).toBeCloseTo(100)
  // The held frame stays put for the whole hold, then leaves with the page.
  for (const y of [2800, 3300, 3800]) expect(frameOffset(5, y, track)).toBeCloseTo(0)
  expect(frameOffset(5, 3900, track)).toBeCloseTo(-100)
  expect(frameOffset(5, 2700, track)).toBeCloseTo(100)
  // So the gap between a frame and the next scene's text never shrinks once the frame moves on.
  const gap = (y: number) => (track.centers[3] - y) - frameOffset(3, y, track)
  expect(gap(1800 + DWELL * 400)).toBeCloseTo(gap(2040))
  expect(gap(2040)).toBeCloseTo(gap(2180))
})

test('AC-21: each drawing clears its neighbouring texts: it stays on the axis, moves only if it must, then shrinks', () => {
  const compositions = Array.from({ length: 8 }, () => ({ cx: 600, cy: 360, half: 200 }))
  const texts = [100, 220, 100, 170, 260, 160, 130, 300]
  const fits = fitFrames({ track, texts, viewport: 800, k: 1, compositions })
  // Scene 7 sits between a short text above and a tall one below: it moves up.
  expect(fits[6].shift).toBeLessThan(0)
  // Scene 5 has room on both sides: it stays centered on its text, full size.
  expect(fits[4]).toEqual({ shift: 0, fit: 1 })
  const end = (i: number) => track.centers[i] + (i === 4 ? 1000 : 0)
  for (const i of [1, 2, 3, 4, 5, 6]) {
    const dwell = i === 4 ? 0 : DWELL
    const above = (1 - dwell) * (track.centers[i] - end(i - 1)) - texts[i - 1] / 2
    const below = (1 - dwell) * (track.centers[i + 1] - end(i)) - texts[i + 1] / 2
    const half = 200 * fits[i].fit
    expect(fits[i].shift - half, `scene ${i + 1} clears the text above`).toBeGreaterThanOrEqual(-above)
    expect(fits[i].shift + half, `scene ${i + 1} clears the text below`).toBeLessThanOrEqual(below)
  }
  const tight = fitFrames({ track, texts: texts.map(() => 600), viewport: 800, k: 1, compositions })
  expect(tight[2].fit).toBeLessThan(1)
})

test('AC-22: an object eases from one stop to the next and keeps its pose outside them', () => {
  const placement = { track, k: 1, fits: Array.from({ length: 8 }, () => ({ shift: 0, fit: 1 })), compositions: Array.from({ length: 8 }, () => ({ cx: 600, cy: 360, half: 100 })) }
  const stops: Stop[] = [{ at: 3.15, frame: 3, x: 900, y: 360 }, { at: 3.85, frame: 4, x: 300, y: 360, scale: 0.5 }]
  expect(poseAt(stops, 1800, 3, placement)).toMatchObject({ x: 900, y: 360, scale: 1 })
  expect(poseAt(stops, 2200, 4, placement)).toMatchObject({ x: 300, y: 360, scale: 0.5 })
  expect(poseAt(stops, 2000, 3.5, placement).x).toBeCloseTo(600)
  expect(keyed([[1, 0], [2, 1]], 1.5)).toBeCloseTo(0.5)
  expect(keyed([[1, 0], [2, 1]], 0)).toBe(0)
  expect(keyed([[1, 0], [2, 1]], 3)).toBe(1)
})

test.each(locales)('AC-18 the small phone uses first names for both signers in %s', locale => {
  const phone = scene(render(locale), 4).split('class="pc-signers">')[1].split('<span class="pc-actions"')[0]
  expect(text(phone).trim()).toBe(locale === 'en' ? 'Emily Margaret' : 'Mariana Laura')
})
