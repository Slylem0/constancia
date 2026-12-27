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
    // The three steps: the hero drawing (record, confirm, share) and story scenes 3, 4 and 7 (AC-8).
    for (const key of ['landing.title', 'landing.lede', 'landing.hero.step1', 'landing.hero.step2', 'landing.hero.step3',
      'landing.story.s3.title', 'landing.story.s4.title', 'landing.story.s6.title', 'landing.sample', 'landing.signIn'] as const) {
      expect(text(html), key).toContain(t[key])
    }
    expect(html.match(/<li class="story-scene"/g)).toHaveLength(8)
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

test('011 AC-7/18: the hero shows USD 100.00 and names the story\'s made-up people, with a visible tag', () => {
  for (const [locale, amount] of [['en', 'USD 100.00'], ['es-CO', '$ 100.000']] as const) {
    const t = catalogs[locale]
    const rendered = text(render(locale, demo)).replace(/\u00a0/g, ' ')
    expect(rendered).toContain(amount)
    const hero = rendered.slice(0, rendered.indexOf(t['landing.story.title']))
    expect(hero).toContain(t['landing.example.status'])
    expect(hero).toContain(t['landing.hero.example'])
    expect(t['landing.example.status']).toContain(locale === 'en' ? 'Emily Carter' : 'Mariana Torres')
    expect(t['landing.example.status']).toContain(locale === 'en' ? 'Margaret Collins' : 'Laura Restrepo')
    expect(hero).not.toMatch(/Demo Worker|Demo household/)
    expect(rendered).toContain(t['landing.story.note'])
  }
})

test('011 AC-7: the share image alt text names the page\'s amount, USD 100.00', () => {
  expect(catalogs.en['meta.imageAlt']).toContain('USD 100.00')
  expect(catalogs['es-CO']['meta.imageAlt']).toContain('$ 100.000')
})

test('011 AC-16: the hero states the correction rule before the first action, and the correction scene repeats it once', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const html = render(locale, demo)
    const rule = text(html).indexOf(t['landing.rule.text'])
    expect(rule, locale).toBeGreaterThan(-1)
    expect(rule).toBeLessThan(text(html).indexOf(t['landing.demo']))
    const correction = html.slice(html.indexOf('data-scene="5"'), html.indexOf('data-scene="6"'))
    expect(text(correction)).toContain(t['landing.story.fix.rule'])
  }
  expect(catalogs.en['landing.rule.text']).toMatch(/changes the amount/)
  expect(catalogs.en['landing.rule.text']).toMatch(/confirm again/)
  expect(catalogs.en['landing.rule.text']).toMatch(/doesn.t count/)
})

test('011 AC-17: the value proposition is the only h1', () => {
  for (const locale of locales) {
    const html = render(locale, demo)
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
    expect(html).toMatch(new RegExp(`<h1[^>]*>${catalogs[locale]['landing.title'].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</h1>`))
  }
})

test('011 AC-19: the footer links to the privacy notice and the MIT source code', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const html = render(locale, demo)
    const footer = html.slice(html.indexOf('<footer'))
    expect(footer).toContain('href="https://github.com/Slylem0/constancia"')
    expect(text(footer)).toContain(t['landing.footer.source'])
    expect(t['landing.footer.source']).toContain('MIT')
    expect(footer).toContain(`href="/privacy?lang=${locale}"`)
  }
})

test.each(locales)('%s sample copy uses current names without honorifics', locale => {
  for (const [key, value] of Object.entries(catalogs[locale])) {
    expect(value, key).not.toMatch(/\b(?:doña\b|don\s+\p{L}|sra\.|mrs\.|marisol\b|luz\b)/iu)
  }
})
