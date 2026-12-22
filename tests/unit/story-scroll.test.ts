import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { StoryScroll } from '../../src/components/story-scroll'
import { catalogs } from '../../src/i18n/catalogs'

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
    const label = locale === 'en' ? 'Three-month illustration' : 'Ilustración de tres meses'
    const link = locale === 'en' ? 'Open a separate six-month sample' : 'Abrir otro ejemplo de seis meses'
    expect(text(last)).toContain(label)
    expect(last).toContain(`href="${demo}">${link}</a>`)
    expect(last.indexOf('href="/demo"')).toBeGreaterThan(-1)
    expect(last.indexOf('href="/demo"')).toBeLessThan(last.indexOf(link))
    expect(last.indexOf(link)).toBeLessThan(last.indexOf('href="/sign-in"'))
    const periods = locale === 'en' ? /three months.*separate.*six months/i : /tres meses.*otro ejemplo.*seis meses/i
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
