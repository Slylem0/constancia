'use client'

import Link from 'next/link'
import { useDemoLocale } from '../components/demo/use-locale'
import { catalogs } from '../i18n/catalogs'

export default function NotFound() {
  const [locale] = useDemoLocale()
  const t = catalogs[locale]
  return (
    <>
      <header className="site-header"><span className="wordmark">{t.brand}</span></header>
      <main className="sheet">
        <h1>{t['errors.missing']}</h1>
        <p>{t['errors.address']}</p>
        <Link className="page-link" href="/">{t['errors.home']}</Link>
      </main>
    </>
  )
}
