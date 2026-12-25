import type { CSSProperties, ReactNode } from 'react'
import type { Locale } from '../../i18n/catalogs'
import type { Messages } from '../core-controls'
import { money } from '../payment-values'
import { qrPath } from './qr'
import { plainSpaces, sample, upper } from './sample'
import { CertificateFace, CheckMark, SlipFace } from './sheet'

// One scene's own drawing, for the phone and static layouts of the landing's scroll story (spec 011).
// The main object is already there when the drawing comes on screen; only what the scene adds arrives
// (".sv-p" in src/app/layout.css, opacity and transform). It is the same paper as on the wide stage
// (sheet.tsx) at sizes made for a narrow column. The focal scene has its own drawing, focal-visual.tsx.
// Decorative: the scene text next to it says everything it shows.
const arrive = 'sv-p sv-arrive'
const after = (delay: number) => ({ '--d': `${delay}ms` }) as CSSProperties

function Stamp({ kind, leaves, children }: { kind: 'declared' | 'confirmed'; leaves?: boolean; children: ReactNode }) {
  return <span className={`receipt-status ${kind} sv-stamp sv-p sv-${leaves ? 'leave' : 'arrive'}`}>
    <span className="status-icon" aria-hidden="true" />{children}
  </span>
}

export function StoryVisual({ n, arrived, t, locale }: { n: number; arrived: boolean; t: Messages; locale: Locale }) {
  const scene = arrived ? n : n - 1
  return <div className={`sv sv-${n}`} data-scene={scene} style={{ '--s': scene, '--n': n } as CSSProperties}>
    <Drawing n={n} t={t} locale={locale} />
  </div>
}

function Drawing({ n, t, locale }: { n: number; t: Messages; locale: Locale }) {
  const utc = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
  const at = (month: number, day = 1) => Date.UTC(sample.year, month, day)
  const amount = money(sample.amount, 'COP', locale)
  const total = money(sample.total, 'COP', locale)
  const months = [0, 1, 2].map(i => ({
    month: upper(utc({ month: 'long' }).format(at(sample.firstMonth + i)), locale),
    amount: i === 2 ? money(sample.corrected, 'COP', locale) : amount,
  }))
  const date = utc({ month: 'long', day: 'numeric' }).format(at(sample.firstMonth, sample.payDay))
  const period = plainSpaces(utc({ month: 'short', year: 'numeric' }).formatRange(at(sample.firstMonth), at(sample.firstMonth + 2)))

  if (n === 1) return <div className="cs-calendar">
    <span className="cs-month">{upper(utc({ month: 'long', year: 'numeric' }).format(at(sample.firstMonth)), locale)}</span>
    <span className="cs-days">
      {Array.from({ length: 7 }, (_, i) => <span key={i} className={`cs-day${i < 5 && i % 2 === 0 ? ' marked' : ''}`}>
        <span>{utc({ weekday: 'short' }).format(at(sample.firstMonth, 12 + i))}</span><b>{12 + i}</b>
        {i < 5 && i % 2 === 0 && <span className={`cs-note ${arrive}`} style={after(150 + i * 70)}>
          <svg viewBox="0 0 64 36"><rect x="1.5" y="1.5" width="61" height="33" rx="3" /><circle cx="32" cy="18" r="8" /></svg>
        </span>}
      </span>)}
    </span>
  </div>

  if (n === 2) return <div className="cs-form">
    <span className="cs-form-title">{t['landing.story.v.form']}</span>
    <span className="cs-filled"><i /><i /></span>
    <span className="cs-form-label">{t['landing.story.v.payslip']}</span>
    <span className="cs-field">
      <span className={`cs-missing ${arrive}`} style={after(150)} />
      <span className="cs-pencil"><span className={arrive} style={after(400)}>{t['landing.story.v.nothing']}</span></span>
    </span>
  </div>

  if (n === 3) return <>
    <div className="cs-slip">
      <SlipFace t={t} date={date} amount={amount} marks={{ marisol: 'arrive', luz: 0, edge: 1, copy: 0, written: 'arrive' }} />
    </div>
    <div className="sv-stamps"><Stamp kind="declared">{t['landing.hero.state1']}</Stamp></div>
  </>

  if (n === 4) return <>
    <div className="cs-slip">
      <SlipFace t={t} date={date} amount={amount} marks={{ marisol: 1, luz: 'arrive', edge: 'leave', copy: 'arrive' }} />
    </div>
    <div className="sv-below">
      <div className="sv-stamps">
        <Stamp kind="declared" leaves>{t['landing.hero.state1']}</Stamp>
        <Stamp kind="confirmed">{t['landing.step2.state']}</Stamp>
      </div>
      <div className="cs-phone">
        <span className="cs-screen">
          <span className="cs-mini"><b>{amount}</b></span>
          <span className="cs-button"><span>{t['landing.hero.step2']}</span><span className={`done ${arrive}`}><CheckMark /></span></span>
        </span>
      </div>
    </div>
  </>

  if (n === 6) return <div className="sv-ledger">
    {months.map((row, i) => <div key={row.month} className="sv-entry">
      <span className="cs-copy sv-out" />
      <span className="sv-entry-sheet"><span>{row.month}</span><b>{row.amount}</b><span className={`sv-counted ${arrive}`} style={after(150 + i * 130)}><CheckMark /></span></span>
    </div>)}
    <div className={`sv-sum ${arrive}`} style={after(560)}><span>{t['landing.story.v.total']}</span><b>{total}</b></div>
  </div>

  const certificate = (footer: 0 | 'arrive') => <div className="cs-cert sv-cert">
    <CertificateFace t={t} period={period} total={total} rows={months} marks={{ copy: 1, rows: [1, 1, 1], seal: footer ? 1 : 0, footer }} />
  </div>
  if (n === 7) return <>
    {certificate(0)}
    <div className="cs-phone cs-landlord">
      <span className="cs-screen">
        <span className="cs-qr">
          <svg viewBox="0 0 15 15"><path d={qrPath} /></svg>
          <span className={`cs-scan ${arrive}`}><svg viewBox="0 0 100 100"><path d="M2 18V2h16M82 2h16v16M98 82v16H82M18 98H2V82" /></svg></span>
        </span>
        <span className={`cs-matches ${arrive}`} style={after(450)}><CheckMark />{t['landing.step3.state']}</span>
      </span>
    </div>
  </>
  return certificate('arrive')
}
