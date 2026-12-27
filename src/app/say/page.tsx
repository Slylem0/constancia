'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useDemoLocale } from '../../components/demo/use-locale'
import { Onward } from '../../components/onward'
import { catalogs } from '../../i18n/catalogs'
import { LanguageSwitch } from '../../i18n/language-switch'
import { ThemeSwitch } from '../../theme/theme-switch'
import { SentenceInput } from '../../components/say/input'
import { Review } from '../../components/say/review'
import { readPayment, type Reading } from '../../lib/say/read'
import styles from '../../components/say/say.module.css'

const examples = [
  ['complete', 'example'],
  ['missing', 'gap'],
  ['conflict', 'two'],
  ['owed', 'unpaid'],
] as const

export default function Say() {
  const [locale, setLocale] = useDemoLocale()
  const [draft, setDraft] = useState<{ reading: Reading; sentence: string }>()
  const t = catalogs[locale]
  const currency = locale === 'en' ? 'USD' : 'COP'
  const payers = [
    { id: 'ana', name: t['say.names.ana'] },
    { id: 'luz', name: t['say.names.luz'] },
  ]
  useEffect(() => {
    const clear = () => {
      setDraft(undefined)
      const input = document.querySelector('textarea')
      if (input) input.value = ''
    }
    window.addEventListener('pagehide', clear)
    return () => window.removeEventListener('pagehide', clear)
  }, [])
  function reset() {
    setDraft(undefined)
    requestAnimationFrame(() => document.querySelector('textarea')?.focus())
  }
  return (
    <div className={styles.frame} lang={locale}>
      <header className="site-header core-header">
        <div className="wordmark"><Link href="/" prefetch={false}>{t.brand}</Link></div>
        <span className="prefs">
          <ThemeSwitch locale={locale} />
          <LanguageSwitch
            locale={locale}
            onChange={next => { reset(); setLocale(next) }}
          />
        </span>
      </header>
      <main className={'sheet ' + styles.paper}>
        <h1>{t['say.title']}</h1>
        <p>{t['say.demo']}</p>
        {draft ? (
          <Review currency={currency} {...draft} locale={locale} payers={payers} reset={reset} />
        ) : (
          <div className={styles.columns}>
            <SentenceInput currency={currency}
              key={locale}
              locale={locale}
              payers={payers}
              onRead={(reading, sentence) => setDraft({ reading, sentence })}
            />
            <aside className={styles.samples}>
              <h2>{t['say.examples']}</h2>
              {examples.map(([label, key]) => {
                const sentence = t[`say.${key}`]
                return (
                  <button
                    key={key}
                    onClick={() => setDraft({ sentence, reading: readPayment(sentence, payers, undefined, undefined, currency) })}
                  >
                    <strong>
                      {t[`say.${label}`]} <span aria-hidden="true">↗</span>
                    </strong>
                    {sentence}
                  </button>
                )
              })}
            </aside>
          </div>
        )}
        <Onward t={t} href="/live" label={t['one.liveLink']}>{t['one.afterSay']}</Onward>
      </main>
    </div>
  )
}
