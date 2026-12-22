'use client'

import Link from 'next/link'
import { useDemoLocale } from '../components/demo/use-locale'
import { catalogs } from '../i18n/catalogs'

export default function ErrorPage({ reset }: { reset: () => void }) {
  const [locale] = useDemoLocale()
  const t = catalogs[locale]
  return (
    <>
      <header className="site-header"><span className="wordmark">{t.brand}</span></header>
      <main className="sheet">
        <h1>{t['errors.failed']}</h1>
        <p>{t['errors.load']}</p>
        <button className="action" onClick={reset}>{t['errors.retry']}</button>
        <Link className="page-link" href="/">{t['errors.home']}</Link>
      </main>
    </>
  )
}
