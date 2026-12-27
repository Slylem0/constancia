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
  for (const phrase of ['You are Emily Carter', 'Fictional data', 'Local simulation', 'Exit', 'Reset', 'My payments', 'Record payment']) {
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
    // 012 AC-14: when the guide already carries the link (last step), the letter screen does not repeat it.
    const guided = renderToStaticMarkup(createElement(LetterScreen, { t, locale, dispatch: () => {}, demoUrl: 'https://example.test/v#t=x', linkInGuide: true }))
    expect(text(guided)).toContain(t['demo.letter.separate'])
    expect(guided).not.toContain('href="https://example.test/v#t=x"')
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

test('AC-12: Margaret Collins is offered "Doesn\'t match" beside Confirm, and its screen shows the fixed amount', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const review = text(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: replay(asked), dispatch: noop })))
    expect(review).toContain(t.confirmPayment)
    expect(review).toContain(t.doesntMatch)
    const state = replay([...asked, { type: 'startMismatch' }])
    const screen = text(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state, dispatch: noop })))
    const [recorded, paid] = locale === 'en' ? ['USD 100.00', 'USD 90.00'] : ['$ 100.000', '$ 90.000']
    expect(screen).toContain(t['demo.mismatch.send'])
    expect(screen).toContain(t['demo.mismatch.rule'])
    expect(screen).toContain(recorded)
    expect(screen).toContain(paid)
    expect(screen).not.toContain(t.confirmPayment)
    // No typed input: the tour takes nothing from the visitor.
    expect(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state, dispatch: noop }))).not.toMatch(/<input|<textarea|<select/)
  }
})

test('AC-12: after "Doesn\'t match" the payment says it does not count, on both phones, until Emily Carter confirms v2', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const corrected = replay([...asked, { type: 'startMismatch' }, { type: 'mismatch' }])
    const luz = text(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: corrected, dispatch: noop })))
    expect(luz).toContain(t['demo.notice.corrected'])
    expect(luz).toContain(t['demo.counts.waiting'].replace('{name}', t['demo.name.marisol']).replace('{number}', '2'))
    expect(luz).not.toContain(t.confirmPayment)
    const home = replay([...asked, { type: 'startMismatch' }, { type: 'mismatch' }, { type: 'switchRole', role: 'worker' }])
    const list = text(renderToStaticMarkup(createElement(WorkerHome, { t, locale, state: home, dispatch: noop })))
    expect(list).toContain(t['demo.month.none'])
    const opened = tourReducer(home, { type: 'openPayment', id: 'tour' })
    const marisol = text(renderToStaticMarkup(createElement(PaymentScreen, { t, locale, state: opened, dispatch: noop, payment: exercisePayment(opened)! })))
    expect(marisol).toContain(t.confirmPayment)
    expect(marisol).toContain(t['demo.counts.you'].replace('{number}', '2'))
    expect(marisol).toContain(t.replaced)
    expect(marisol).toContain(t['demo.notice.mismatch'].replace('{doesntMatch}', t.doesntMatch).replace('{paid}', locale === 'en' ? 'USD 90.00' : '$ 90.000'))
    const guideText = text(renderToStaticMarkup(createElement(Guide, { t, locale, state: opened, dispatch: noop, demoUrl: '' })))
    expect(guideText).toContain(t.confirmPayment)
  }
})

test('AC-12: once Emily Carter confirms v2, December counts one payment and the history has three entries', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const done = replay([...asked, { type: 'startMismatch' }, { type: 'mismatch' }, { type: 'switchRole', role: 'worker' },
      { type: 'openPayment', id: 'tour' }, { type: 'confirm' }])
    const paid = locale === 'en' ? 'USD 90.00' : '$ 90.000'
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

const counted: Action[] = [...asked, { type: 'startMismatch' }, { type: 'mismatch' }, { type: 'switchRole', role: 'worker' },
  { type: 'openPayment', id: 'tour' }, { type: 'confirm' }]
const pendingMarisol: Action[] = counted.slice(0, -1)
const countsLine = (t: (typeof catalogs)['en']) => t['demo.history.counts'].replace('{number}', '2').replace('{replaced}', t.replaced)

test('AC-13: while version 2 is pending, the history says neither version counts and who must confirm', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const pending = t['demo.history.pending'].replace('{name}', t['demo.name.marisol']).replace('{number}', '2')
    const luz = text(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: replay([...asked, { type: 'startMismatch' }, { type: 'mismatch' }]), dispatch: noop })))
    expect(luz).toContain(pending)
    expect(luz).not.toContain(countsLine(t))
    const opened = replay(pendingMarisol)
    const marisol = text(renderToStaticMarkup(createElement(PaymentScreen, { t, locale, state: opened, dispatch: noop, payment: exercisePayment(opened)! })))
    expect(marisol).toContain(pending)
    expect(marisol).not.toContain(countsLine(t))
    const done = replay(counted)
    const confirmed = text(renderToStaticMarkup(createElement(PaymentScreen, { t, locale, state: done, dispatch: noop, payment: exercisePayment(done)! })))
    expect(confirmed).toContain(countsLine(t))
    expect(confirmed).not.toContain(pending)
  }
})

test('AC-13: no dispute-path sentence says a version counts before both parties confirmed it', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const claims = locale === 'en' ? /\bonly version \d counts|\bcounts once\b|counted once/i : /solo cuenta la versión|cuenta una sola vez/i
    const opened = replay(pendingMarisol)
    const screens = [
      renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: replay([...asked, { type: 'startMismatch' }]), dispatch: noop })),
      renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: replay([...asked, { type: 'startMismatch' }, { type: 'mismatch' }]), dispatch: noop })),
      renderToStaticMarkup(createElement(PaymentScreen, { t, locale, state: opened, dispatch: noop, payment: exercisePayment(opened)! })),
    ]
    const states = [replay([...asked, { type: 'startMismatch' }]), replay([...asked, { type: 'startMismatch' }, { type: 'mismatch' }]), replay(pendingMarisol.slice(0, -1)), opened]
    for (const state of states) screens.push(renderToStaticMarkup(createElement(Guide, { t, locale, state, dispatch: noop, demoUrl: '' })))
    for (const html of screens) expect(text(html)).not.toMatch(claims)
  }
})

test('AC-14: with a live sample, the last step\'s one guide action is the filled sample link; offline keeps the home action', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const done = replay([...asked, { type: 'confirm' }, { type: 'switchRole', role: 'worker' }, { type: 'openPayment', id: 'sample-02' }, { type: 'openLetter' }])
    const live = renderToStaticMarkup(createElement(Guide, { t, locale, state: done, dispatch: noop, demoUrl: 'https://example.test/v#t=x' }))
    expect(live).toContain('data-step="done"')
    expect(live).toMatch(/<a class="action" href="https:\/\/example\.test\/v#t=x" target="_blank" rel="noreferrer">/)
    expect(text(live)).toContain(t['landing.sample'])
    expect(text(live)).not.toContain(t.homeLink)
    expect(live).not.toContain('href="/"')
    const offline = renderToStaticMarkup(createElement(Guide, { t, locale, state: done, dispatch: noop, demoUrl: '' }))
    expect(text(offline)).toContain(t['demo.guide.offline'])
    expect(text(offline)).toContain(t.homeLink)
    expect(offline).not.toContain(t['landing.sample'])
  }
})

test('AC-15: Margaret Collins\'s review offers two labelled peer choices in the guide, and the phone keeps its buttons', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const [recorded, paid] = locale === 'en' ? ['USD 100.00', 'USD 90.00'] : ['$ 100.000', '$ 90.000']
    const html = renderToStaticMarkup(createElement(Guide, { t, locale, state: replay(asked), dispatch: noop, demoUrl: '' }))
    const choices = [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(match => text(match[1]).trim())
    expect(choices).toEqual([t['demo.choice.confirm'].replace('{amount}', recorded), t['demo.choice.correct'].replace('{paid}', paid)])
    expect(html).toContain('class="demo-choices"')
    const phone = text(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: replay(asked), dispatch: noop })))
    expect(phone).toContain(t.confirmPayment)
    expect(phone).toContain(t.doesntMatch)
  }
})

test('AC-16: on the dispute path the payment shows December\'s confirmed total and the unchanged June–November period', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const [zero, paid, total, month, from, to] = locale === 'en'
      ? ['USD 0.00', 'USD 90.00', 'USD 2,000.00', 'December 2026', 'June', 'November']
      : ['$ 0', '$ 90.000', '$ 2.000.000', 'diciembre de 2026', 'junio', 'noviembre']
    const label = t['demo.consequence.total'].replace('{month}', month)
    const unchanged = t['demo.consequence.unchanged'].replace('{from}', from).replace('{to}', to).replace('{count}', '20').replace('{total}', total)
    const panel = (html: string) => text(html.match(/<section class="demo-tally"[\s\S]*?<\/section>/)?.[0] ?? '').replace(/\s+/g, ' ')
    const opened = replay(pendingMarisol)
    const pending = panel(renderToStaticMarkup(createElement(PaymentScreen, { t, locale, state: opened, dispatch: noop, payment: exercisePayment(opened)! })))
    expect(pending).toContain(label)
    expect(pending).toContain(zero)
    expect(pending).toContain(unchanged)
    const luz = panel(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: replay([...asked, { type: 'startMismatch' }, { type: 'mismatch' }]), dispatch: noop })))
    expect(luz).toContain(zero)
    const done = replay(counted)
    const after = panel(renderToStaticMarkup(createElement(PaymentScreen, { t, locale, state: done, dispatch: noop, payment: exercisePayment(done)! })))
    expect(after).toContain(paid)
    expect(after).toContain(unchanged)
    // Only the dispute path: the AC-2 path and the sample payments carry no panel.
    const plain = replay([...asked, { type: 'confirm' }, { type: 'switchRole', role: 'worker' }, { type: 'openPayment', id: 'tour' }])
    expect(renderToStaticMarkup(createElement(PaymentScreen, { t, locale, state: plain, dispatch: noop, payment: exercisePayment(plain)! }))).not.toContain('demo-tally')
  }
})

// Spec 013 AC-30: one static sentence, no state, fixture or seed change.
test('013 AC-30: Margaret Collins\'s review shows the payment-reference line right after the existing hint, and only there', () => {
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/'/g, '&#x27;').replace(/"/g, '&quot;')
  for (const locale of locales) {
    const t = catalogs[locale]
    const hint = `<p class="help">${escape(t['demo.review.hint'].replace('{unrecognised}', t.unrecognised))}</p>`
    const line = `<p class="help">${escape(t['demo.review.reference'])}</p>`
    const review = renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: replay(asked), dispatch: noop }))
    expect(review).toContain(hint + line)
    expect(review.split(line)).toHaveLength(2)
    // Gone once she has answered, and never on Emily Carter's phone.
    const confirmed = replay([...asked, { type: 'confirm' }])
    expect(renderToStaticMarkup(createElement(ClientScreen, { t, locale, state: confirmed, dispatch: noop }))).not.toContain(line)
    const marisol = replay([...asked, { type: 'switchRole', role: 'worker' }, { type: 'openPayment', id: 'tour' }])
    expect(renderToStaticMarkup(createElement(PaymentScreen, { t, locale, state: marisol, dispatch: noop,
      payment: exercisePayment(marisol)! }))).not.toContain(line)
    // The tour's payments stay cash: the line describes the real app, the demo carries no reference.
    expect(exercisePayment(replay(asked))?.versions.every(version => version.method === 'cash')).toBe(true)
  }
})

test('the three demo roles have full names in each language', () => {
  expect(catalogs.en).toMatchObject({
    'demo.name.marisol': 'Emily Carter', 'demo.name.luz': 'Margaret Collins', 'demo.name.alba': 'Susan Mitchell',
  })
  expect(catalogs['es-CO']).toMatchObject({
    'demo.name.marisol': 'Mariana Torres', 'demo.name.luz': 'Laura Restrepo', 'demo.name.alba': 'Carolina Mejía',
  })
})
