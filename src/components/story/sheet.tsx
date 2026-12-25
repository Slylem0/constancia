'use client'

import { motion, useTransform, type MotionValue } from 'motion/react'
import type { ReactNode } from 'react'
import type { Messages } from '../core-controls'
import { keyed, type Key } from './choreography'
import { correction } from './paper'
import { qrPath } from './qr'

// The sheet of paper the scroll story follows: one receipt slip, the same object from "Marisol writes it
// down" to the certificate. It carries its own proof: a line for each person, a dashed edge until both
// have confirmed, and a carbon copy once they have. Sizes are multiples of `--u`, so the wide stage and the
// phone each set their own scale (src/app/layout.css, "The sheet").

// How present a part is: a number (finished), a motion value (driven by scroll), or on a phone's own
// drawing `arrive` and `leave`, which CSS plays once when the drawing comes on screen (".sv-p").
export type Value = MotionValue<number> | number | 'arrive' | 'leave'

export type Marks = {
  marisol: Value
  luz: Value
  edge: Value // the dashed edge of a payment only one person stands by
  copy: Value // the carbon copy: 0 behind the sheet, 1 slid out
  written?: Value // the amount being written, left to right
}
export type Correction = { [name in keyof typeof correction]: MotionValue<number> }

const one = [[0, 1]] as Key[]
export const confirmedMarks: Marks = { marisol: 1, luz: 1, edge: 0, copy: 1 }

export function useCorrection(beat: MotionValue<number>): Correction {
  const track = (keys: Key[]) => (value: number) => keyed(keys, value)
  return {
    amount: useTransform(beat, track(one)),
    strike: useTransform(beat, track(correction.strike as Key[])),
    marisol: useTransform(beat, track(correction.marisol as Key[])),
    luz: useTransform(beat, track(correction.luz as Key[])),
    copy: useTransform(beat, track(correction.copy as Key[])),
    confirmed: useTransform(beat, track(correction.confirmed as Key[])),
    next: useTransform(beat, track(correction.next as Key[])),
    edge: useTransform(beat, track(correction.edge as Key[])),
    declared: useTransform(beat, track(correction.declared as Key[])),
    count: useTransform(beat, track(correction.count as Key[])),
  }
}

const smooth = (value: number) => value * value * (3 - 2 * value)

export const shown = (value: Value, className = '') => typeof value === 'string'
  ? { className: `${className} sv-p sv-${value}`.trim() }
  : { className, style: { opacity: value } }

export function CheckMark() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="4,13 10,19 20,6" /></svg>
}

export function Copy({ slide, by = 14 }: { slide: Value; by?: number }) {
  if (typeof slide === 'string') return <span className={`cs-copy sv-p sv-copy sv-${slide}`} />
  // Slides out from behind the sheet. A plain number is a finished drawing.
  if (typeof slide === 'number') return <span className="cs-copy" style={{ transform: `translate(${slide * by}px, ${slide * by}px)`, opacity: slide }} />
  return <MovingCopy slide={slide} distance={by} />
}
function MovingCopy({ slide, distance }: { slide: MotionValue<number>; distance: number }) {
  const by = useTransform(slide, value => smooth(value) * distance)
  const opacity = useTransform(slide, value => Math.min(1, value * 4))
  return <motion.span className="cs-copy" style={{ x: by, y: by, opacity }} />
}

function Written({ by, className, children }: { by: MotionValue<number>; className: string; children: ReactNode }) {
  const clipPath = useTransform(by, value => `inset(-10% ${((1 - value) * 100).toFixed(2)}% -10% -4%)`)
  return <motion.span className={className} style={{ clipPath }}>{children}</motion.span>
}

export function Signer({ name, on }: { name: string; on: Value }) {
  return <span className="cs-signer">
    <span className="cs-check">
      <motion.span {...shown(on, 'cs-tick')}><CheckMark /></motion.span>
    </span>
    {name}
  </span>
}

function Face({ t, date, marks, children }: { t: Messages; date: string; marks: Marks; children: ReactNode }) {
  return <>
    <Copy slide={marks.copy} />
    <span className="cs-sheet">
      <span className="cs-perf" />
      <span className="cs-head"><b>{date}</b><span>{t['landing.example.label']}</span></span>
      {children}
      <span className="cs-signers">
        <Signer name={t['demo.name.marisol']} on={marks.marisol} />
        <Signer name={t['demo.name.luz']} on={marks.luz} />
      </span>
      <motion.span {...shown(marks.edge, 'cs-edge')} />
    </span>
  </>
}

export function SlipFace({ t, date, amount, marks }: { t: Messages; date: string; amount: string; marks: Marks }) {
  const written = marks.written ?? 1
  return <Face t={t} date={date} marks={marks}>
    {typeof written === 'object'
      ? <Written by={written} className="cs-amount sv-amount">{amount}</Written>
      : <motion.span {...shown(written, 'cs-amount sv-amount')}>{amount}</motion.span>}
  </Face>
}

// December's slip: the old amount is struck and moves up, still legible, and the new one is written below.
export function DecemberFace({ t, date, amount, corrected, now }: {
  t: Messages; date: string; amount: string; corrected: string; now: Correction
}) {
  const scale = useTransform(now.next, value => 1 - 0.46 * smooth(Math.min(1, value * 2)))
  const y = useTransform(now.next, value => `${-0.27 * smooth(Math.min(1, value * 2))}em`)
  // The new amount waits until the old one is out of its way.
  const written = useTransform(now.next, value => Math.max(0, value * 2 - 1))
  return <Face t={t} date={date} marks={now}>
    <motion.span className="cs-amount cs-old" style={{ y, scale }}>
      {amount}<motion.i className="cs-strike" style={{ scaleX: now.strike }} />
    </motion.span>
    <Written by={written} className="cs-amount cs-new">{corrected}</Written>
    <span className="cs-states">
      <motion.span className="receipt-status declared" style={{ opacity: now.declared }}>
        <span className="status-icon" aria-hidden="true" />{t['landing.hero.state1']}
      </motion.span>
      <motion.span className="receipt-status confirmed" style={{ opacity: now.confirmed }}>
        <span className="status-icon" aria-hidden="true" />{t['landing.step2.state']}
      </motion.span>
    </span>
  </Face>
}

function Amount({ i, count, children }: { i: number; count: MotionValue<number>; children: ReactNode }) {
  // One amount leaves before the next arrives, so two numbers are never on top of each other.
  const opacity = useTransform(count, value => Math.max(0, 1 - 2 * Math.abs(value - i)))
  const y = useTransform(count, value => `${(i - value) * 0.5}em`)
  return <motion.b style={{ opacity, y }}>{children}</motion.b>
}

// What December counts right now: the old amount, nothing, the new amount.
export function Counter({ t, count, amounts }: { t: Messages; count: MotionValue<number>; amounts: readonly [string, string, string] }) {
  return <>
    <span className="cs-count-label">{t['landing.story.v.counted']}</span>
    <span className="cs-count">{amounts.map((amount, i) => <Amount key={amount} i={i} count={count}>{amount}</Amount>)}</span>
  </>
}

// The certificate the slips become: three months, one total, the check and the fine print.
export function CertificateFace({ t, period, rows, total, marks }: {
  t: Messages; period: string; rows: { month: string; amount: string }[]; total: string
  marks: { copy: Value; rows: Value[]; seal: Value; footer: Value }
}) {
  return <>
    <Copy slide={marks.copy} />
    <span className="cs-cert-sheet">
      <span className="cs-brand">{t.brand}</span>
      <span className="cs-qr"><svg viewBox="0 0 15 15" aria-hidden="true"><path d={qrPath} /></svg></span>
      <span className="cs-name">{t['landing.example.worker']}</span>
      <span className="cs-period">{period}</span>
      <span className="cs-rows">
        {rows.map((row, i) => <motion.span key={row.month} {...shown(marks.rows[i], 'cs-row')}><span>{row.month}</span><b>{row.amount}</b></motion.span>)}
      </span>
      <span className="cs-total"><span>{t['landing.story.v.total']}</span><b>{total}</b></span>
      <motion.span {...shown(marks.seal, 'cs-seal')}><CheckMark />{t['landing.step3.state']}</motion.span>
      <motion.span {...shown(marks.footer, 'cs-footer')}>{t['landing.story.v.footer']}</motion.span>
    </span>
  </>
}
