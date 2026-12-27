'use client'

import Link from 'next/link'
import { Fragment, useEffect, useState, useSyncExternalStore } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { LanguageSwitch } from '../../i18n/language-switch'
import { ThemeSwitch } from '../../theme/theme-switch'
import { displayAmount, displayDate, type Certificate } from '../../lib/verifier/certificate'
import { CertificateDetails } from '../../lib/verifier/certificate-details'
import { matchesPaper, readToken, shortCode } from '../../lib/verifier/integrity'
import { loadCertificate, type Verification } from '../../lib/verifier/load'
import { recoveryHint, verifierMessages } from '../../lib/verifier/messages'
import { confirmedTotals } from '../../lib/verifier/totals'

const localeKey = 'constancia.locale'

function browserLocale(): Locale {
  try {
    const saved = localStorage.getItem(localeKey)
    if (saved === 'en' || saved === 'es-CO') return saved
  } catch {
    // Browser language also works when storage is unavailable.
  }
  return /^es(?:-|$)/i.test(navigator.language) ? 'es-CO' : 'en'
}

function subscribeLocale(update: () => void) {
  window.addEventListener('storage', update)
  window.addEventListener('languagechange', update)
  return () => {
    window.removeEventListener('storage', update)
    window.removeEventListener('languagechange', update)
  }
}

function subscribeHash(update: () => void) {
  window.addEventListener('hashchange', update)
  return () => window.removeEventListener('hashchange', update)
}

export function Verifier({ endpoint, publishableKey }: { endpoint: string; publishableKey: string }) {
  const preferredLocale = useSyncExternalStore(subscribeLocale, browserLocale, () => 'en' as const)
  const [chosenLocale, setLocale] = useState<Locale>()
  const locale = chosenLocale ?? preferredLocale
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => undefined)
  const t = verifierMessages(locale)
  const token = hash === undefined ? null : readToken(hash)

  useEffect(() => {
    document.documentElement.lang = locale
    document.title = catalogs[locale].verifierTitle
  }, [locale])

  function changeLocale(language: Locale) {
    setLocale(language)
    try {
      localStorage.setItem(localeKey, language)
    } catch {
      // The switch still works for the current page.
    }
  }

  return (
    <>
      <header className="site-header">
        <Link className="wordmark" href="/" prefetch={false}>{catalogs[locale].brand}</Link>
        <span className="prefs">
          <ThemeSwitch locale={locale} />
          <LanguageSwitch locale={locale} onChange={changeLocale} />
        </span>
      </header>
      {hash === '' ? (
        <main className="sheet verifier">
          <h1>{catalogs[locale].verifierTitle}</h1>
          <p role="status">{t('empty')}</p>
          <Link href="/" prefetch={false}>{t('home')}</Link>
        </main>
      ) : (
        <CertificateResult key={hash} token={token} pendingHydration={hash === undefined}
          locale={locale} endpoint={endpoint} publishableKey={publishableKey} />
      )}
    </>
  )
}

function CertificateResult({ token, pendingHydration, locale, endpoint, publishableKey }: {
  token: string | null
  pendingHydration: boolean
  locale: Locale
  endpoint: string
  publishableKey: string
}) {
  const t = verifierMessages(locale)
  const [attempt, setAttempt] = useState(0)
  const [verification, setVerification] = useState<Verification>({
    status: token || pendingHydration ? 'loading' : 'not_found',
  })

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    void loadCertificate(endpoint, publishableKey, token, controller.signal).then(outcome => {
      if (!controller.signal.aborted) setVerification(outcome)
    })
    return () => controller.abort()
  }, [endpoint, publishableKey, token, attempt])

  const hint = recoveryHint(verification.status)
  function retry() {
    setVerification({ status: 'loading' })
    setAttempt(previous => previous + 1)
  }

  return (
    <main className="sheet verifier">
      {verification.status === 'active' ? (
        <>
          {verification.certificate.demo === 'true' && (
            <p className="verifier-seal"><strong>{catalogs[locale]['demo.banner']}</strong></p>
          )}
          <p className="verifier-seal" role="status">
            <span aria-hidden="true">✓ </span>{t('match', { code: shortCode(verification.digest) })}
          </p>
          <p>{t('matchLimits')}</p>
          <h1>{t('title')}</h1>
          <ConfirmedTotal certificate={verification.certificate} locale={locale} />
          <CertificateDetails certificate={verification.certificate} locale={locale} />
          <PaperCheck digest={verification.digest} locale={locale} />
        </>
      ) : (
        <>
          <h1>{catalogs[locale].verifierTitle}</h1>
          <p role="status" className={verification.status === 'mismatch' ? 'verifier-seal verifier-mismatch' : undefined}>
            {verification.status === 'mismatch' && <span aria-hidden="true">✕ </span>}
            {t(verification.status, 'date' in verification ? { date: displayDate(verification.date, locale) } : {})}
          </p>
          {hint && <p>{t(hint)}</p>}
          {(verification.status === 'paused' || verification.status === 'network') && (
            <button type="button" className="verifier-retry" onClick={retry}>{t('retry')}</button>
          )}
          <Link href="/" prefetch={false}>{t('home')}</Link>
        </>
      )}
    </main>
  )
}

function PaperCheck({ digest, locale }: { digest: string; locale: Locale }) {
  const [code, setCode] = useState('')
  const [left, setLeft] = useState(false)
  const t = verifierMessages(locale)
  // A half-typed code is not a mismatch yet: wait for 16 characters, or until the visitor leaves the field.
  const typed = code.replace(/[\s-]/g, '').length
  const result = matchesPaper(code, digest) ? 'paperMatch' : typed >= 16 || (left && typed > 0) ? 'paperMismatch' : null
  return (
    <section className="verifier-seal">
      <h2>{t('compare')}</h2>
      <label htmlFor="paper-code">{t('paperCode')}</label>
      <p id="paper-code-hint" className="verifier-hint">{t('paperHint')}</p>
      <input id="paper-code" type="text" value={code} onChange={event => { setCode(event.target.value); setLeft(false) }} onBlur={() => setLeft(true)}
        aria-describedby="paper-code-hint" spellCheck={false} autoComplete="off" />
      <div role="status" className={result === 'paperMismatch' ? 'verifier-mismatch' : undefined}>{result && t(result)}</div>
    </section>
  )
}

function ConfirmedTotal({ certificate, locale }: { certificate: Certificate; locale: Locale }) {
  const t = verifierMessages(locale)
  const { count, amounts } = confirmedTotals(certificate.months)
  const label = count === 1n ? t('totalOne') : t('totalMany', { count: count.toLocaleString(locale) })
  return (
    <p className="verifier-total">
      {label}
      {Array.from(amounts, ([currency, amount]) => (
        <Fragment key={currency}>
          {amounts.size === 1 ? ' · ' : <br />}
          <strong>{displayAmount(String(amount), currency, locale)}</strong>
        </Fragment>
      ))}
    </p>
  )
}
