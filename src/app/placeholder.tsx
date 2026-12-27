'use client'

import Link from 'next/link'
import { useEffect, useSyncExternalStore } from 'react'
import { catalogs, defaultLocale, type Locale } from '../i18n/catalogs'
import { LanguageSwitch } from '../i18n/language-switch'
import { ThemeSwitch } from '../theme/theme-switch'

const localeKey = 'constancia.locale'
const localeChanged = 'constancia:locale'
let sessionLocale: Locale | undefined

function readLocale(): Locale {
  try {
    return sessionLocale ?? (localStorage.getItem(localeKey) === 'es-CO' ? 'es-CO' : defaultLocale)
  } catch {
    return sessionLocale ?? defaultLocale
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(localeChanged, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(localeChanged, onChange)
  }
}

function changeLocale(locale: Locale) {
  try {
    localStorage.setItem(localeKey, locale)
    sessionLocale = undefined
  } catch {
    sessionLocale = locale
  }
  window.dispatchEvent(new Event(localeChanged))
}

export function Placeholder({ page }: { page: 'home' | 'verifier' }) {
  const locale = useSyncExternalStore(subscribe, readLocale, () => defaultLocale)
  const messages = catalogs[locale]
  const isHome = page === 'home'
  const title = isHome ? messages.brand : messages.verifierTitle

  useEffect(() => {
    document.documentElement.lang = locale
    document.title = title
  }, [locale, title])

  return (
    <>
      <header className="site-header">
        {isHome ? <span /> : <Link href="/" className="wordmark">{messages.brand}</Link>}
        <span className="prefs">
          <ThemeSwitch locale={locale} />
          <LanguageSwitch locale={locale} onChange={changeLocale} />
        </span>
      </header>
      <main className="sheet">
        <h1>{title}</h1>
        <p>{isHome ? messages.homeDescription : messages.verifierDescription}</p>
        <Link href={isHome ? '/v' : '/'} className="page-link">
          {isHome ? messages.verifierTitle : messages.homeLink}
        </Link>
      </main>
    </>
  )
}
