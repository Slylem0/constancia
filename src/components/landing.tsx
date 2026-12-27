'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import type { Locale } from '../i18n/catalogs'
import { PublicLinks, PrivacyLink, type Messages } from './core-controls'
import { HeroIllustration } from './hero-illustration'
import { sampleMoney, paymentDate } from './payment-values'
import { LandingTry } from './landing-try'
import { StoryScroll } from './story-scroll'

// Spec 011: the public landing for signed-out visitors on `/`. Everything on it is static (no backend
// data), so it renders even when the backend is paused. Sign-in lives on `/sign-in`. The example receipt
// is illustrative copy, labelled as an example, and uses the product's own states and vocabulary.
// October has one confirmed payment in the sample certificate (COP 100,000 in minor units).
const exampleAmount = 10000000
const exampleDate = '2026-10-14'
const sourceUrl = 'https://github.com/Slylem0/constancia'

export function Landing({ t, locale, demoUrl = process.env.NEXT_PUBLIC_DEMO_CERTIFICATE_URL ?? '' }: {
  t: Messages
  locale: Locale
  demoUrl?: string
}) {
  const amount = sampleMoney(exampleAmount, locale)
  const date = paymentDate(exampleDate, locale)

  // Old links point at the form that used to sit at the bottom of this page (spec 011 AC-15).
  useEffect(() => {
    if (window.location.hash === '#sign-in') window.location.replace('/sign-in')
  }, [])

  return <>
  <main className="landing">
    <section className="landing-hero" aria-labelledby="landing-title">
      <h1 id="landing-title">{t['landing.title']}</h1>
      <p className="landing-lede">{t['landing.lede']}</p>
      {/* AC-16: the rule that sets Constancia apart, stated before the first action (spec 003 AC-5, AC-6, AC-11). */}
      <div className="landing-rule">
        <p className="landing-rule-label">{t['landing.rule.label']}</p>
        <p className="landing-rule-text">{t['landing.rule.text']}</p>
      </div>
      <div className="landing-cta">
        <div className="landing-actions">
          <Link className="action" href="/demo">{t['landing.demo']}</Link>
          {demoUrl && <a className="action secondary" href={demoUrl}>{t['landing.sample']}</a>}
          <Link className="page-link" href="/sign-in">{t['landing.signIn']}</Link>
        </div>
        <p className="landing-note">{t['landing.demoNote']}</p>
        {demoUrl && <p className="landing-note">{t['landing.sampleNote']}</p>}
      </div>
      <HeroIllustration t={t} locale={locale} amount={amount} date={date} />
    </section>

    <StoryScroll t={t} locale={locale} demoUrl={demoUrl} />
    <LandingTry t={t} locale={locale} />
  </main>
  <footer className="landing-foot" aria-label={t['landing.footer.label']}>
    <PrivacyLink t={t} locale={locale} />
    <PublicLinks locale={locale} />
    <a className="page-link" href={sourceUrl}>{t['landing.footer.source']}</a>
  </footer>
  </>
}
