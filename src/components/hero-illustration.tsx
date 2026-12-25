'use client'

import { useEffect, useRef, useState } from 'react'
import type { Messages } from './core-controls'

// The landing hero: an isometric desk drawn as inline SVG, in the receipt-book identity of
// DESIGN.md. Three steps, one example payment (the demo certificate's):
//   1. the worker records it: a single sheet with a dashed edge (declared, no copy);
//   2. the client confirms on a phone: the carbon copy slides out from behind the sheet;
//   3. a certificate comes out, with its own copy behind it.
// The drawing is decorative (aria-hidden). Everything it says is also real text in the captions.
// The scene cycles while it is on screen. Choosing a step stops it for good; hovering or
// focusing the figure pauses it; prefers-reduced-motion never starts it.

const C = Math.sqrt(3) / 2
const OX = 235
const OY = 20
const DESK = 260

type Point = [number, number]
// Ground plane (u runs right and down, v runs left and down) plus height z, to screen.
const at = (u: number, v: number, z = 0): Point => [OX + C * (u - v), OY + (u + v) / 2 - z]
const points = (list: Point[]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
// A matrix that lays a flat drawing (x along u, y along v) on the plane at that corner.
const plane = (u: number, v: number, z = 0) => {
  const [x, y] = at(u, v, z)
  return `matrix(${C.toFixed(4)} 0.5 ${(-C).toFixed(4)} 0.5 ${x.toFixed(1)} ${y.toFixed(1)})`
}

function Slab({ u, v, w, d, z = 0, h, className }: {
  u: number; v: number; w: number; d: number; z?: number; h: number; className: string
}) {
  const top = z + h
  return <g className={`hs-slab ${className}`}>
    <polygon className="left" points={points([at(u, v + d, z), at(u + w, v + d, z), at(u + w, v + d, top), at(u, v + d, top)])} />
    <polygon className="right" points={points([at(u + w, v, z), at(u + w, v + d, z), at(u + w, v + d, top), at(u + w, v, top)])} />
    <polygon className="top" points={points([at(u, v, top), at(u + w, v, top), at(u + w, v + d, top), at(u, v + d, top)])} />
  </g>
}

const grid = Array.from({ length: 9 }, (_, i) => (i + 1) * (DESK / 10))

// Slip: where the paid-by sheet lies. Phone and certificate share the front of the desk.
const slip = { u: 12, v: 12, w: 224, d: 118, h: 4 }
const phone = { u: 110, v: 146, w: 56, d: 100, h: 7 }
const cert = { u: 16, v: 146, w: 228, d: 112, h: 3 }

export function HeroIllustration({ t, amount, date }: { t: Messages; amount: string; date: string }) {
  const root = useRef<HTMLElement>(null)
  const [step, setStep] = useState(0)
  const [fromPhone, setFromPhone] = useState(false)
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
    if (step !== index) setFromPhone(step === 1)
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
    <svg className="hero-scene" data-step={step + 1}
      data-from-phone={!stopped || fromPhone} data-auto={!stopped} data-paused={hidden || !onScreen || (hovered && !stopped)}
      onAnimationEnd={event => {
        if (!stopped && event.target === event.currentTarget) setStep(current => (current + 1) % 3)
      }}
      viewBox="0 0 470 304" aria-hidden="true" focusable="false">
      {/* The desk: ruled like ledger paper. */}
      <Slab u={0} v={0} w={DESK} d={DESK} z={-12} h={12} className="hs-desk" />
      <g className="hs-grid">
        {grid.map(n => <polyline key={`u${n}`} points={points([at(n, 0), at(n, DESK)])} />)}
        {grid.map(n => <polyline key={`v${n}`} points={points([at(0, n), at(DESK, n)])} />)}
      </g>

      {/* Step 1 and on: the sheet and, behind it, its carbon copy. */}
      <g className="hs-slip">
        <g className="hs-copy"><Slab {...slip} h={2} className="hs-carbon" /></g>
        <Slab {...slip} className="hs-sheet" />
        <polygon className="hs-declared" points={points([
          at(slip.u + 2, slip.v + 2, slip.h), at(slip.u + slip.w - 2, slip.v + 2, slip.h),
          at(slip.u + slip.w - 2, slip.v + slip.d - 2, slip.h), at(slip.u + 2, slip.v + slip.d - 2, slip.h)])} />
        <g transform={plane(slip.u, slip.v, slip.h)} className="hs-print">
          <line className="hs-perforation" x1="22" y1="8" x2="22" y2={slip.d - 8} />
          <text x="34" y="31" className="hs-small">{t['landing.example.label']}</text>
          <text x="34" y="63" className="hs-amount">{amount}</text>
          <text x="34" y="91" className="hs-small">{date}</text>
        </g>
      </g>

      {/* Step 2: the client's phone. The button turns green, then the copy slides out. */}
      <g className="hs-phone">
        {Array.from({ length: phone.h }, (_, z) =>
          <rect key={z} className="hs-phone-body" x="0" y="0" width={phone.w} height={phone.d} rx="7"
            transform={plane(phone.u, phone.v, z)} />)}
        <g transform={plane(phone.u, phone.v, phone.h)}>
          <rect className="hs-phone-top" x="0" y="0" width={phone.w} height={phone.d} rx="7" />
          <rect className="hs-phone-screen" x="4" y="8" width="48" height="84" rx="3" />
          <rect className="hs-phone-sheet" x="9" y="14" width="38" height="32" />
          <rect className="hs-phone-declared" x="9" y="14" width="38" height="32" />
          <line className="hs-phone-line" x1="15" y1="25" x2="41" y2="25" />
          <line className="hs-phone-line" x1="15" y1="35" x2="32" y2="35" />
          <rect className="hs-button" x="9" y="60" width="38" height="24" rx="4" />
          <polyline className="hs-check" points="19,72 25,78 37,66" />
        </g>
      </g>

      {/* Step 3: the certificate, with the copy that two confirmations earn. */}
      <g className="hs-cert">
        <g className="hs-cert-copy"><Slab {...cert} h={2} className="hs-carbon" /></g>
        <Slab {...cert} className="hs-sheet" />
        <g transform={plane(cert.u, cert.v, cert.h)} className="hs-print">
          <text x="16" y="30" className="hs-brand">{t.brand}</text>
          <text x="16" y="60" className="hs-amount hs-amount-small">{amount}</text>
          <text x="16" y="79" className="hs-code">{t['landing.example.code']}</text>
          <g className="hs-seal">
            <rect x="16" y="86" width="196" height="20" />
            <polyline className="hs-seal-check" points="22,96 26,100 33,92" />
            <text x="40" y="100" className="hs-seal-text">{t['landing.step3.state']}</text>
          </g>
        </g>
      </g>
    </svg>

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
