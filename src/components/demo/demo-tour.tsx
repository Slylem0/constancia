'use client'

import Link from 'next/link'
import { useEffect, useReducer, useRef } from 'react'
import { catalogs } from '../../i18n/catalogs'
import { LanguageSwitch } from '../../i18n/language-switch'
import { ThemeSwitch } from '../../theme/theme-switch'
import { guide, initialState } from '../../lib/demo/tour'
import { currentVersion } from '../../lib/demo/ledger'
import { interpolate } from '../core-controls'
import { DemoBar, Guide, roleName, RoleSwitch } from './demo-parts'
import { ClientScreen, LetterScreen, PaymentScreen, RecordScreen, WorkerHome } from './demo-screens'
import { replayReducer } from './replay'
import { useDemoLocale } from './use-locale'

// Spec 012: the judge tour at `/demo`. A local simulation, in memory only: no request, no storage of the
// tour, no tracking. Reload, Reset and a second tab all start from the first state. The state is a pure
// reducer (src/lib/demo/tour.ts), tested against spec 003.

export function DemoTour({ demoUrl = process.env.NEXT_PUBLIC_DEMO_CERTIFICATE_URL ?? '' }: { demoUrl?: string }) {
  const [locale, chooseLocale] = useDemoLocale()
  const [state, dispatch] = useReducer(replayReducer, undefined, initialState)
  const t = catalogs[locale]
  const props = { t, locale, state, dispatch }
  const { step } = guide(state)
  // Each step starts at the top, where its instruction is, so a button at the foot of a long phone screen
  // never leaves the next instruction out of sight. The first render keeps the page where the browser put it.
  const started = useRef(false)
  useEffect(() => {
    if (started.current) window.scrollTo({ top: 0 })
    started.current = true
  }, [step, state.role, state.view, state.paymentId])
  const shown = state.view === 'payment' && state.paymentId
    ? state.payments.find(payment => payment.id === state.paymentId) : undefined

  return <div className="demo" data-role={state.role}>
    <a className="skip-link" href="#main">{t.skipToContent}</a>
    <header className="site-header core-header demo-header">
      <h1 className="wordmark"><Link href="/" prefetch={false}>{t.brand}</Link></h1>
      <span className="prefs">
        <ThemeSwitch locale={locale} />
        <LanguageSwitch locale={locale} onChange={chooseLocale} />
      </span>
    </header>
    <DemoBar t={t} role={state.role} reset={() => dispatch({ type: 'reset' })} />
    <div className="demo-layout">
      <div className="demo-side">
        <Guide {...props} demoUrl={demoUrl} />
        {step === 'done' && <nav aria-label={t['one.nav']}><p>{t['one.afterDemo']} <a className="page-link" href="/live">{t['one.liveLink']}</a></p></nav>}
        <RoleSwitch t={t} role={state.role} dispatch={dispatch} />
      </div>
      <main id="main" className="demo-phone core" aria-label={interpolate(t['demo.phone'], { name: roleName(t, state.role) })}>
        {state.role === 'witness' ? <ClientScreen {...props} />
          : state.view === 'record' ? <RecordScreen t={t} locale={locale} dispatch={dispatch} />
          : state.view === 'letter' ? <LetterScreen t={t} locale={locale} dispatch={dispatch} demoUrl={demoUrl} linkInGuide={step === 'done'} />
          : shown && currentVersion(shown) ? <PaymentScreen {...props} payment={shown} />
          : <WorkerHome {...props} />}
      </main>
    </div>
  </div>
}

