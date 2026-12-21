import type { CSSProperties } from 'react'
import type { Locale } from '../../i18n/catalogs'
import type { Messages } from '../core-controls'
import { money } from '../payment-values'

// The drawing behind the landing's scroll story (spec 011 AC-8 to AC-14), in the receipt-book
// identity of DESIGN.md: flat shapes, ruled paper, a carbon copy only where two parties confirmed.
//
// One drawing shows the same desk at any scene from 0 (empty) to 7 (finished). Each part says in
// which scenes it is visible (`from` to `to`); CSS turns the scene number (`--s`) into opacity and
// a small move, so a scene change only ever animates `opacity` and `transform`. The same component
// serves the sticky stage (scene follows the scroll) and the per-scene figures on a phone (drawn one
// scene behind, then moved to its own scene as it enters the viewport). It is decorative: the
// scene text next to it says everything it shows.
//
// The focal moment is scene 4: the carbon copy slides out from behind the slip when the payer
// confirms, the same "click" DESIGN.md section 4 gives the app. Everything else only arrives.
//   1  a week of work paid in cash
//   2  the cash leaves; the landlord's payslip field stays empty
//   3  Marisol writes the payment down
//   4  Doña Luz confirms on her phone
//   5  confirmed payments stack, a disputed one is set aside
//   6  they become one certificate with a QR code
//   7  the certificate says it is not from the government or a bank

export const sample = { amount: 10000000, total: 30000000, firstMonth: 9, payDay: 14, year: 2026 }
export const lastScene = 7

type Part = { from: number; to?: number; delay?: number; exit?: number; rise?: number }
const part = ({ from, to = lastScene, delay, exit, rise }: Part, className = '', style: CSSProperties = {}) => ({
  className: `sv-p ${className}`.trim(),
  style: {
    '--from': from, '--to': to,
    ...(delay !== undefined && { '--d': `${delay}ms` }),
    ...(exit !== undefined && { '--dx': `${exit}ms` }),
    ...(rise !== undefined && { '--rise': `${rise}px` }),
    ...style,
  } as CSSProperties,
})
const place = (x: number, y: number, w = 360, h = 320) =>
  ({ left: `${(x / w * 100).toFixed(2)}%`, top: `${(y / h * 100).toFixed(2)}%` })

// A QR-like block: three finder squares and a fixed scatter of modules. Decorative, not a code.
const qrSize = 15
export const qrPath = (() => {
  const cells = Array.from({ length: qrSize }, () => Array<boolean>(qrSize).fill(false))
  let seed = 11
  for (const row of cells) for (let x = 0; x < qrSize; x++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    row[x] = (seed >> 16) % 3 === 0
  }
  for (const [ox, oy] of [[0, 0], [8, 0], [0, 8]]) {
    for (let dy = -1; dy <= 7; dy++) for (let dx = -1; dx <= 7; dx++) {
      const x = ox + dx, y = oy + dy
      if (x < 0 || y < 0 || x >= qrSize || y >= qrSize) continue
      const inside = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6
      const ring = dx === 0 || dx === 6 || dy === 0 || dy === 6
      const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4
      cells[y][x] = inside && (ring || core)
    }
  }
  return cells.flatMap((row, y) => row.flatMap((on, x) => on ? [`M${x} ${y}h1v1h-1z`] : [])).join('')
})()

// Greedy wrap for the few labels that sit in a narrow box (SVG text does not wrap by itself).
function lines(label: string, max: number) {
  const out: string[] = []
  for (const word of label.split(' ')) {
    const last = out.length - 1
    if (last >= 0 && out[last].length + 1 + word.length <= max) out[last] += ` ${word}`
    else out.push(word)
  }
  return out
}

// Node and browsers put different space characters around the dash of a date range. One plain space keeps
// the server and client text identical, so React can hydrate it.
export const plainSpaces = (text: string) => text.replace(/[\u2009\u202f]/g, ' ')
export const upper = (value: string, locale: Locale) => value.charAt(0).toLocaleUpperCase(locale) + value.slice(1)

export function StoryVisual({ scene, t, locale }: { scene: number; t: Messages; locale: Locale }) {
  const utc = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
  const at = (month: number, day = 1) => Date.UTC(sample.year, month, day)
  const amount = money(sample.amount, 'COP', locale)
  const total = money(sample.total, 'COP', locale)
  const day = utc({ month: 'long', day: 'numeric' }).format(at(sample.firstMonth, sample.payDay))
  const months = [0, 1, 2].map(n => upper(utc({ month: 'long' }).format(at(sample.firstMonth + n)), locale))
  const week = Array.from({ length: 7 }, (_, i) => ({
    name: utc({ weekday: 'short' }).format(at(sample.firstMonth, 12 + i)),
    number: 12 + i,
  }))
  const period = plainSpaces(utc({ month: 'short', year: 'numeric' }).formatRange(at(sample.firstMonth), at(sample.firstMonth + 2)))
  const marked = [0, 2, 4]
  const seal = t['landing.step3.state']

  return <div className="sv" data-scene={scene} style={{ '--s': scene } as CSSProperties}>
    <svg className="sv-svg" viewBox="0 0 360 320" focusable="false">
      {/* 1 and 2: a week of work. Three days are marked; the cash under them leaves in scene 2. */}
      <g {...part({ from: 1, to: 2 })}>
        <text className="sv-t sv-muted" x="15" y="28">{upper(utc({ month: 'long', year: 'numeric' }).format(at(sample.firstMonth)), locale)}</text>
        {week.map(d => <rect key={d.number} className="sv-day" x={15 + (d.number - 12) * 48} y="44" width="42" height="60" rx="3" />)}
        {marked.map((i, k) => <rect key={i} {...part({ from: 1, to: 2, delay: 300 + k * 140, rise: 0 }, 'sv-day sv-marked')}
          x={15 + i * 48} y="44" width="42" height="60" rx="3" />)}
        {week.map((d, i) => <g key={d.number}>
          <text className="sv-t sv-muted" x={36 + i * 48} y="66" textAnchor="middle">{d.name}</text>
          <text className="sv-t sv-bold" x={36 + i * 48} y="91" textAnchor="middle">{d.number}</text>
        </g>)}
      </g>
      {marked.map((i, k) => <g key={`mark${i}`}>
        <g {...part({ from: 1, to: 1, delay: 560 + k * 140, exit: k * 90, rise: 8 }, 'sv-cash')}>
          <rect className="sv-note" x={17 + i * 48} y="116" width="38" height="20" rx="2" />
          <rect className="sv-note" x={19 + i * 48} y="112" width="38" height="20" rx="2" />
          <circle className="sv-note-mark" cx={38 + i * 48} cy="122" r="4.5" />
        </g>
      </g>)}

      {/* 2: the landlord's form. The payslip field stays empty. */}
      <g {...part({ from: 2, to: 2, delay: 200, rise: 22 })}>
        <rect className="sv-sheet" x="15" y="160" width="330" height="140" rx="3" />
        <text className="sv-t sv-d sv-title" x="31" y="187">{t['landing.story.v.form']}</text>
        <line className="sv-rule" x1="31" y1="197" x2="329" y2="197" />
        <text className="sv-t sv-bold sv-muted" x="31" y="222">{t['landing.story.v.payslip']}</text>
        <rect className="sv-field" x="31" y="234" width="298" height="42" rx="3" />
        <rect {...part({ from: 2, to: 2, delay: 500, rise: 0 }, 'sv-missing')} x="31" y="234" width="298" height="42" rx="3" />
        <g {...part({ from: 2, to: 2, delay: 800, rise: 4 })}>
          <text className="sv-t sv-pencil" x="46" y="261" transform="rotate(-2 46 261)">{t['landing.story.v.nothing']}</text>
        </g>
      </g>

      {/* 3 and 4: the slip. Dashed while only Marisol has written it; solid, with its carbon copy,
          once Doña Luz confirms. */}
      <g {...part({ from: 3, to: 4, delay: 150, rise: 20 })}>
        <g {...part({ from: 4, to: 4, delay: 650, rise: 0 }, 'sv-copy sv-copy-4')}>
          <rect className="sv-carbon" x="20" y="84" width="240" height="130" rx="3" />
        </g>
        <rect className="sv-sheet" x="20" y="84" width="240" height="130" rx="3" />
        <rect {...part({ from: 3, to: 3, rise: 0, exit: 650 }, 'sv-declared-edge')} x="21" y="85" width="238" height="128" rx="2" />
        <line className="sv-perforation" x1="44" y1="94" x2="44" y2="204" />
        <text className="sv-t sv-muted" x="58" y="116">{t['landing.example.label']}</text>
        <text className="sv-t sv-d sv-amount" x="58" y="160">{amount}</text>
        <text className="sv-t sv-muted" x="58" y="192">{day}</text>
      </g>

      {/* 4: Doña Luz's phone. The button turns green, then the copy slides out. */}
      <g {...part({ from: 4, to: 4, delay: 100, rise: 24 })}>
        <rect className="sv-phone" x="270" y="60" width="76" height="152" rx="10" />
        <rect className="sv-screen" x="277" y="76" width="62" height="120" rx="3" />
        <line className="sv-speaker" x1="296" y1="68" x2="320" y2="68" />
        <rect className="sv-phone-slip" x="283" y="88" width="50" height="46" />
        <line className="sv-phone-line" x1="289" y1="102" x2="327" y2="102" />
        <line className="sv-phone-line" x1="289" y1="114" x2="311" y2="114" />
        <rect className="sv-button" x="283" y="150" width="50" height="32" rx="5" />
        <g {...part({ from: 4, to: 4, delay: 500, rise: 0 })}>
          <rect className="sv-button-done" x="283" y="150" width="50" height="32" rx="5" />
          <polyline className="sv-check" points="298,166 305,173 319,158" />
        </g>
      </g>

      {/* 5: months add up. Each confirmed payment is a slip with its copy; the disputed one is set aside. */}
      {months.map((month, i) => <g key={month}
        {...part({ from: 5, to: 5, delay: i * 130, exit: i * 50, rise: 18 }, 'sv-stack', { '--ky': `${[107, 43, -21][i]}px` } as CSSProperties)}>
        <rect className="sv-carbon" x="21" y={17 + i * 64} width="204" height="52" rx="3" />
        <rect className="sv-sheet" x="16" y={12 + i * 64} width="204" height="52" rx="3" />
        <text className="sv-t sv-muted" x="30" y={33 + i * 64}>{month}</text>
        <text className="sv-t sv-d sv-amount-s" x="30" y={55 + i * 64}>{amount}</text>
        <rect className="sv-icon-copy" x="191" y={28 + i * 64} width="12" height="16" rx="2" />
        <rect className="sv-icon-sheet" x="188" y={25 + i * 64} width="12" height="16" rx="2" />
      </g>)}
      <g {...part({ from: 5, to: 5, delay: 520, rise: 0 }, 'sv-aside')}>
        <rect className="sv-disputed" x="244" y="12" width="100" height="116" rx="3" />
        <text className="sv-t sv-bold sv-disputed-text" x="256" y="38">
          {lines(t['landing.story.v.disputed'], 10).map((row, i) => <tspan key={row} x="256" dy={i ? 17 : 0}>{row}</tspan>)}
        </text>
        <line className="sv-rule" x1="256" y1="76" x2="332" y2="76" />
        <text className="sv-t sv-muted" x="256" y="98">
          {lines(t['landing.story.v.notCounted'], 10).map((row, i) => <tspan key={row} x="256" dy={i ? 17 : 0}>{row}</tspan>)}
        </text>
      </g>
      <g {...part({ from: 5, to: 5, delay: 380, rise: 12 }, 'sv-bar')}>
        {months.map((month, i) => <g key={month}>
          <rect className="sv-track" x={16 + i * 110} y="214" width="100" height="22" rx="3" />
          <rect {...part({ from: 5, to: 5, delay: 600 + i * 160, rise: 0 }, 'sv-fill')}
            x={16 + i * 110} y="214" width="100" height="22" rx="3" />
          <text className="sv-t sv-muted" x={66 + i * 110} y="258" textAnchor="middle">{month}</text>
        </g>)}
        <text className="sv-t sv-muted" x="16" y="296">{t['landing.story.v.total']}: <tspan className="sv-bold sv-ink">{total}</tspan></text>
      </g>

      {/* 6 and 7: the certificate. It has its copy because two parties confirmed. */}
      <g {...part({ from: 6, delay: 200, rise: 26 }, 'sv-cert')}>
        <g {...part({ from: 6, delay: 650, rise: 0 }, 'sv-copy sv-copy-6')}>
          <rect className="sv-carbon" x="16" y="10" width="250" height="288" rx="3" />
        </g>
        <rect className="sv-sheet" x="16" y="10" width="250" height="288" rx="3" />
        <text className="sv-t sv-d sv-brand" x="32" y="38">{t.brand}</text>
        <g transform="translate(214 20) scale(2.6)">
          <path className="sv-qr" d={qrPath} />
        </g>
        <g {...part({ from: 6, delay: 800, rise: 0 }, 'sv-scan')}>
          <path d="M210 22v-6h6M251 16h6v6M257 57v6h-6M216 63h-6v-6" />
        </g>
        <text className="sv-t sv-d sv-name" x="32" y="88">{t['landing.example.worker']}</text>
        <text className="sv-t sv-muted" x="32" y="108">{period}</text>
        {months.map((month, i) => <g key={month} {...part({ from: 6, delay: 450 + i * 110, rise: 8 })}>
          <line className="sv-rule" x1="32" y1={118 + i * 24} x2="250" y2={118 + i * 24} />
          <text className="sv-t" x="32" y={136 + i * 24}>{month}</text>
          <text className="sv-t sv-bold" x="250" y={136 + i * 24} textAnchor="end">{amount}</text>
        </g>)}
        <line className="sv-rule-strong" x1="32" y1="194" x2="250" y2="194" />
        <text className="sv-t sv-muted" x="32" y="212">{t['landing.story.v.total']}</text>
        <text className="sv-t sv-d sv-total" x="32" y="236">{total}</text>
        <g {...part({ from: 6, delay: 900, rise: 8 })}>
          <rect className="sv-seal" x="32" y="246" width="218" height="26" rx="3" />
          <polyline className="sv-seal-check" points="40,260 45,265 54,254" />
          <text className="sv-t sv-bold sv-seal-text" x="62" y="264">{seal}</text>
        </g>
        <g {...part({ from: 7, delay: 150, rise: 0 })}>
          <text className="sv-t sv-muted sv-footer" x="141" y="289" textAnchor="middle">{t['landing.story.v.footer']}</text>
        </g>
      </g>
    </svg>

    {/* Stamps are HTML so they keep the app's exact size and wording at any drawing size. */}
    <p {...part({ from: 3, to: 3, delay: 400, exit: 450, rise: 6 }, 'receipt-status declared sv-stamp', place(20, 228))}>
      <span className="status-icon" aria-hidden="true" />{t['landing.hero.state1']}
    </p>
    <p {...part({ from: 4, to: 4, delay: 650, rise: 6 }, 'receipt-status confirmed sv-stamp', place(20, 228))}>
      <span className="status-icon" aria-hidden="true" />{t['landing.step2.state']}
    </p>
  </div>
}
