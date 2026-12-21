import { readdirSync, readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Landing } from '../../src/components/landing'
import { catalogs } from '../../src/i18n/catalogs'
import forbiddenTerms from '../../src/lib/verifier/forbidden-terms.json'

const locales = ['en', 'es-CO'] as const
const demo = 'https://constancia.example/v#t=demo-token'
const render = (locale: (typeof locales)[number], demoUrl: string) =>
  renderToStaticMarkup(createElement(Landing, { t: catalogs[locale], locale, demoUrl }))
const landingEntries = (locale: (typeof locales)[number]) =>
  Object.entries(catalogs[locale]).filter(([key]) => key.startsWith('landing.'))
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&')

test('011 AC-1: both catalogs carry the same landing keys, all translated', () => {
  const en = landingEntries('en').map(([key]) => key)
  expect(en.length).toBeGreaterThan(10)
  expect(landingEntries('es-CO').map(([key]) => key)).toEqual(en)
  for (const [key, value] of landingEntries('es-CO')) {
    expect(value, key).not.toBe('')
    if (!key.startsWith('landing.example.') && key !== 'landing.sample') {
      expect(value, key).not.toBe(catalogs.en[key as keyof typeof catalogs.en])
    }
  }
})

test('011 AC-1: the landing shows the statement, the three steps and both actions in each language, and links to /sign-in', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const html = render(locale, demo)
    // The three steps: the hero drawing (record, confirm, share) and story scenes 3, 4 and 6 (AC-8).
    for (const key of ['landing.title', 'landing.lede', 'landing.hero.step1', 'landing.hero.step2', 'landing.hero.step3',
      'landing.story.s3.title', 'landing.story.s4.title', 'landing.story.s6.title', 'landing.sample', 'landing.signIn'] as const) {
      expect(text(html), key).toContain(t[key])
    }
    expect(html.match(/<li class="story-scene"/g)).toHaveLength(7)
    expect(html).toContain('href="/sign-in"')
  }
})

test('011 AC-2: the sample button opens the configured demo URL and is hidden when it is empty', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    expect(render(locale, demo)).toContain(`href="${demo}"`)
    const empty = render(locale, '')
    expect(empty).not.toContain(t['landing.sample'])
    expect(empty).not.toContain(t['landing.sampleNote'])
    expect(empty).toContain('href="/sign-in"')
  }
})

test('011 AC-6: landing copy passes the legal vocabulary list in both languages', () => {
  for (const locale of locales) {
    const rendered = text(render(locale, demo))
    const sources: [string, string][] = [...landingEntries(locale), ['rendered landing', rendered]]
    for (const [key, value] of sources) {
      for (const term of forbiddenTerms[locale]) {
        const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        expect(value, `${key}: ${term}`).not.toMatch(new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, 'iu'))
      }
      // risks.md §2: no "verified income" in any form, and no claim of proving income.
      expect(value, key).not.toMatch(/verified|proof of income|income proof|verificad[oa]s? |comprobante de ingresos/iu)
    }
  }
})

test('judge-polish: the landing example uses the demo certificate\'s synthetic names and amount', () => {
  const seeds = readdirSync('migrations').map(file => readFileSync(`migrations/${file}`, 'utf8')).join('\n')
  for (const name of ['Demo Worker', 'Demo household Luz']) expect(seeds, name).toContain(name)
  for (const [locale, amount] of [['en', 'COP 100,000'], ['es-CO', '$ 100.000']] as const) {
    const rendered = text(render(locale, demo)).replace(/\u00a0/g, ' ')
    expect(rendered).toContain(amount)
    expect(catalogs[locale]['landing.example.paidBy']).toContain('Demo household Luz')
    expect(catalogs[locale]['landing.example.status']).toContain('Demo Worker')
    expect(catalogs[locale]['landing.example.status']).toContain('Demo household Luz')
    // The hero uses the demo certificate's names; the story below it is a labelled made-up example.
    const hero = rendered.slice(0, rendered.indexOf(catalogs[locale]['landing.story.title']))
    expect(hero).not.toMatch(/Marisol|Doña Luz|doña Luz/)
    expect(rendered).toContain(catalogs[locale]['landing.story.note'])
  }
})
