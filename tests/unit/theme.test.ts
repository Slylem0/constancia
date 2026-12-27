import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { barColors, chooseTheme, headScript, readTheme, subscribeTheme, themeKey, type Theme } from '../../src/theme/theme'

// Spec 024. A page as small as the theme needs: the root's attributes, the head's metas and the storage.
function page(stored?: string, blocked = false) {
  const values = new Map(stored === undefined ? [] : [[themeKey, stored]])
  const metas: { name: string; content: string; remove: () => void }[] = []
  const listeners = new Map<string, (event: unknown) => void>()
  const denied = () => { if (blocked) throw new DOMException('denied', 'SecurityError') }
  const dataset: Record<string, string> = {}
  vi.stubGlobal('document', {
    documentElement: { dataset },
    head: { prepend: (meta: (typeof metas)[number]) => metas.unshift(meta) },
    createElement: () => {
      const meta = { name: '', content: '', remove: () => { metas.splice(metas.indexOf(meta), 1) } }
      return meta
    },
    getElementById: () => metas[0] ?? null,
  })
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => { denied(); return values.get(key) ?? null },
    setItem: (key: string, value: string) => { denied(); values.set(key, value) },
    removeItem: (key: string) => { denied(); values.delete(key) },
  })
  vi.stubGlobal('addEventListener', (name: string, run: (event: unknown) => void) => listeners.set(name, run))
  vi.stubGlobal('removeEventListener', (name: string) => listeners.delete(name))
  return { values, metas, dataset, listeners, load: () => new Function(headScript)() }
}
afterEach(() => vi.unstubAllGlobals())

describe('AC-2, AC-3: the choice', () => {
  test.each([['dark', 'dark'], ['light', 'light'], [undefined, undefined], ['system', undefined], ['<b>', undefined], ['', undefined]])(
    'a stored %j paints %j before the page', (stored, painted) => {
      const { dataset, metas, load } = page(stored)
      load()
      expect(dataset.theme).toBe(painted)
      expect(readTheme()).toBe(painted ?? 'system')
      expect(metas.map(meta => meta.content)).toEqual(painted ? [barColors[painted as 'dark']] : [])
    })

  test('blocked storage: the page loads with System and a choice still applies', () => {
    const { dataset, load } = page('dark', true)
    expect(load).not.toThrow()
    expect(readTheme()).toBe('system')
    chooseTheme('dark')
    expect(dataset.theme).toBe('dark')
  })

  test('a choice is stored, and System leaves nothing behind', () => {
    const { values, dataset, metas } = page()
    chooseTheme('dark')
    chooseTheme('light')
    expect([...values]).toEqual([[themeKey, 'light']])
    expect(metas.map(meta => meta.content)).toEqual([barColors.light])
    chooseTheme('system')
    expect(values.size).toBe(0)
    expect(dataset).toEqual({})
    expect(metas).toEqual([])
  })

  test('controls hear a choice, and one made in another tab', () => {
    const { listeners } = page()
    const heard: Theme[] = []
    const stop = subscribeTheme(() => heard.push(readTheme()))
    chooseTheme('dark')
    listeners.get('storage')!({ key: themeKey, newValue: 'light' })
    listeners.get('storage')!({ key: 'constancia.locale', newValue: 'es-CO' })
    listeners.get('storage')!({ key: null, newValue: null })
    expect(heard).toEqual(['dark', 'light', 'system'])
    stop()
    chooseTheme('dark')
    expect(heard).toHaveLength(3)
  })
})

const css = readFileSync('src/app/tokens.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
function tokens(selector: string) {
  const start = css.indexOf(selector)
  expect(start, selector).toBeGreaterThan(-1)
  const open = css.indexOf('{', start + selector.length - 1)
  return Object.fromEntries([...css.slice(open + 1, css.indexOf('}', open)).matchAll(/([\w-]+):\s*([^;]+);/g)]
    .map(([, name, value]) => [name, value.replace(/\s+/g, ' ')]))
}
const light = tokens(':root {')
const chosen = tokens(':root[data-theme="dark"] {')
const device = tokens(':root:not([data-theme="light"]) {')
/** What a dark page computes: tokens that dark leaves out keep their light value. */
const dark = { ...light, ...chosen }

const channel = (value: number) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(at => channel(parseInt(hex.slice(at, at + 2), 16) / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

describe('AC-4, AC-7, AC-8: the tokens', () => {
  test('the device and the choice give the same dark, and it is for screens only', () => {
    expect(device).toEqual(chosen)
    const at = css.indexOf(':root:not([data-theme="light"])')
    expect(css.slice(0, at)).toMatch(/@media screen and \(prefers-color-scheme: dark\)\s*{\s*$/)
    expect(css.slice(0, css.indexOf(':root[data-theme="dark"]'))).toMatch(/@media screen\s*{\s*$/)
  })

  test('dark names no token that light lacks', () => {
    expect(Object.keys(chosen).filter(name => !(name in light))).toEqual([])
  })

  test('light keeps the colors it had', () => {
    expect(light).toMatchObject({
      '--paper': '#fbfbf8', '--sheet': '#ffffff', '--ink': '#1b2140', '--ink-2': '#4a5070', '--ink-3': '#6b7090',
      '--rule': '#d9dbe5', '--rule-strong': '#b4b8cc', '--carbon': '#3634a8', '--carbon-hover': '#2a2888',
      '--carbon-copy': '#c9cbf2', '--carbon-tint': '#eeeefb', '--confirmed': '#1e7047', '--confirmed-bg': '#e4f3ea',
      '--declared': '#8a5300', '--declared-bg': '#fdf1dc', '--disputed': '#8f3b12', '--disputed-bg': '#fbe8dc',
      '--mismatch': '#b3261e', '--mismatch-bg': '#fbe4e2', '--focus': '#3634a8',
      '--shadow-paper': '0 1px 0 rgba(27, 33, 64, 0.06), 0 2px 6px rgba(27, 33, 64, 0.06)',
    })
  })

  test('the browser follows: color-scheme and the bar', () => {
    expect([light['color-scheme'], chosen['color-scheme']]).toEqual(['light', 'dark'])
    expect(barColors).toEqual({ light: light['--paper'], dark: chosen['--paper'] })
  })

  test('text is AA on every surface it is written on', () => {
    const surfaces = ['--paper', '--sheet', '--panel', '--carbon-tint']
    for (const text of ['--ink', '--ink-2', '--ink-3', '--carbon', '--carbon-hover', '--confirmed', '--declared', '--disputed', '--mismatch'])
      for (const surface of surfaces)
        expect(contrast(dark[text], dark[surface]), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
    for (const state of ['--confirmed', '--declared', '--disputed', '--mismatch'])
      for (const text of [state, '--ink', '--ink-2'])
        expect(contrast(dark[text], dark[`${state}-bg`]), `${text} on ${state}-bg`).toBeGreaterThanOrEqual(4.5)
    expect(contrast(dark['--ink'], dark['--carbon-copy']), 'code and selection').toBeGreaterThanOrEqual(4.5)
    for (const text of ['--on-field', '--on-field-2'])
      expect(contrast(dark[text], dark['--field']), text).toBeGreaterThanOrEqual(4.5)
  })

  test('focus rings and control borders reach 3:1', () => {
    for (const surface of ['--paper', '--sheet', '--panel', '--carbon-tint', '--field'])
      expect(contrast(dark['--focus'], dark[surface]), `focus on ${surface}`).toBeGreaterThanOrEqual(3)
    for (const surface of ['--paper', '--sheet', '--panel'])
      expect(contrast(dark['--rule-strong'], dark[surface]), `border on ${surface}`).toBeGreaterThanOrEqual(3)
  })

  test('the layers stay apart: page < sheet < raised, and the copy shows against both', () => {
    const [page, sheet, raised, copy] = ['--paper', '--sheet', '--raised', '--carbon-copy'].map(name => luminance(dark[name]))
    expect(page).toBeGreaterThan(luminance('#0a0a0a'))
    expect(sheet).toBeGreaterThan(page)
    expect(raised).toBeGreaterThan(sheet)
    expect(contrast(dark['--sheet'], dark['--paper'])).toBeGreaterThanOrEqual(1.2)
    expect(contrast(dark['--carbon-copy'], dark['--sheet'])).toBeGreaterThanOrEqual(1.8)
    expect(copy).toBeGreaterThan(raised)
  })

  test('AC-6: a QR is dark on light in dark mode', () => {
    expect(contrast(dark['--print-ink'], dark['--qr-paper'])).toBeGreaterThan(12)
  })
})
