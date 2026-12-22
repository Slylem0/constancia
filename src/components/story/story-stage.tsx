'use client'

import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { Locale } from '../../i18n/catalogs'
import type { Messages } from '../core-controls'
import { money } from '../payment-values'
import { fitFrames, keyed, poseAt, sceneAt, WORLD, type Composition, type Fit, type Key, type Placement, type Stop, type Track } from './choreography'
import { plainSpaces, qrPath, sample, upper } from './story-visual'

// The wide layout of the landing's scroll story (spec 011 AC-10, AC-21, AC-22): one sticky stage, and
// the drawing changes side every scene, opposite its text (odd scenes on the right, even on the left).
//
//   scene 1  a week of cash (right)       scene 5  the slip joins a stack (right)
//   scene 2  the empty payslip (left)     scene 6  the stack becomes the certificate (left)
//   scene 3  the slip is written (right)  scene 7  the certificate says what it is not (right)
//   scene 4  Doña Luz confirms on her phone (left)
//
// Each scene's drawing sits on a frame fastened to the page beside its text (choreography.ts): it parks
// while the text is centered and otherwise scrolls with the page, so it keeps its distance from the
// texts above and below. Changes are sequenced: what leaves is gone before what arrives appears, and
// the one object that carries the story (the slip, then the stack, then the certificate) crosses through
// the empty middle column while the texts pass on either side. Positions are the center of an object's
// box in a fixed 1200 x 720 world, scaled to the stage. Layers move with `transform` and `opacity` only.

type Spec = { stops: Stop[]; opacity?: Key[] }
type Layer = Record<'x' | 'y' | 'scale' | 'rotate' | 'opacity', MotionValue<number>>

// Each frame's drawing: its origin and half-height (world units). The stage shrinks a drawing around its
// origin when the window leaves less room between the neighbouring texts.
const compositions: Composition[] = [
  { cx: 870, cy: 336, half: 100 }, // 1 week, right
  { cx: 330, cy: 360, half: 124 }, // 2 form, left
  { cx: 860, cy: 362, half: 118 }, // 3 slip and its stamp, right
  { cx: 320, cy: 360, half: 148 }, // 4 phone and slip, left
  { cx: 860, cy: 366, half: 196 }, // 5 stack and months, right
  { cx: 330, cy: 360, half: 188 }, // 6 certificate, left
  { cx: 870, cy: 360, half: 200 }, // 7 certificate, right
]
const gutter = 600 // the middle column, between the two text columns
const stack = { oct: [770, 225, -3], nov: [780, 285, 2], dec: [790, 345, -1] } as const
const pile = (rotate: number): Stop[] => [
  { at: 5.3, frame: 5, x: 780, y: 300, scale: 0.5, rotate },
  { at: 5.4, frame: 5, x: gutter, y: 300, scale: 0.5, rotate },
  { at: 5.55, frame: 6, x: gutter, y: 340, scale: 0.5, rotate, ease: 'linear' },
  { at: 5.65, frame: 6, x: 330, y: 360, scale: 0.45, rotate: 0 },
]
const pileOut: Key[] = [[5.6, 1], [5.68, 0]]
const stackSlip = (enter: number, from: readonly [number, number, number], at: readonly [number, number, number]): Spec => ({
  stops: [
    { at: enter, frame: 5, x: from[0], y: from[1], scale: 0.62, rotate: from[2] },
    { at: enter + 0.35, frame: 5, x: at[0], y: at[1], scale: 0.62, rotate: at[2] },
    { at: 5.15, frame: 5, x: at[0], y: at[1], scale: 0.62, rotate: at[2] },
    ...pile(at[2] * 2),
  ],
  opacity: [[enter, 0], [enter + 0.22, 1], ...pileOut],
})

const specs = {
  calendar: { stops: [{ at: 1, frame: 1, x: 870, y: 310 }], opacity: [[1.2, 1], [1.42, 0]] },
  form: {
    stops: [{ at: 1.55, frame: 2, x: 330, y: 396 }, { at: 1.85, frame: 2, x: 330, y: 360 }],
    opacity: [[1.55, 0], [1.8, 1], [2.2, 1], [2.42, 0]],
  },
  slip: {
    stops: [
      { at: 2.55, frame: 3, x: 860, y: 372, scale: 0.96, rotate: -6 },
      { at: 2.85, frame: 3, x: 860, y: 335, rotate: -2 },
      { at: 3.15, frame: 3, x: 860, y: 335, rotate: -2 },
      { at: 3.3, frame: 3, x: gutter, y: 335, scale: 0.9 },
      { at: 3.7, frame: 4, x: gutter, y: 330, scale: 0.9, ease: 'linear' },
      { at: 3.85, frame: 4, x: 440, y: 330 },
      { at: 4.15, frame: 4, x: 440, y: 330 },
      { at: 4.3, frame: 4, x: gutter, y: 330, scale: 0.8 },
      { at: 4.7, frame: 5, x: gutter, y: 260, scale: 0.7, ease: 'linear' },
      { at: 4.85, frame: 5, x: stack.oct[0], y: stack.oct[1], scale: 0.62, rotate: stack.oct[2] },
      { at: 5.15, frame: 5, x: stack.oct[0], y: stack.oct[1], scale: 0.62, rotate: stack.oct[2] },
      ...pile(-6),
    ],
    opacity: [[2.55, 0], [2.8, 1], ...pileOut],
  },
  nov: stackSlip(4.5, [960, 430, 10], stack.nov),
  dec: stackSlip(4.6, [1000, 470, -8], stack.dec),
  phone: {
    stops: [{ at: 3.5, frame: 4, x: 100, y: 360 }, { at: 3.75, frame: 4, x: 140, y: 360 }, { at: 4.15, frame: 4, x: 140, y: 360 }, { at: 4.4, frame: 4, x: 100, y: 360 }],
    opacity: [[3.5, 0], [3.72, 1], [4.15, 1], [4.38, 0]],
  },
  disputed: {
    stops: [{ at: 4.7, frame: 5, x: 1080, y: 300 }, { at: 4.95, frame: 5, x: 1030, y: 300, rotate: 3 }],
    opacity: [[4.7, 0], [4.85, 1], [5.1, 1], [5.3, 0]],
  },
  bar: { stops: [{ at: 4.6, frame: 5, x: 860, y: 490 }], opacity: [[4.6, 0], [4.8, 1], [5.1, 1], [5.3, 0]] },
  cert: {
    stops: [
      { at: 5.7, frame: 6, x: 330, y: 380, scale: 0.6 },
      { at: 5.85, frame: 6, x: 330, y: 360, scale: 0.64 },
      { at: 6.15, frame: 6, x: 330, y: 360, scale: 0.64 },
      // Scene 7's text column is wider (its actions sit on one row), so the certificate crosses right
      // of centre and smaller, between that column and scene 6's text.
      { at: 6.27, frame: 6, x: gutter + 72, y: 360, scale: 0.4 },
      { at: 6.73, frame: 7, x: gutter + 72, y: 360, scale: 0.4, ease: 'linear' },
      { at: 6.85, frame: 7, x: 870, y: 360, scale: 0.68 },
    ],
    opacity: [[5.7, 0], [5.84, 1]],
  },
} satisfies Record<string, Spec>

// Parts that fade or slide inside an object, keyed on the (smoothed) scene number.
const ramp = (from: number, until: number, start: number, end: number): Key[] => [[from, start], [until, end]]
const inner = {
  edge: ramp(3.7, 3.82, 1, 0), // the dashed edge of a slip only one person has written
  icon: ramp(3.88, 3.98, 0, 1), // the two-sheets mark once both have confirmed
  copy: ramp(3.85, 3.97, 0, 12), // the carbon copy slides out from behind the slip
  copyOpacity: ramp(3.85, 3.9, 0, 1),
  missing: ramp(1.7, 1.9, 0, 1),
  pencil: ramp(1.82, 1.96, 0, 1),
  declared: [[2.75, 0], [2.88, 1], [3.1, 1], [3.17, 0]] as Key[],
  confirmed: [[3.9, 0], [3.98, 1], [4.12, 1], [4.17, 0]] as Key[],
  phoneDone: ramp(3.78, 3.88, 0, 1),
  total: ramp(4.95, 5.02, 0, 1),
  rows: [0, 1, 2].map(i => ramp(5.75 + i * 0.04, 5.85 + i * 0.04, 0, 1)),
  seal: ramp(5.86, 5.96, 0, 1),
  scan: ramp(5.84, 5.94, 0, 1),
  certCopy: ramp(5.86, 5.98, 0, 12),
  certCopyOpacity: ramp(5.86, 5.92, 0, 1),
  footer: ramp(6.8, 6.92, 0, 1),
  fills: [0, 1, 2].map(i => ramp(4.72 + i * 0.06, 4.86 + i * 0.06, 0, 1)),
}

const markedDays = [0, 2, 4]
const cell = 72
const gap = 8
const note = (i: number, day: number): Spec => {
  const x = 870 - 280 + cell / 2 + day * (cell + gap)
  return {
    stops: [{ at: 1.05 + i * 0.05, frame: 1, x, y: 414 }, { at: 1.35 + i * 0.05, frame: 1, x: x + 90, y: 360 }],
    opacity: [[1.05 + i * 0.05, 1], [1.32 + i * 0.05, 0]],
  }
}

type Clock = { raw: MotionValue<number>; smooth: MotionValue<number>; tick: MotionValue<number>; placement: RefObject<Placement> }

function useTrack(clock: Clock, keys: Key[]) {
  return useTransform(clock.smooth, value => keyed(keys, value))
}

function useLayer(clock: Clock, spec: Spec): Layer {
  const { raw, smooth, tick, placement } = clock
  const pose = (values: number[]) => poseAt(spec.stops, values[0], values[1], placement.current)
  return {
    x: useTransform([raw, smooth, tick], (values: number[]) => pose(values).x),
    y: useTransform([raw, smooth, tick], (values: number[]) => pose(values).y),
    scale: useTransform([raw, smooth, tick], (values: number[]) => pose(values).scale),
    rotate: useTransform([raw, smooth, tick], (values: number[]) => pose(values).rotate),
    opacity: useTransform(smooth, value => spec.opacity ? keyed(spec.opacity, value) : 1),
  }
}

function Part({ clock, keys, className, children }: { clock: Clock; keys: Key[]; className: string; children?: ReactNode }) {
  return <motion.span className={className} style={{ opacity: useTrack(clock, keys) }}>{children}</motion.span>
}

function Box({ layer, w, h, name, visual, z, className, children }: {
  layer: Layer; w: number; h: number; name: string; visual: string; z: number; className: string; children: ReactNode
}) {
  return <motion.div className={`cs-obj ${className}`} data-object={name} data-visual={visual}
    style={{ ...layer, width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, zIndex: z }}>
    {children}
  </motion.div>
}

function Note({ clock, i, day }: { clock: Clock; i: number; day: number }) {
  const layer = useLayer(clock, note(i, day))
  return <motion.div className="cs-obj cs-note" data-object="cash" data-visual="week" style={{ ...layer, width: 64, height: 36, marginLeft: -32, marginTop: -18, zIndex: 2 }}>
    <svg viewBox="0 0 64 36" aria-hidden="true"><rect x="1.5" y="1.5" width="61" height="33" rx="3" /><circle cx="32" cy="18" r="8" /></svg>
  </motion.div>
}

function Slip({ clock, layer, date, amount, label, always }: {
  clock: Clock; layer: Layer; date: string; amount: string; label: string; always: boolean
}) {
  const copy = useTrack(clock, always ? [[1, 12]] : inner.copy)
  const copyOpacity = useTrack(clock, always ? [[1, 1]] : inner.copyOpacity)
  const edge = useTrack(clock, always ? [[1, 0]] : inner.edge)
  const icon = useTrack(clock, always ? [[1, 1]] : inner.icon)
  return <Box layer={layer} w={300} h={170} name={always ? 'stack-slip' : 'slip'} visual="slips" z={always ? 5 : 6} className="cs-slip">
    <motion.span className="cs-copy" style={{ x: copy, y: copy, opacity: copyOpacity }} />
    <span className="cs-sheet">
      <span className="cs-perf" />
      <span className="cs-label">{label}</span>
      <span className="cs-amount">{amount}</span>
      <span className="cs-date">{date}</span>
      <motion.span className="cs-edge" style={{ opacity: edge }} />
      <motion.span className="cs-twosheets" style={{ opacity: icon }}><i /><i /></motion.span>
    </span>
  </Box>
}

function Stamp({ slip, k, className, opacity, children }: {
  slip: Layer; k: MotionValue<number>; className: string; opacity: MotionValue<number>; children: ReactNode
}) {
  // Stamps are drawn in screen pixels, so their type keeps the app's size at any stage size. They sit
  // under the slip's left edge.
  const x = useTransform([slip.x, slip.scale, k], ([value, scale, fit]: number[]) => (value - 150 * scale) * fit)
  const y = useTransform([slip.y, slip.scale, k], ([value, scale, fit]: number[]) => (value + 85 * scale + 14) * fit)
  return <motion.p className={`receipt-status ${className} cs-stamp`} data-visual="slips" style={{ x, y, opacity }}>{children}</motion.p>
}

const idle: Placement = {
  track: { centers: [0, 1, 2, 3, 4, 5, 6], min: 0, max: 6 },
  k: 0.85,
  fits: compositions.map((): Fit => ({ shift: 0, fit: 1 })),
  compositions,
}

export function StoryStage({ t, locale, steps }: { t: Messages; locale: Locale; steps: RefObject<HTMLElement | null> }) {
  const root = useRef<HTMLDivElement>(null)
  const k = useMotionValue(idle.k)
  // `raw` is the scene number straight from the scroll position: frames use it, so they stay fastened
  // to the page. Everything else follows `smooth`, the same number through a spring. The page is
  // measured again whenever it changes size (fonts, window); `tick` tells the layers.
  const { scrollY } = useScroll()
  const tick = useMotionValue(0)
  const placement = useRef<Placement>(idle)
  const raw = useTransform([scrollY, tick], ([y]: number[]) => sceneAt(y, placement.current.track))
  const smooth = useSpring(raw, { stiffness: 170, damping: 32, mass: 0.6, restDelta: 0.00005, restSpeed: 0.0005 })
  const clock: Clock = { raw, smooth, tick, placement }

  const calendar = useLayer(clock, specs.calendar)
  const form = useLayer(clock, specs.form)
  const slip = useLayer(clock, specs.slip)
  const nov = useLayer(clock, specs.nov)
  const dec = useLayer(clock, specs.dec)
  const phone = useLayer(clock, specs.phone)
  const disputed = useLayer(clock, specs.disputed)
  const bar = useLayer(clock, specs.bar)
  const cert = useLayer(clock, specs.cert)
  const declared = useTrack(clock, inner.declared)
  const confirmed = useTrack(clock, inner.confirmed)
  const phoneDone = useTrack(clock, inner.phoneDone)
  const totalOpacity = useTrack(clock, inner.total)
  const fills = [useTrack(clock, inner.fills[0]), useTrack(clock, inner.fills[1]), useTrack(clock, inner.fills[2])]
  const rows = [useTrack(clock, inner.rows[0]), useTrack(clock, inner.rows[1]), useTrack(clock, inner.rows[2])]
  const seal = useTrack(clock, inner.seal)
  const scan = useTrack(clock, inner.scan)
  const certCopy = useTrack(clock, inner.certCopy)
  const certCopyOpacity = useTrack(clock, inner.certCopyOpacity)
  const footer = useTrack(clock, inner.footer)

  // Fit the world to the stage, find where each scene's text is centered, and fit each frame between
  // its neighbouring texts. Also say which scene is in view (read by tests and debugging).
  useLayoutEffect(() => {
    const node = root.current
    if (!node) return
    const measure = () => {
      const list = steps.current
      if (!list) return
      const fitted = Math.min(node.clientWidth / WORLD.w, (node.clientHeight * 0.9) / WORLD.h)
      node.style.setProperty('--k', String(fitted))
      k.set(fitted)
      const viewport = node.clientHeight || window.innerHeight
      const texts = [...list.querySelectorAll<HTMLElement>('.story-text')].map(text => text.getBoundingClientRect())
      if (texts.length < 2) return
      const top = list.getBoundingClientRect().top + window.scrollY
      const track: Track = {
        centers: texts.map(box => box.top + window.scrollY + box.height / 2 - viewport / 2),
        min: top,
        max: top + list.offsetHeight - viewport,
      }
      const fits = fitFrames({ track, texts: texts.map(box => box.height), viewport, k: fitted, compositions })
      placement.current = { track, k: fitted, fits, compositions }
      tick.set(tick.get() + 1)
      if (!smooth.isAnimating()) smooth.jump(raw.get())
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(node)
    watcher.observe(document.body)
    void document.fonts?.ready.then(measure)
    return () => watcher.disconnect()
  }, [k, tick, steps, raw, smooth])
  useMotionValueEvent(smooth, 'change', value => {
    if (!root.current) return
    root.current.dataset.scene = String(Math.round(value))
    root.current.dataset.at = value.toFixed(3)
  })

  const utc = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
  const at = (month: number, day = 1) => Date.UTC(sample.year, month, day)
  const amount = money(sample.amount, 'COP', locale)
  const total = money(sample.total, 'COP', locale)
  const dates = [0, 1, 2].map(n => utc({ month: 'long', day: 'numeric' }).format(at(sample.firstMonth + n, sample.payDay)))
  const months = [0, 1, 2].map(n => upper(utc({ month: 'long' }).format(at(sample.firstMonth + n)), locale))
  const week = Array.from({ length: 7 }, (_, i) => ({ name: utc({ weekday: 'short' }).format(at(sample.firstMonth, 12 + i)), number: 12 + i }))
  const period = plainSpaces(utc({ month: 'short', year: 'numeric' }).formatRange(at(sample.firstMonth), at(sample.firstMonth + 2)))
  const received = t['landing.example.label']

  return <div className="cs-root" ref={root} data-scene="1" data-at="1.000" style={{ '--k': idle.k } as CSSProperties}>
    <div className="cs-world">
      <Box layer={calendar} w={560} h={140} name="calendar" visual="week" z={1} className="cs-calendar">
        <span className="cs-month">{upper(utc({ month: 'long', year: 'numeric' }).format(at(sample.firstMonth)), locale)}</span>
        <span className="cs-days">
          {week.map((day, i) => <span key={day.number} className={`cs-day${markedDays.includes(i) ? ' marked' : ''}`}>
            <span>{day.name}</span><b>{day.number}</b>
          </span>)}
        </span>
      </Box>
      {markedDays.map((day, i) => <Note key={day} clock={clock} i={i} day={day} />)}

      <Box layer={form} w={560} h={240} name="form" visual="form" z={1} className="cs-form">
        <span className="cs-form-title">{t['landing.story.v.form']}</span>
        <span className="cs-form-label">{t['landing.story.v.payslip']}</span>
        <span className="cs-field">
          <Part clock={clock} keys={inner.missing} className="cs-missing" />
          <Part clock={clock} keys={inner.pencil} className="cs-pencil">{t['landing.story.v.nothing']}</Part>
        </span>
      </Box>

      <Box layer={disputed} w={190} h={150} name="disputed" visual="slips" z={3} className="cs-disputed">
        <b>{t['landing.story.v.disputed']}</b>
        <span>{t['landing.story.v.notCounted']}</span>
      </Box>
      <Slip clock={clock} layer={dec} date={dates[2]} amount={amount} label={received} always />
      <Slip clock={clock} layer={nov} date={dates[1]} amount={amount} label={received} always />
      <Slip clock={clock} layer={slip} date={dates[0]} amount={amount} label={received} always={false} />

      <Box layer={phone} w={150} h={290} name="phone" visual="phone" z={4} className="cs-phone">
        <span className="cs-screen">
          <span className="cs-mini" />
          <span className="cs-line" /><span className="cs-line short" />
          <span className="cs-button"><motion.span className="done" style={{ opacity: phoneDone }} />
            <svg viewBox="0 0 40 30" aria-hidden="true"><polyline points="8,16 17,24 32,7" /></svg>
          </span>
        </span>
      </Box>

      <Box layer={bar} w={600} h={130} name="months" visual="slips" z={2} className="cs-bar">
        {months.map((month, i) => <span key={month} className="cs-month-cell">
          <span className="cs-track"><motion.span className="cs-fill" style={{ scaleX: fills[i] }} /></span>
          <span>{month}</span>
        </span>)}
        <motion.span className="cs-bar-total" style={{ opacity: totalOpacity }}>{t['landing.story.v.total']}: <b>{total}</b></motion.span>
      </Box>

      <Box layer={cert} w={440} h={580} name="certificate" visual="certificate" z={7} className="cs-cert">
        <motion.span className="cs-copy" style={{ x: certCopy, y: certCopy, opacity: certCopyOpacity }} />
        <span className="cs-cert-sheet">
          <span className="cs-brand">{t.brand}</span>
          <span className="cs-qr">
            <svg viewBox="0 0 15 15" aria-hidden="true"><path d={qrPath} /></svg>
            <motion.svg className="cs-scan" viewBox="0 0 100 100" aria-hidden="true" style={{ opacity: scan }}>
              <path d="M2 18V2h16M82 2h16v16M98 82v16H82M18 98H2V82" />
            </motion.svg>
          </span>
          <span className="cs-name">{t['landing.example.worker']}</span>
          <span className="cs-period">{period}</span>
          <span className="cs-rows">
            {months.map((month, i) => <motion.span key={month} className="cs-row" style={{ opacity: rows[i] }}>
              <span>{month}</span><b>{amount}</b>
            </motion.span>)}
          </span>
          <span className="cs-total"><span>{t['landing.story.v.total']}</span><b>{total}</b></span>
          <motion.span className="cs-seal" style={{ opacity: seal }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="4,13 10,19 20,6" /></svg>{t['landing.step3.state']}
          </motion.span>
          <motion.span className="cs-footer" style={{ opacity: footer }}>{t['landing.story.v.footer']}</motion.span>
        </span>
      </Box>
    </div>

    <div className="cs-overlay">
      <Stamp slip={slip} k={k} className="declared" opacity={declared}>
        <span className="status-icon" aria-hidden="true" />{t['landing.hero.state1']}
      </Stamp>
      <Stamp slip={slip} k={k} className="confirmed" opacity={confirmed}>
        <span className="status-icon" aria-hidden="true" />{t['landing.step2.state']}
      </Stamp>
    </div>
  </div>
}
