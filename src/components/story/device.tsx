'use client'

import { motion, useTransform, type MotionValue } from 'motion/react'
import type { ReactNode } from 'react'
import type { Locale } from '../../i18n/catalogs'
import type { Messages } from '../core-controls'
import { qrPath } from './qr'
import { sample } from './sample'
import { CheckMark, Copy, shown, Signer, type Value } from './sheet'

// The phone of the scroll story (spec 011 AC-28, AC-29): one device, drawn once, in Margaret's hand in
// scene 4 and in the landlord's in scene 7. It shows the app's own words. Sizes are multiples of `--p`,
// so the same device fits the wide stage and a phone's column (src/app/layout.css, "The phone").

// A part whose place depends on how far it has come (0 to 1). On a phone's own drawing the class
// (".sv-aim", ".sv-sheet") says the same thing in CSS.
type Place = (progress: number) => string
function Moves({ by, place, css, className, children }: { by: Value; place: Place; css: string; className: string; children?: ReactNode }) {
  if (typeof by === 'string') return <span className={`${className} sv-p ${css}`}>{children}</span>
  if (typeof by === 'number') return <span className={className} style={{ transform: place(by) }}>{children}</span>
  return <Scrubbed by={by} place={place} className={className}>{children}</Scrubbed>
}
function Scrubbed({ by, place, className, children }: { by: MotionValue<number>; place: Place; className: string; children?: ReactNode }) {
  const transform = useTransform(by, place)
  return <motion.span className={className} style={{ transform }}>{children}</motion.span>
}
const settle = (value: number) => 1 - (1 - value) ** 3

function Device({ locale, hour, children }: { locale: Locale; hour: number; children: ReactNode }) {
  const time = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(Date.UTC(sample.year, sample.firstMonth, sample.payDay, hour, 12))
  return <span className="ph">
    <i className="ph-key" /><i className="ph-key long" />
    <span className="ph-bezel">
      <span className="ph-screen">
        {children}
        <span className="ph-status">
          <b>{time}</b>
          <svg viewBox="0 0 34 10" aria-hidden="true">
            <path d="M0 7h2v3H0zM3.5 5h2v5h-2zM7 2.5h2V10H7zM10.5 0h2v10h-2z" />
            <rect className="ph-cell" x="17.6" y="0.6" width="13.8" height="8.8" rx="2.4" /><rect x="19.2" y="2.2" width="8.2" height="5.6" rx="1" /><path d="M32.4 3.4h1.2v3.2h-1.2z" />
          </svg>
        </span>
        <i className="ph-home" />
      </span>
      <i className="ph-camera" />
      <i className="ph-shine" />
    </span>
  </span>
}

// Margaret's screen: the app asks her to review the payment. `touch` is her finger, `press` the button
// going down, `done` the app's answer.
export function ConfirmPhone({ t, locale, date, amount, marks }: {
  t: Messages; locale: Locale; date: string; amount: string
  marks: { touch: Value; press: Value; done: Value; edge: Value; copy: Value }
}) {
  return <Device locale={locale} hour={18}>
    <span className="pc">
      <span className="pc-brand">{t.brand}</span>
      <span className="pc-title">{t.reviewPayment}</span>
      <span className="pc-card">
        <Copy slide={marks.copy} by={5} />
        <span className="pc-sheet">
          <span className="pc-row"><span>{t['landing.example.label']}</span></span>
          <b className="pc-amount">{amount}</b>
          <span className="pc-row">{date}</span>
          <span className="pc-signers">
            <Signer name={t['landing.example.worker']} on={1} />
            <Signer name={t['landing.example.client']} on={marks.done} />
          </span>
          <motion.span {...shown(marks.edge, 'cs-edge')} />
        </span>
      </span>
      <span className="pc-actions">
        <Moves by={marks.press} css="sv-press" className="pc-button" place={value => `scale(${(1 - 0.055 * value).toFixed(4)})`}>
          <span className="pc-ask">{t.confirmPayment}</span>
          <motion.span {...shown(marks.done, 'pc-done')}><CheckMark />{t.confirmedMessage}</motion.span>
        </Moves>
        <span className="pc-other">{t.doesntMatch}</span>
        <motion.span {...(marks.touch === 'arrive' ? { className: 'pc-touch' } : shown(marks.touch, 'pc-touch'))} />
      </span>
    </span>
  </Device>
}

// The landlord's screen: the camera finds the certificate's code, then the record answers.
export function ScanPhone({ t, locale, period, total, marks }: {
  t: Messages; locale: Locale; period: string; total: string
  marks: { aim: Value; lock: Value; result: Value }
}) {
  return <Device locale={locale} hour={10}>
    <span className="sc">
      <Moves by={marks.aim} css="sv-aim" className="sc-paper" place={value => {
        const left = 1 - settle(value)
        return `translate(${(-16 * left).toFixed(2)}%, ${(15 * left).toFixed(2)}%) rotate(${(-11 * left - 2).toFixed(2)}deg) scale(${(1 - 0.16 * left).toFixed(4)})`
      }}>
        <span className="cs-qr"><svg viewBox="0 0 15 15" aria-hidden="true"><path d={qrPath} /></svg></span>
        <span className="sc-name">{t['landing.example.worker']}</span>
        <span className="sc-lines"><i /><i /><i /></span>
      </Moves>
      <motion.span {...shown(marks.lock, 'sc-lock')}>
        <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M3 24V11a8 8 0 0 1 8-8h13M76 3h13a8 8 0 0 1 8 8v13M97 76v13a8 8 0 0 1-8 8H76M24 97H11a8 8 0 0 1-8-8V76" /></svg>
      </motion.span>
      <Moves by={marks.result} css="sv-sheet" className="sc-result" place={value => `translateY(${(104 * (1 - settle(value))).toFixed(2)}%)`}>
        <span className="sc-verdict"><i><CheckMark /></i>{t['landing.step3.state']}</span>
        <span className="sc-who">{t['demo.name.marisol']}<span>{period}</span></span>
        <span className="sc-total"><span>{t['landing.story.v.total']}</span><b>{total}</b></span>
      </Moves>
    </span>
  </Device>
}

// A banknote: a paper tint, a double frame and an engraved rosette. It is nobody's real currency.
export function Banknote() {
  return <svg viewBox="0 0 92 54" aria-hidden="true">
    <rect className="bn-paper" x="0.75" y="0.75" width="90.5" height="52.5" rx="2.5" />
    <rect className="bn-frame" x="5" y="5" width="82" height="44" rx="1.5" />
    <g className="bn-rosette">{Array.from({ length: 9 }, (_, i) => <ellipse key={i} cx="46" cy="27" rx="17" ry="6.2" transform={`rotate(${i * 20} 46 27)`} />)}</g>
    <circle className="bn-seal" cx="46" cy="27" r="4.4" />
    <path className="bn-frame" d="M11 12h11M11 16h7M81 42H70M81 38h-7" />
  </svg>
}
