'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { useDemoLocale } from '../../components/demo/use-locale'
import { Onward } from '../../components/onward'
import { catalogs } from '../../i18n/catalogs'
import { LanguageSwitch } from '../../i18n/language-switch'
import { ThemeSwitch } from '../../theme/theme-switch'

type Downloads = { tool: string; sample: string; doc: string }

export function Guide({ downloads }: { downloads: Record<keyof typeof catalogs, Downloads> }) {
  const [locale, setLocale] = useDemoLocale()
  const t = catalogs[locale]
  const { tool, sample, doc } = downloads[locale]
  useEffect(() => {
    document.documentElement.lang = locale
    document.title = t['format.title']
  }, [locale, t])

  return <div className="format-guide">
    <header className="site-header core-header">
      <div className="wordmark"><Link href="/" prefetch={false}>{t.brand}</Link></div>
      <span className="prefs">
        <ThemeSwitch locale={locale} />
        <LanguageSwitch locale={locale} onChange={setLocale} />
      </span>
    </header>
    <main className="verifier">
      <h1>{t['format.title']}</h1>
      <strong>{t['format.status']}</strong>
      <p>{t['format.meaning']}</p>
      <h2>{t['format.limits']}</h2>
      <p>{t['format.caution']}</p>
      <h2>{t['format.try']}</h2>
      <p>{t['format.steps']}</p>
      <code>node verify.mjs sample.json</code>
      <p>{t['format.keys']}</p>
      <a className="page-link" href={tool} download="verify.mjs">{t['format.tool']}</a>
      <a className="page-link" href={sample} download="sample.json">{t['format.sample']}</a>
      <a className="page-link" href={doc} download="certificate-v1.md">{t['format.doc']}</a>
      <a className="page-link" href="/check">{t['format.back']}</a>
      <Onward t={t} />
    </main>
  </div>
}
