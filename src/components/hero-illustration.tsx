'use client'

import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../i18n/catalogs'
import type { Messages } from './core-controls'
import { ConfirmPhone } from './story/device'
import { qrPath } from './story/qr'
import { CheckMark, Copy, SlipFace } from './story/sheet'

// The landing hero: the same paper and the same phone as the scroll story, on a desk whose front edge
// is the line under the drawing. Three steps, one example payment (the demo certificate's):
//   1. the worker records it: a single sheet with a dashed edge (declared, no copy);
//   2. the client confirms on a phone: the carbon copy slides out from behind the sheet;
//   3. a certificate comes up over it, with its own copy behind.
// Objects travel between poses (transitions), so any step can follow any other without a jump.
// The drawing is decorative (aria-hidden). Everything it says is also real text in the captions.
// The scene cycles while it is on screen. Choosing a step stops it for good; hovering or
// focusing the figure pauses it; prefers-reduced-motion never starts it.
export function HeroIllustration({ t, locale, amount, date }: { t: Messages; locale: Locale; amount: string; date: string }) {
  const root = useRef<HTMLElement>(null)
  const [step, setStep] = useState(0)
  const [stopped, setStopped] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [onScreen, setOnScreen] = useState(false)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const sync = () => setHidden(document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  useEffect(() => {
    const node = root.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const watcher = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting))
    watcher.observe(node)
    return () => watcher.disconnect()
  }, [])

  const pick = (index: number) => {
    setStopped(true)
    setStep(index)
  }
  const captions = [
    { key: 1, state: t['landing.hero.state1'], tone: 'declared', text: t['landing.hero.caption1'] },
    { key: 2, state: t['landing.example.status'], tone: 'confirmed', text: t['landing.hero.caption2'] },
    { key: 3, state: t['landing.step3.state'], tone: 'confirmed', text: t['landing.hero.caption3'] },
  ]

  return <figure
    ref={root}
    className="hero-demo"
    onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true) }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(false) }}
  >
    <p className="hero-tag">{t['landing.hero.example']}</p>
    <div className="hero-scene" data-step={step + 1}
      data-auto={!stopped} data-paused={hidden || !onScreen || (hovered && !stopped)}
      onAnimationEnd={event => {
        if (!stopped && event.target === event.currentTarget) setStep(current => (current + 1) % 3)
      }}
      aria-hidden="true">
      <div className="hs-slip cs-slip">
        <SlipFace t={t} date={date} amount={amount} marks={{ marisol: 1, luz: 'arrive', edge: 'leave', copy: 'arrive' }} />
      </div>
      <div className="hs-phone cs-phone">
        <ConfirmPhone t={t} locale={locale} date={date} amount={amount}
          marks={{ touch: 'arrive', press: 'arrive', done: 'arrive', edge: 'leave', copy: 'arrive' }} />
      </div>
      <div className="hs-cert">
        <Copy slide={1} by={8} />
        <div className="hs-cert-sheet">
          <span className="hs-brand">{t.brand}</span>
          <svg className="hs-qr" viewBox="0 0 15 15"><path d={qrPath} /></svg>
          <span className="hs-amount">{amount}</span>
          <span className="hs-code">{t['landing.example.code']}</span>
          <span className="hs-seal"><CheckMark />{t['landing.step3.state']}</span>
        </div>
      </div>
    </div>

    <div className="hero-controls" role="group" aria-label={t['landing.hero.controls']}>
      {[1, 2, 3].map((n, index) =>
        <button key={n} type="button" className="hero-step" aria-pressed={step === index} onClick={() => pick(index)}>
          {t[`landing.hero.step${n}` as 'landing.hero.step1']}
        </button>)}
    </div>

    <figcaption className="hero-captions">
      {captions.map((caption, index) =>
        <div key={caption.key} className="hero-caption" data-active={step === index} aria-hidden={step !== index}>
          <p className={`receipt-status ${caption.tone}`}>
            <span className="status-icon" aria-hidden="true" />{caption.state}
          </p>
          <p className="hero-caption-text">{caption.text}</p>
        </div>)}
    </figcaption>
    <p className="sr-only" aria-live="polite">{stopped ? captions[step].text : ''}</p>
  </figure>
}
