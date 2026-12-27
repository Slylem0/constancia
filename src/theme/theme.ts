// The theme (spec 024). System is the absence of a choice: no stored key, no attribute, and CSS follows the
// device by itself. A choice is `data-theme` on <html>, and one <meta> that wins over the two in the page.
export const themes = ['system', 'light', 'dark'] as const
export type Theme = (typeof themes)[number]
export const themeKey = 'constancia.theme'
/** The browser bar, as `--paper` in src/app/tokens.css. */
export const barColors = { light: '#fbfbf8', dark: '#14172a' }
const barId = 'theme-bar'

/** Runs in <head>, before the first paint. It says the same as `paint` below. */
export const headScript = `try{var t=localStorage.getItem('${themeKey}'),c=${JSON.stringify(barColors)};` +
  `if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;var m=document.createElement('meta');` +
  `m.id='${barId}';m.name='theme-color';m.content=c[t];document.head.prepend(m)}}catch(e){}`

const known = (value: unknown): Theme => value === 'light' || value === 'dark' ? value : 'system'

function paint(theme: Theme) {
  const root = document.documentElement
  document.getElementById(barId)?.remove()
  if (theme === 'system') { delete root.dataset.theme; return }
  root.dataset.theme = theme
  const bar = document.createElement('meta')
  bar.id = barId
  bar.name = 'theme-color'
  bar.content = barColors[theme]
  document.head.prepend(bar)
}

const listeners = new Set<() => void>()

export const readTheme = (): Theme => known(document.documentElement.dataset.theme)

export function chooseTheme(theme: Theme) {
  paint(theme)
  // Without storage the choice lasts as long as the page.
  try {
    if (theme === 'system') localStorage.removeItem(themeKey)
    else localStorage.setItem(themeKey, theme)
  } catch { /* Blocked or full. */ }
  listeners.forEach(notify => notify())
}

/** Hears a choice made on this page or in another tab. */
export function subscribeTheme(notify: () => void) {
  const other = (event: StorageEvent) => {
    // A null key means that the whole storage was cleared.
    if (event.key !== themeKey && event.key !== null) return
    paint(known(event.newValue))
    notify()
  }
  listeners.add(notify)
  addEventListener('storage', other)
  return () => {
    listeners.delete(notify)
    removeEventListener('storage', other)
  }
}
