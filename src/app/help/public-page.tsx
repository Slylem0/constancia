import Link from 'next/link'
import type { ReactNode } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { PrivacyLink, PublicLinks } from '../../components/core-controls'
import { ThemeSwitch } from '../../theme/theme-switch'
import { DocumentLanguage } from './document-language'

export type Props = { searchParams: Promise<{ lang?: string; q?: string }> }
export async function language({ searchParams }: Props): Promise<Locale> {
  return (await searchParams).lang === 'es-CO' ? 'es-CO' : 'en'
}

export function PublicPage({ locale, path, children }: {
  locale: Locale; path: 'help' | 'changes' | 'status'; children: ReactNode
}) {
  const t = catalogs[locale]
  const other = locale === 'en' ? 'es-CO' : 'en'
  return <div lang={locale}>
    <DocumentLanguage locale={locale} />
    <header className="site-header core-header">
      <div className="wordmark"><Link href="/" prefetch={false}>{t.brand}</Link></div>
      <span className="prefs">
        <ThemeSwitch locale={locale} />
        <a href={`/${path}?lang=${other}`} lang={other}>{t.languageSwitch}</a>
      </span>
    </header>
    <div className="core">
      <main className="sheet" lang={locale}>
        <h1>{t[`front.${path}`]}</h1>
        {children}
      </main>
      <footer className="site-header" style={{ flexWrap: 'wrap' }}>
        <PrivacyLink t={{ privacy: t.privacy }} locale={locale} />
        <PublicLinks locale={locale} />
      </footer>
    </div>
  </div>
}

export function DateLabel({ date, locale }: { date: string; locale: Locale }) {
  const timed = date.includes('T')
  return <time dateTime={date}>{new Intl.DateTimeFormat(locale, {
    dateStyle: 'long', timeStyle: timed ? 'long' : undefined, timeZone: 'UTC',
  }).format(new Date(date))}</time>
}
