import { readdirSync, readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { DemoTour } from '../../src/components/demo/demo-tour'
import { ClientScreen, LetterScreen, PaymentScreen, WorkerHome } from '../../src/components/demo/demo-screens'
import { Guide } from '../../src/components/demo/demo-parts'
import { exercisePayment, initialState, tourReducer, type Action } from '../../src/lib/demo/tour'
import { catalogs } from '../../src/i18n/catalogs'
import forbiddenTerms from '../../src/lib/verifier/forbidden-terms.json'
import { sampleLetter } from '../../src/lib/demo/letter'

// Spec 012 AC-1 (labels and Exit on every screen), AC-4 (nothing that can reach a backend), AC-10 (catalogues,
// vocabulary).
const locales = ['en', 'es-CO'] as const
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/[\u00a0\u202f]/g, ' ')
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

// 012 AC-12: the "Doesn't match" replay, screen by screen.
const replay = (actions: Action[]) => actions.reduce(tourReducer, initialState())
const asked: Action[] = [{ type: 'startRecord' }, { type: 'record' }, { type: 'request' }, { type: 'switchRole', role: 'witness' }]
const noop = () => {}

test('AC-12: Doña Luz is offered "Doesn\'t match" beside Confirm, and its screen shows the fixed amount', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const review = text(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: replay(asked), dispatch: noop })))
    expect(review).toContain(t.confirmPayment)
    expect(review).toContain(t.doesntMatch)
    const state = replay([...asked, { type: 'startMismatch' }])
    const screen = text(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state, dispatch: noop })))
    const [recorded, paid] = locale === 'en' ? ['COP 100,000', 'COP 90,000'] : ['$ 100.000', '$ 90.000']
    expect(screen).toContain(t['demo.mismatch.send'])
    expect(screen).toContain(t['demo.mismatch.rule'])
    expect(screen).toContain(recorded)
    expect(screen).toContain(paid)
    expect(screen).not.toContain(t.confirmPayment)
    // No typed input: the tour takes nothing from the visitor.
    expect(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state, dispatch: noop }))).not.toMatch(/<input|<textarea|<select/)
  }
})

test('AC-12: after "Doesn\'t match" the payment says it does not count, on both phones, until Marisol confirms v2', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const corrected = replay([...asked, { type: 'startMismatch' }, { type: 'mismatch' }])
    const luz = text(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: corrected, dispatch: noop })))
    expect(luz).toContain(t['demo.notice.corrected'])
    expect(luz).toContain(t['demo.counts.waiting'].replace('{name}', 'Marisol').replace('{number}', '2'))
    expect(luz).not.toContain(t.confirmPayment)
    const home = replay([...asked, { type: 'startMismatch' }, { type: 'mismatch' }, { type: 'switchRole', role: 'worker' }])
    const list = text(renderToStaticMarkup(createElement(WorkerHome, { t, locale, state: home, dispatch: noop })))
    expect(list).toContain(t['demo.month.none'])
    const opened = tourReducer(home, { type: 'openPayment', id: 'tour' })
    const marisol = text(renderToStaticMarkup(createElement(PaymentScreen, { t, locale, state: opened, dispatch: noop, payment: exercisePayment(opened)! })))
    expect(marisol).toContain(t.confirmPayment)
    expect(marisol).toContain(t['demo.counts.you'].replace('{number}', '2'))
    expect(marisol).toContain(t.replaced)
    expect(marisol).toContain(t['demo.notice.mismatch'].replace('{doesntMatch}', t.doesntMatch).replace('{paid}', locale === 'en' ? 'COP 90,000' : '$ 90.000'))
    const guideText = text(renderToStaticMarkup(createElement(Guide, { t, locale, state: opened, dispatch: noop, demoUrl: '' })))
    expect(guideText).toContain(t.confirmPayment)
  }
})

test('AC-12: once Marisol confirms v2, December counts one payment and the history has three entries', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const done = replay([...asked, { type: 'startMismatch' }, { type: 'mismatch' }, { type: 'switchRole', role: 'worker' },
      { type: 'openPayment', id: 'tour' }, { type: 'confirm' }])
    const paid = locale === 'en' ? 'COP 90,000' : '$ 90.000'
    const screen = text(renderToStaticMarkup(createElement(PaymentScreen, { t, locale, state: done, dispatch: noop, payment: exercisePayment(done)! })))
    expect(screen).toContain(t['demo.counts.yes'].replace('{number}', '2'))
    expect(screen).toContain(t['demo.history.title'])
    expect(screen).not.toContain(t.confirmPayment)
    const home = text(renderToStaticMarkup(createElement(WorkerHome, { t, locale, state: tourReducer(done, { type: 'home' }), dispatch: noop })))
    expect(home).toContain(t['demo.month.one'].replace('{count}', '1').replace('{total}', paid))
    const guideText = text(renderToStaticMarkup(createElement(Guide, { t, locale, state: done, dispatch: noop, demoUrl: '' })))
    expect(guideText).toContain(t['demo.guide.counted'].replace('{paid}', paid))
  }
})
