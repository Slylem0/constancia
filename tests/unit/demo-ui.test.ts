import { readdirSync, readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { DemoTour } from '../../src/components/demo/demo-tour'
import { LetterScreen } from '../../src/components/demo/demo-screens'
import { catalogs } from '../../src/i18n/catalogs'
import forbiddenTerms from '../../src/lib/verifier/forbidden-terms.json'
import { sampleLetter } from '../../src/lib/demo/letter'

// Spec 012 AC-1 (labels and Exit on every screen), AC-4 (nothing that can reach a backend), AC-10 (catalogues,
// vocabulary).
const locales = ['en', 'es-CO'] as const
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')
const demoKeys = (locale: (typeof locales)[number]) => Object.entries(catalogs[locale]).filter(([key]) => key.startsWith('demo.'))

test('AC-1: the first screen names the role, the fictional data, the local simulation, Exit and Reset', () => {
  const html = renderToStaticMarkup(createElement(DemoTour, { demoUrl: '' }))
  const rendered = text(html)
  for (const phrase of ['You are Marisol', 'Fictional data', 'Local simulation', 'Exit', 'Reset', 'My payments', 'Record payment']) {
    expect(rendered, phrase).toContain(phrase)
  }
  expect(html).toContain('aria-label="Exit the demo"')
  expect(html).toContain('aria-label="Reset the demo"')
  // Both people, one pressed.
  expect(html).toMatch(/aria-pressed="true"[^>]*data-person="worker"|data-person="worker"[^>]*aria-pressed="true"/)
})

test('AC-10: every demo string exists in both languages and is translated', () => {
  const en = demoKeys('en')
  expect(en.length).toBeGreaterThan(40)
  expect(demoKeys('es-CO').map(([key]) => key)).toEqual(en.map(([key]) => key))
  const same = new Set(['demo.name.marisol', 'demo.name.alba', 'demo.name.luz', 'demo.letter.facts'])
  for (const [key, value] of demoKeys('es-CO')) {
    if (!same.has(key)) expect(value, key).not.toBe(catalogs.en[key as keyof typeof catalogs.en])
  }
  // Placeholders survive translation.
  for (const [key, value] of en) {
    const names = (message: string) => [...message.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
    expect(names(catalogs['es-CO'][key as keyof typeof catalogs.en]), key).toEqual(names(value))
  }
})

// The letter carries 006 AC-2 verbatim; that box names the terms in order to deny them, so it is excluded here.
test('AC-10: demo copy and the sample letter pass the legal vocabulary list (risks.md section 2)', () => {
  for (const locale of locales) {
    const sources: [string, string][] = [...demoKeys(locale), ['letter', sampleLetter(locale).text.replace(catalogs[locale]['verifier.limits'], '')]]
    for (const [key, value] of sources) {
      for (const term of forbiddenTerms[locale]) {
        const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        expect(value, `${key}: ${term}`).not.toMatch(new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, 'iu'))
      }
      expect(value, key).not.toMatch(/verified|proof of income|income proof|verificad[oa]s? |comprobante de ingresos/iu)
    }
  }
})

test('AC-8: the letter screen labels the standard text, links the live sample and shows no code', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const html = renderToStaticMarkup(createElement(LetterScreen, { t, locale, dispatch: () => {}, demoUrl: 'https://example.test/v#t=x' }))
    const rendered = text(html)
    expect(rendered).toContain(t['demo.letter.standard'])
    expect(rendered).toContain(t['demo.letter.separate'])
    expect(html.indexOf('href=')).toBeLessThan(html.indexOf('demo-letter'))
    expect(t['demo.guide.done']).toMatch(locale === 'en' ? /six months.*landlord/i : /seis meses.*arrendador/i)
    expect(html).toContain('href="https://example.test/v#t=x"')
    expect(rendered).not.toContain(t['demo.letter.preGenerated'])
    expect(rendered).not.toMatch(/Nova/)
    expect(text(renderToStaticMarkup(createElement(LetterScreen, { t, locale, dispatch: () => {}, demoUrl: '' }))))
      .not.toContain(t['demo.letter.separate'])
  }
})

test('AC-4: the tour code never imports the API client, never calls the network and stores only the language', () => {
  const files = ['src/components/demo', 'src/lib/demo'].flatMap(dir =>
    readdirSync(dir).map(file => [`${dir}/${file}`, readFileSync(`${dir}/${file}`, 'utf8')] as const))
  expect(files.length).toBeGreaterThan(8)
  for (const [file, source] of files) {
    const code = source.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(code, file).not.toMatch(/from '(\.\.\/)+(lib\/)?api|backend-client|\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|indexedDB|sessionStorage|document\.cookie/)
    if (!file.endsWith('use-locale.ts')) expect(code, file).not.toMatch(/localStorage/)
  }
  const locale = readFileSync('src/components/demo/use-locale.ts', 'utf8')
  expect(locale.match(/localStorage\.\w+\(/g)).toEqual(['localStorage.getItem(', 'localStorage.setItem('])
})
