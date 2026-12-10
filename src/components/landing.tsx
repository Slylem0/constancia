'use client'

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import type { Locale } from '../i18n/catalogs'
import type { Messages } from './core-controls'
import { money, paymentDate } from './payment-values'

// Spec 011: the public landing for signed-out visitors on `/`. Everything above the sign-in section
// is static (no backend data), so it renders even when the backend is paused. The example receipt
// is illustrative copy, labelled as an example, and uses the product's own states and vocabulary.
// Same story as the demo certificate (docs/ops/demo.md): its synthetic names, and a payment of the
// size its seed records (COP 105,000 by bank transfer).
const exampleAmount = 10500000
const exampleDate = '2026-10-14'

export function Landing({ t, locale, demoUrl = process.env.NEXT_PUBLIC_DEMO_CERTIFICATE_URL ?? '', children }: {
  t: Messages
  locale: Locale
  demoUrl?: string
  children?: ReactNode
}) {
  const section = useRef<HTMLElement>(null)
  const engaged = useRef(false)
  const scroll = useRef(0)
  const amount = money(exampleAmount, 'COP', locale)
  const date = paymentDate(exampleDate, locale)

  // The sign-in screen focuses its heading when it appears (or when its language changes). Here it
  // sits below the fold, so that focus would pull the first view down to the form and make keyboard
  // users skip the explanation. Until the visitor reaches for sign-in, undo that focus jump.
  useLayoutEffect(() => {
    scroll.current = window.scrollY
    if (window.location.hash === '#sign-in') engaged.current = true
  })
  useEffect(() => {
    const active = document.activeElement
    if (engaged.current || !(active instanceof HTMLHeadingElement) || !section.current?.contains(active)) return
    active.blur()
    window.scrollTo(0, scroll.current)
  })
  const engage = () => { engaged.current = true }

  return <main className="landing">
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-intro">
        <h2 id="landing-title">{t['landing.title']}</h2>
        <p className="landing-lede">{t['landing.lede']}</p>
        <div className="landing-actions">
          {demoUrl && <a className="action" href={demoUrl}>{t['landing.sample']}</a>}
          <a className="action secondary" href="#sign-in" onClick={engage}>{t['landing.signIn']}</a>
        </div>
        {demoUrl && <p className="landing-note">{t['landing.sampleNote']}</p>}
      </div>
      <figure className="landing-receipt">
        <div className="landing-receipt-sheet">
          <p className="landing-receipt-head">
            <span>{t['landing.example.label']}</span>
            <span className="landing-receipt-number">{t['landing.example.number']}</span>
          </p>
          <p className="landing-receipt-amount">{amount}</p>
          <p className="landing-receipt-line">{date}</p>
          <p className="landing-receipt-line">{t['landing.example.paidBy']}</p>
          <p className="receipt-status confirmed">
            <span className="status-icon" aria-hidden="true" />{t['landing.example.status']}
          </p>
        </div>
        <figcaption>{t['landing.example.caption']}</figcaption>
      </figure>
    </section>

    <section className="landing-steps" aria-labelledby="landing-how">
      <h2 id="landing-how">{t['landing.howTitle']}</h2>
      <ol aria-labelledby="landing-how">
        <li className="landing-step">
          <div className="landing-step-scene" aria-hidden="true">
            <div className="landing-sheet declared">
              <span className="landing-sheet-amount">{amount}</span>
              <span className="landing-sheet-line">{date}</span>
            </div>
          </div>
          <h3>{t['landing.step1.title']}</h3>
          <p>{t['landing.step1.body']}</p>
          <p className="receipt-status declared"><span className="status-icon" aria-hidden="true" />{t['landing.step1.state']}</p>
        </li>
        <li className="landing-step">
          <div className="landing-step-scene" aria-hidden="true">
            <div className="landing-sheet confirmed">
              <span className="landing-sheet-amount">{amount}</span>
              <span className="landing-sheet-line">{date}</span>
            </div>
          </div>
          <h3>{t['landing.step2.title']}</h3>
          <p>{t['landing.step2.body']}</p>
          <p className="receipt-status confirmed"><span className="status-icon" aria-hidden="true" />{t['landing.step2.state']}</p>
        </li>
        <li className="landing-step">
          <div className="landing-step-scene" aria-hidden="true">
            <div className="landing-sheet document">
              <span className="landing-sheet-brand">{t.brand}</span>
              <span className="landing-sheet-amount">{amount}</span>
              <span className="landing-sheet-seal confirmed"><span className="status-icon" /></span>
            </div>
          </div>
          <h3>{t['landing.step3.title']}</h3>
          <p>{t['landing.step3.body']}</p>
          <p className="receipt-status confirmed"><span className="status-icon" aria-hidden="true" />{t['landing.step3.state']}</p>
        </li>
      </ol>
      <p className="landing-limits">{t['landing.limits']}</p>
    </section>

    <section id="sign-in" ref={section} className="sheet core landing-sign-in"
      onPointerDown={engage} onKeyDown={engage}>
      {children}
    </section>
  </main>
}
