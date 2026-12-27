'use client'

import { useEffect, useRef } from 'react'
import type { Locale } from '../../i18n/catalogs'
import type { Messages } from '../core-controls'
import { sampleMoney, paymentDate } from '../payment-values'

// The sign-in page's brand side: the carbon-copy receipt book at rest. One slip is declared (dashed
// edge, no copy), gets the "confirmed by both parties" stamp, and its carbon copy slides out from
// behind it. Slow loop (10 s). The same example payment as the landing and the demo certificate.
// Decoration only: the slip is aria-hidden, and the headline beside it carries the message.
const exampleAmount = 10000000
const exampleDate = '2026-10-14'

export function BrandPanel({ t, locale }: { t: Messages; locale: Locale }) {
  const slip = useRef<HTMLDivElement>(null)

  // A loop nobody can see should not run: pause it off screen and in a background tab.
  useEffect(() => {
    const node = slip.current
    if (!node) return
    let visible = true
    const sync = () => { node.dataset.paused = String(!visible || document.hidden) }
    const watcher = typeof IntersectionObserver === 'undefined' ? undefined
      : new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    watcher?.observe(node)
    document.addEventListener('visibilitychange', sync)
    return () => { watcher?.disconnect(); document.removeEventListener('visibilitychange', sync) }
  }, [])

  return <aside className="signin-brand">
    <p className="wordmark signin-wordmark">{t.brand}</p>
    <p className="signin-pitch">{t['landing.title']}</p>
    <div className="signin-slip" ref={slip} aria-hidden="true">
      <div className="slip-copy" />
      <div className="slip-sheet">
        <span className="slip-dash" />
        <div className="slip-head slip-detail">
          <span>{t['landing.example.label']}</span>
          <span>{t['landing.example.number']}</span>
        </div>
        <div className="slip-amount">{sampleMoney(exampleAmount, locale)}</div>
        <div className="slip-line slip-detail">{paymentDate(exampleDate, locale)}</div>
        <div className="slip-line slip-detail">{t['landing.example.paidBy']}</div>
        <div className="slip-state">
          <span className="receipt-status declared slip-declared">
            <span className="status-icon" />{t['landing.step1.state']}
          </span>
          <span className="receipt-status confirmed slip-stamp">
            <span className="status-icon" /><span className="slip-stamp-text">{t['landing.step2.state']}</span>
          </span>
        </div>
      </div>
    </div>
  </aside>
}
