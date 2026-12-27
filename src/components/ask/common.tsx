'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { LanguageSwitch } from '../../i18n/language-switch'
import { ThemeSwitch } from '../../theme/theme-switch'
import { encode } from '../../lib/verifier/vendor/uqr.mjs'
import { Button, Notice, type Messages } from '../core-controls'
import './paper.css'

export function Paper({children}: {children: (locale: Locale) => ReactNode}) {
  const [locale, setLocale] = useState<Locale>('en')
  useEffect(() => {
    let saved
    try { saved = localStorage.getItem('constancia.locale') } catch {}
    const initial = saved === 'en' || saved === 'es-CO' ? saved : navigator.language.startsWith('es') ? 'es-CO' : 'en'
    queueMicrotask(() => setLocale(initial))
  }, [])
  useEffect(() => { document.documentElement.lang = locale }, [locale])
  return <>
    <header className="site-header">
      <span className="wordmark">{catalogs[locale].brand}</span>
      <span className="prefs">
        <ThemeSwitch locale={locale} />
        <LanguageSwitch locale={locale} onChange={next => {
          setLocale(next)
          try { localStorage.setItem('constancia.locale', next) } catch {}
        }}/>
      </span>
    </header>
    <main className="ask" lang={locale}>{children(locale)}</main>
  </>
}

export function Handoff({url,t}: {url:string; t:Messages}) {
  const [feedback,setFeedback] = useState<'copied'|'copyFailed'>()
  const label = url.includes('#v2.') ? t['ask.open'] : t['ask.view']
  const {data,size} = encode(url,{border:4,ecc:'M'})
  return <div className="share">
    <svg role="img" aria-label={t['ask.qr']} viewBox={`0 0 ${size} ${size}`} width="180" height="180" shapeRendering="crispEdges">
      <path d={data.flatMap((row,y) => row.map((v,x) => v ? `M${x} ${y}h1v1h-1z` : '')).join('')}/>
    </svg>
    <a href={url} rel="noreferrer" aria-label={label+' '+url}>{label} <span aria-hidden="true">↗</span></a>
    <Button onClick={async () => {
      try { await navigator.clipboard.writeText(url); setFeedback('copied') }
      catch { setFeedback('copyFailed') }
    }}>{t.copyLink}</Button>
    {feedback && <Notice>{t[feedback]}</Notice>}
  </div>
}
