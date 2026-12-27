'use client'

import { watchDestinations } from '../../lib/sign-in-destination'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { catalogs, defaultLocale, type Locale } from '../../i18n/catalogs'
import { LanguageSwitch } from '../../i18n/language-switch'
import { ThemeSwitch } from '../../theme/theme-switch'
import { connect, type Api, type BackendConfig } from '../../lib/api'
import { SignIn } from '../account'
import { Button, Notice, PublicLinks, PrivacyLink, type Messages, type Task } from '../core-controls'
import { BrandPanel } from './brand-panel'

// Spec 001 AC-25 to AC-28: sign-in as a page of its own. It only presents the existing flow: the
// form is the same `SignIn` the invitation and payment pages use, and a signed-in visitor, or one who
// has just signed in, goes to `/`, where the home screen (or the profile step) takes over.
const localeKey = 'constancia.locale'

function chosenLocale(): Locale {
  try {
    const saved = localStorage.getItem(localeKey)
    if (saved === 'en' || saved === 'es-CO') return saved
  } catch { /* Browser storage can be unavailable. */ }
  return navigator.language.toLowerCase().startsWith('es') ? 'es-CO' : defaultLocale
}

export function SignInPage({ config }: { config: BackendConfig }) {
  const router = useRouter()
  const configured = Boolean(config.key && config.url)
  // The saved language is browser state: the server renders English, the browser then switches.
  const saved = useSyncExternalStore(() => () => undefined, chosenLocale, () => defaultLocale)
  const [picked, setPicked] = useState<Locale>()
  const locale = picked ?? saved
  const [methods, setMethods] = useState({ magicLink: false, google: false })
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [offline, setOffline] = useState(false)
  const [error, setError] = useState<keyof Messages>()
  const [unreachable, setUnreachable] = useState(false)
  const lock = useRef(false)
  const apiRef = useRef<{ locale: Locale; client: Api } | null>(null)
  const t = catalogs[locale]

  const getApi = useCallback((language: Locale) => {
    if (apiRef.current?.locale !== language) apiRef.current = { locale: language, client: connect(config, language) }
    return apiRef.current.client
  }, [config])
  const api = () => getApi(locale)

  const run: Task = useCallback(async action => {
    if (lock.current) return
    if (!navigator.onLine) { setError('offline'); return }
    lock.current = true
    setError(undefined)
    setBusy(true)
    try {
      await action()
    } catch (cause) {
      const key = cause instanceof Error ? cause.message : ''
      setError(navigator.onLine && Object.hasOwn(catalogs.en, key) ? key as keyof Messages :
        navigator.onLine ? 'requestFailed' : 'offline')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }, [])

  useEffect(() => { document.documentElement.lang = locale }, [locale])
  const changeLocale = (next: Locale) => {
    setPicked(next)
    try { localStorage.setItem(localeKey, next) } catch { /* Language still works in this tab. */ }
  }

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  // A visitor with a session has nothing to do here (AC-26). The form is on screen meanwhile, so the
  // page renders without waiting for the backend.
  const checkSession = useCallback(() => {
    if (!configured) return () => undefined
    let active = true
    getApi(chosenLocale()).session().then(user => {
      if (!active || !user) return
      setLeaving(true)
      router.replace('/')
    }, () => { if (active) setUnreachable(true) })
    return () => { active = false }
  }, [configured, getApi, router])
  useEffect(watchDestinations, [])
  useEffect(() => checkSession(), [checkSession])

  useEffect(() => {
    if (!configured) return
    let active = true
    void getApi(locale).signInMethods()
      .catch(() => ({ magicLink: false, google: false }))
      .then(next => { if (active) setMethods(next) })
    return () => { active = false }
  }, [configured, getApi, locale])

  return <div className="signin-page">
    <header className="signin-bar">
      <Link className="signin-back" href="/">
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 3L5 8l5 5" /></svg>
        {t.homeLink}
      </Link>
      <span className="prefs">
        <ThemeSwitch locale={locale} />
        <LanguageSwitch locale={locale} onChange={changeLocale} />
      </span>
    </header>
    <main className="signin-main core">
      {offline && <Notice>{t.offline}</Notice>}
      {error && <Notice error>{t[error]}</Notice>}
      {unreachable && <>
        <Notice error>{t.requestFailed}</Notice>
        <Button secondary disabled={busy} onClick={() => { setUnreachable(false); checkSession() }}>{t.retry}</Button>
      </>}
      <SignIn page t={t} api={api} run={run} busy={busy || leaving} entry="home"
        magicEnabled={methods.magicLink} googleEnabled={methods.google}
        afterSignIn={async () => { setLeaving(true); router.replace('/') }} />
    </main>
    <footer className="signin-foot">
      <PrivacyLink t={t} locale={locale} />{' '}<PublicLinks locale={locale} />
    </footer>
    <BrandPanel t={t} locale={locale} />
  </div>
}
