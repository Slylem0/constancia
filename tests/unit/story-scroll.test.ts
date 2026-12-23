import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { StoryScroll } from '../../src/components/story-scroll'
import { catalogs } from '../../src/i18n/catalogs'
import { DWELL, fitFrames, frameOffset, keyed, poseAt, sceneAt, scrollAt, type Stop, type Track } from '../../src/components/story/choreography'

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
const scenes = [1, 2, 3, 4, 5, 6, 7] as const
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

test('AC-8: seven scenes in order, each with a heading, in both languages', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const html = render(locale)
    const items = html.match(/<li class="story-scene"/g)
    expect(items, locale).toHaveLength(7)
    let at = -1
    for (const n of scenes) {
      const title = t[`landing.story.s${n}.title` as 'landing.story.s1.title']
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
    for (const n of scenes) {
      for (const part of ['title', 'body'] as const) {
        const value = catalogs[locale][`landing.story.s${n}.${part}` as 'landing.story.s1.title']
        for (const sentence of sentences(value)) {
          expect(words(sentence), `${locale} s${n}.${part}: ${sentence}`).toBeLessThanOrEqual(14)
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
  expect(en).toContain('COP 100,000')
  expect(en).toContain('October 14')
  expect(en).toContain('COP 300,000')
  expect(en).toContain('54.5%')
  const es = text(render('es-CO'))
  expect(es).toContain('$ 100.000')
  expect(es).toContain('14 de octubre')
  expect(es).toContain('54,5 %')
  for (const html of [render('en'), render('es-CO')]) {
    expect(html).toMatch(/href="https:\/\/www\.dane\.gov\.co\/files\/operaciones\/GEIH\/bol-GEIHEISS-jul-sep2026\.pdf#page=4"/)
  }
})

test('AC-10/11: the drawing is decorative, and every scene has its own figure for the stacked and static layouts', () => {
  const html = render('en')
  expect(html.match(/class="story-figure"/g)).toHaveLength(7)
  expect(html.match(/class="story-stage"/g)).toHaveLength(1)
  for (const wrapper of html.match(/<div class="(?:story-stage|story-figure)"[^>]*>/g) ?? []) {
    expect(wrapper).toContain('aria-hidden="true"')
  }
  // The server HTML shows each scene finished: what the visitor sees without scripts.
  const finals = [...html.matchAll(/<div class="story-figure"[^>]*><div class="sv"[^>]*--s:(\d)/g)].map(match => Number(match[1]))
  expect(finals).toEqual([1, 2, 3, 4, 5, 6, 7])
})

test('AC-8: scene 2 leaves a quiet note on the empty payslip field', () => {
  expect(text(render('en'))).toContain('Nothing to attach')
  expect(text(render('es-CO'))).toContain('Nada que adjuntar')
})

test('AC-13: the month totals have a text equivalent', () => {
  expect(text(render('en'))).toContain('October, November and December: COP 100,000 each, COP 300,000 in all.')
  expect(text(render('es-CO'))).toContain('Octubre, noviembre y diciembre: $ 100.000 cada mes, $ 300.000 en total.')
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

// Spec 011 AC-21/22 (rev. 8): the frames the wide stage places its drawings on.
const track: Track = { centers: [1000, 1400, 1800, 2200, 2600, 3000, 3440], min: 1000, max: 3440 }

test('AC-21: a scene number is whole when its text is centered, and held where the stage is not pinned', () => {
  expect(sceneAt(1000, track)).toBe(1)
  expect(sceneAt(1200, track)).toBeCloseTo(1.5)
  expect(sceneAt(3220, track)).toBeCloseTo(6.5)
  expect(sceneAt(0, track)).toBe(1)
  expect(sceneAt(9000, track)).toBe(7)
  for (const y of [1000, 1333, 2500, 3100]) expect(scrollAt(sceneAt(y, track), track)).toBeCloseTo(y)
})

test('AC-21: a frame parks while its text is centered and otherwise moves exactly with the page', () => {
  for (const scene of [3 - DWELL, 3, 3 + DWELL]) expect(frameOffset(3, scene, track)).toBeCloseTo(0)
  // 0.25 scene past the dwell is 100 px of scroll here: the frame has gone up by exactly that much.
  expect(frameOffset(3, 3 + DWELL + 0.25, track)).toBeCloseTo(-100)
  expect(frameOffset(4, 4 - DWELL - 0.25, track)).toBeCloseTo(100)
  // So the gap between a frame and the next scene's text never shrinks once the frame moves on.
  const gap = (scene: number) => (scrollAt(4, track) - scrollAt(scene, track)) - frameOffset(3, scene, track)
  expect(gap(3 + DWELL)).toBeCloseTo(gap(3.6))
  expect(gap(3.6)).toBeCloseTo(gap(3.95))
})

test('AC-21: each drawing is moved midway between its neighbouring texts, and shrunk when they leave too little room', () => {
  const compositions = Array.from({ length: 7 }, () => ({ cx: 600, cy: 360, half: 150 }))
  const texts = [100, 220, 100, 170, 130, 160, 300]
  const fits = fitFrames({ track, texts, viewport: 800, k: 1, compositions })
  // Scene 6 sits between a short text above and a tall one below: it moves up.
  expect(fits[5].shift).toBeLessThan(0)
  const room = (i: number) => ({
    above: (1 - DWELL) * (track.centers[i] - track.centers[i - 1]) - texts[i - 1] / 2,
    below: (1 - DWELL) * (track.centers[i + 1] - track.centers[i]) - texts[i + 1] / 2,
  })
  for (const i of [1, 2, 3, 4, 5]) {
    const half = 150 * fits[i].fit
    expect(fits[i].shift - half, `scene ${i + 1} clears the text above`).toBeGreaterThanOrEqual(-room(i).above)
    expect(fits[i].shift + half, `scene ${i + 1} clears the text below`).toBeLessThanOrEqual(room(i).below)
  }
  const tight = fitFrames({ track, texts: texts.map(() => 600), viewport: 800, k: 1, compositions })
  expect(tight[3].fit).toBeLessThan(1)
})

test('AC-22: an object eases from one stop to the next and keeps its pose outside them', () => {
  const placement = { track, k: 1, fits: Array.from({ length: 7 }, () => ({ shift: 0, fit: 1 })), compositions: Array.from({ length: 7 }, () => ({ cx: 600, cy: 360, half: 100 })) }
  const stops: Stop[] = [{ at: 3.15, frame: 3, x: 900, y: 360 }, { at: 3.85, frame: 4, x: 300, y: 360, scale: 0.5 }]
  expect(poseAt(stops, 3, 3, placement)).toMatchObject({ x: 900, y: 360, scale: 1 })
  expect(poseAt(stops, 4, 4, placement)).toMatchObject({ x: 300, y: 360, scale: 0.5 })
  expect(poseAt(stops, 3.5, 3.5, placement).x).toBeCloseTo(600)
  expect(keyed([[1, 0], [2, 1]], 1.5)).toBeCloseTo(0.5)
  expect(keyed([[1, 0], [2, 1]], 0)).toBe(0)
  expect(keyed([[1, 0], [2, 1]], 3)).toBe(1)
})
