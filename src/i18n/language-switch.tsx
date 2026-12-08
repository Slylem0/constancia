'use client'

import { catalogs, type Locale } from './catalogs'

export function LanguageSwitch({ locale, onChange }: {
  locale: Locale
  onChange: (locale: Locale) => void
}) {
  const otherLocale = locale === 'en' ? 'es-CO' : 'en'

  return (
    <button className="lang" lang={otherLocale} onClick={() => onChange(otherLocale)}>
      {catalogs[locale].languageSwitch}
    </button>
  )
}
