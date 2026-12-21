'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { defaultLocale, type Locale } from '../../i18n/catalogs'

// The tour reads the language the visitor already chose (the same key as the app) and writes it only when
// they switch language here, so Exit lands on the landing in the same language. It is the only thing the
// tour stores. Everything else lives in memory and is gone on reload.
const localeKey = 'constancia.locale'
const listeners = new Set<() => void>()
// Used when browser storage is unavailable, so the switch still works on this page.
let chosen: Locale | null = null

function savedLocale(): Locale {
  try {
    const saved = localStorage.getItem(localeKey)
    if (saved === 'en' || saved === 'es-CO') return saved
  } catch { /* Browser storage can be unavailable. */ }
  return navigator.language.toLowerCase().startsWith('es') ? 'es-CO' : defaultLocale
}

const snapshot = () => chosen ?? savedLocale()
const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}

export function useDemoLocale(): [Locale, (locale: Locale) => void] {
  const locale = useSyncExternalStore(subscribe, snapshot, () => defaultLocale)
  useEffect(() => { document.documentElement.lang = locale }, [locale])
  const choose = useCallback((next: Locale) => {
    chosen = next
    try { localStorage.setItem(localeKey, next) } catch { /* The language still changes on this page. */ }
    listeners.forEach(notify => notify())
  }, [])
  return [locale, choose]
}
