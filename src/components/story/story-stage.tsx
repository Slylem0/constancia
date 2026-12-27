'use client'

import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { Locale } from '../../i18n/catalogs'
import type { Messages } from '../core-controls'
import { sampleMoney } from '../payment-values'
import { beatAt, fitFrames, keyed, poseAt, sceneAt, WORLD, type Composition, type Fit, type Key, type Placement, type Stop, type Track } from './choreography'
import { Banknote, ConfirmPhone, ScanPhone } from './device'
import { CertificateFace, confirmedMarks, Counter, DecemberFace, SlipFace, useCorrection } from './sheet'
import { plainSpaces, sample, upper } from './sample'

// The wide layout of the landing's scroll story (spec 011 AC-10, AC-21, AC-22, AC-24, AC-26): one sticky
// stage, and the drawing changes side every scene, opposite its text (odd scenes on the right, even on
// the left).
//
//   scene 1  a week of cash (right)          scene 5  December is corrected, full size (right)
//   scene 2  the empty payslip (left)        scene 6  the slips add up (left)
//   scene 3  the slip is written (right)     scene 7  the landlord scans the certificate (right)
//   scene 4  Margaret confirms (left)        scene 8  the certificate, full height (left)
//
// Each scene's drawing sits on a frame fastened to the page beside its text (choreography.ts): it parks
// while the text is centered and otherwise scrolls with the page, so it keeps its distance from the
// texts above and below. The one object that carries the story (the slip, then the pile, then the
// certificate) crosses through the empty middle column while the texts pass on either side, so there is
// always something drawn. Positions are the center of an object's box in a fixed 1200 x 720 world,
// scaled to the stage. Layers move with `transform` and `opacity` only.

type Spec = { stops: Stop[]; opacity?: Key[] }
type Layer = Record<'x' | 'y' | 'scale' | 'rotate' | 'opacity', MotionValue<number>>

// Each frame's drawing: its origin and half-height (world units). The stage shrinks a drawing around its
// origin when the window leaves less room between the neighbouring texts.
const compositions: Composition[] = [
  { cx: 900, cy: 360, half: 175 }, // 1 week, right
  { cx: 300, cy: 360, half: 200 }, // 2 form, left
  { cx: 900, cy: 364, half: 188 }, // 3 slip and its stamp, right
  { cx: 300, cy: 360, half: 216 }, // 4 phone and slip, left
  { cx: 830, cy: 366, half: 316 }, // 5 the correction, right
  { cx: 300, cy: 360, half: 212 }, // 6 slips and months, left
  { cx: 900, cy: 360, half: 232 }, // 7 certificate and the landlord's phone, right
  { cx: 300, cy: 360, half: 294 }, // 8 certificate, left
]
const gutter = 600 // the middle column, between the two text columns
// Scene 8's text column is wider (its actions sit on one row), so the certificate crosses left of center.
const narrowGutter = 558
const small = 0.42 // a slip small enough for the gutter

// The slips together: behind December in scene 5, through the gutter, then filed one below the other.
const together = (i: number): Stop[] => {
  const y = 345 + i * 15
  const rotate = [-5, 3, -1][i]
  return [
    { at: 5.08, frame: 5, ...inFocus[i] },
    { at: 5.3, frame: 5, x: gutter, y, scale: small, rotate },
    { at: 5.62, frame: 6, x: gutter, y, scale: small, rotate, ease: 'linear' },
    { at: 5.84, frame: 6, x: 200, y: 257 + i * 103, scale: 0.56 },
    { at: 6.12, frame: 6, x: 200, y: 257 + i * 103, scale: 0.56 },
    { at: 6.3, frame: 6, x: gutter, y, scale: small, rotate },
    { at: 6.56, frame: 7, x: gutter, y, scale: small, rotate, ease: 'linear' },
    { at: 6.68, frame: 7, x: 751, y: 360, scale: 0.38 },
  ]
}
const inFocus = [
  { x: 830, y: 222, scale: 0.9 },
  { x: 830, y: 276, scale: 0.95 },
  { x: 830, y: 330, scale: 1 },
]
const filed: Key[] = [[6.58, 1], [6.67, 0]]
const waiting = (i: number): Spec => ({
  stops: [{ at: 4.2, frame: 5, ...inFocus[i] }, ...together(i)],
  // Solid paper (AC-30): it is opaque while only its top edge is in the window, then rides in with the page.
  opacity: [[4.02, 0], [4.1, 1], ...filed],
})
const still = (frame: number, x: number, y: number, opacity: Key[]): Spec => ({ stops: [{ at: frame, frame, x, y }], opacity })

const specs = {
  calendar: still(1, 900, 360, [[1.45, 1], [1.65, 0]]),
  form: still(2, 300, 360, [[1.3, 0], [1.5, 1], [2.45, 1], [2.6, 0]]),
  slip: {
    stops: [
      { at: 2.4, frame: 3, x: 900, y: 375, scale: 0.84, rotate: -6 },
      { at: 2.8, frame: 3, x: 900, y: 342, scale: 0.86, rotate: -1.5 },
      { at: 3.13, frame: 3, x: 900, y: 342, scale: 0.86, rotate: -1.5 },
      { at: 3.32, frame: 3, x: gutter, y: 342, scale: small },
      { at: 3.66, frame: 4, x: gutter, y: 330, scale: small, ease: 'linear' },
      { at: 3.85, frame: 4, x: 420, y: 330, scale: 0.56 },
      { at: 4.13, frame: 4, x: 420, y: 330, scale: 0.56 },
      { at: 4.32, frame: 4, x: gutter, y: 330, scale: small },
      { at: 4.6, frame: 5, x: gutter, y: 222, scale: small, ease: 'linear' },
      { at: 4.84, frame: 5, ...inFocus[0] },
      ...together(0),
    ],
    opacity: [[2.35, 0], [2.5, 1], ...filed],
  },
  nov: waiting(1),
  dec: waiting(2),
  // Both phones are raised into place, the way a hand brings one up, and stay slightly tilted.
  phone: {
    stops: [{ at: 3.36, frame: 4, x: 108, y: 420, rotate: -9 }, { at: 3.72, frame: 4, x: 108, y: 360, rotate: -2.5 }],
    opacity: [[3.32, 0], [3.42, 1], [4.4, 1], [4.55, 0]],
  },
  counter: still(5, 830, 612, [[4.3, 0], [4.5, 1], [5.06, 1], [5.2, 0]]),
  months: still(6, 505, 360, [[5.5, 0], [5.66, 1], [6.12, 1], [6.3, 0]]),
  scan: {
    stops: [{ at: 6.4, frame: 7, x: 1062, y: 420, rotate: 10 }, { at: 6.74, frame: 7, x: 1080, y: 360, rotate: 3 }],
    opacity: [[6.35, 0], [6.46, 1], [7.4, 1], [7.55, 0]],
  },
  cert: {
    stops: [
      { at: 6.66, frame: 7, x: 751, y: 380, scale: 0.6 },
      { at: 6.84, frame: 7, x: 751, y: 360, scale: 0.68 },
      { at: 7.13, frame: 7, x: 751, y: 360, scale: 0.68 },
      { at: 7.3, frame: 7, x: narrowGutter, y: 360, scale: 0.46 },
      { at: 7.68, frame: 8, x: narrowGutter, y: 360, scale: 0.46, ease: 'linear' },
      { at: 7.88, frame: 8, x: 300, y: 360, scale: 1 },
    ],
    opacity: [[6.66, 0], [6.78, 1]],
  },
} satisfies Record<string, Spec>

// Parts that fade or slide inside an object, keyed on the (smoothed) scene number.
const ramp = (from: number, until: number, start: number, end: number): Key[] => [[from, start], [until, end]]
const inner = {
  missing: ramp(1.7, 1.85, 0, 1),
  pencil: ramp(1.8, 1.95, 0, 1),
  written: ramp(2.62, 2.88, 0, 1), // she writes the amount
  marisol: ramp(2.84, 2.92, 0, 1),
  declared: [[2.88, 0], [2.96, 1], [3.1, 1], [3.16, 0]] as Key[],
  touch: [[3.68, 0], [3.75, 1], [3.82, 1], [3.88, 0]] as Key[], // Margaret's finger
  press: [[3.75, 0], [3.79, 1], [3.82, 1], [3.86, 0]] as Key[], // the button goes down and up
  pressed: ramp(3.8, 3.86, 0, 1), // the app answers
  luz: ramp(3.86, 3.91, 0, 1),
  edge: ramp(3.86, 3.93, 1, 0),
  copy: ramp(3.89, 3.98, 0, 1), // and the carbon copy slides out from behind the slip
  confirmed: [[3.92, 0], [3.98, 1], [4.1, 1], [4.16, 0]] as Key[],
  fills: [0, 1, 2].map(i => ramp(5.74 + i * 0.06, 5.84 + i * 0.06, 0, 1)),
  total: ramp(5.9, 5.98, 0, 1),
  rows: [0, 1, 2].map(i => ramp(6.72 + i * 0.03, 6.8 + i * 0.03, 0, 1)),
  aim: ramp(6.62, 6.84, 0, 1), // the camera finds the code
  scan: ramp(6.8, 6.85, 0, 1),
  matches: ramp(6.88, 6.98, 0, 1),
  certCopy: ramp(6.84, 6.96, 0, 1),
  footer: ramp(7.8, 7.94, 0, 1),
}

const markedDays = [0, 2, 4]
// The cash lies on the marked days, then it is spent: it leaves the week one note at a time.
const note = (i: number, day: number): Spec => {
  const x = 900 - 295 + 15 + 40 + day * 80
  return {
    stops: [{ at: 1.05 + i * 0.05, frame: 1, x, y: 482, rotate: [-4, 3, -2][i] }, { at: 1.35 + i * 0.05, frame: 1, x: x + 60, y: 400, rotate: 14 }],
    opacity: [[1.1 + i * 0.05, 1], [1.32 + i * 0.05, 0]],
  }
}

type Clock = { y: MotionValue<number>; smooth: MotionValue<number>; tick: MotionValue<number>; placement: RefObject<Placement> }

function useTrack(clock: Clock, keys: Key[]) {
  return useTransform(clock.smooth, value => keyed(keys, value))
}

function useLayer(clock: Clock, spec: Spec): Layer {
  const { y, smooth, tick, placement } = clock
  const pose = (values: number[]) => poseAt(spec.stops, values[0], values[1], placement.current)
  return {
    x: useTransform([y, smooth, tick], (values: number[]) => pose(values).x),
    y: useTransform([y, smooth, tick], (values: number[]) => pose(values).y),
    scale: useTransform([y, smooth, tick], (values: number[]) => pose(values).scale),
    rotate: useTransform([y, smooth, tick], (values: number[]) => pose(values).rotate),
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
  return <motion.div className="cs-obj cs-note" data-object="cash" data-visual="week" style={{ ...layer, width: 92, height: 54, marginLeft: -46, marginTop: -27, zIndex: 2 }}>
    <Banknote />
  </motion.div>
}

function Stamp({ slip, k, className, opacity, children }: {
  slip: Layer; k: MotionValue<number>; className: string; opacity: MotionValue<number>; children: ReactNode
}) {
  // Stamps are drawn in screen pixels, so their type keeps the app's size at any stage size. They sit
  // under the slip's left edge.
  const x = useTransform([slip.x, slip.scale, k], ([value, scale, fit]: number[]) => (value - 340 * scale) * fit)
  const y = useTransform([slip.y, slip.scale, k], ([value, scale, fit]: number[]) => (value + 190 * scale) * fit + 12)
  return <motion.p className={`receipt-status ${className} cs-stamp`} data-visual="slips" style={{ x, y, opacity }}>{children}</motion.p>
}

export const spring = { stiffness: 170, damping: 32, mass: 0.6, restDelta: 0.00005, restSpeed: 0.0005 }
const idle: Placement = {
  track: { centers: [0, 1, 2, 3, 4, 5, 6, 7], min: 0, max: 7 },
  k: 0.85,
  fits: compositions.map((): Fit => ({ shift: 0, fit: 1 })),
  compositions,
}

export function StoryStage({ t, locale, steps }: { t: Messages; locale: Locale; steps: RefObject<HTMLElement | null> }) {
  const root = useRef<HTMLDivElement>(null)
  const k = useMotionValue(idle.k)
  // Frames follow the scroll position itself, so they stay fastened to the page. Everything else follows
  // `smooth` (the scene number) and `beat` (how far the correction has played) through a spring. The page
  // is measured again whenever it changes size (fonts, window); `tick` tells the layers.
  const { scrollY } = useScroll()
  const tick = useMotionValue(0)
  const placement = useRef<Placement>(idle)
  const raw = useTransform([scrollY, tick], ([y]: number[]) => sceneAt(y, placement.current.track))
  const smooth = useSpring(raw, spring)
  const rawBeat = useTransform([scrollY, tick], ([y]: number[]) => beatAt(y, placement.current.track))
  const beat = useSpring(rawBeat, spring)
  const clock: Clock = { y: scrollY, smooth, tick, placement }

  const calendar = useLayer(clock, specs.calendar)
  const form = useLayer(clock, specs.form)
  const slip = useLayer(clock, specs.slip)
  const nov = useLayer(clock, specs.nov)
  const dec = useLayer(clock, specs.dec)
  const phone = useLayer(clock, specs.phone)
  const counter = useLayer(clock, specs.counter)
  const monthly = useLayer(clock, specs.months)
  const scanner = useLayer(clock, specs.scan)
  const cert = useLayer(clock, specs.cert)
  const now = useCorrection(beat)
  const written = useTrack(clock, inner.written)
  const marisol = useTrack(clock, inner.marisol)
  const luz = useTrack(clock, inner.luz)
  const edge = useTrack(clock, inner.edge)
  const copy = useTrack(clock, inner.copy)
  const declared = useTrack(clock, inner.declared)
  const confirmed = useTrack(clock, inner.confirmed)
  const fills = [useTrack(clock, inner.fills[0]), useTrack(clock, inner.fills[1]), useTrack(clock, inner.fills[2])]
  const certCopy = useTrack(clock, inner.certCopy)
  const rows = [useTrack(clock, inner.rows[0]), useTrack(clock, inner.rows[1]), useTrack(clock, inner.rows[2])]
  const matches = useTrack(clock, inner.matches)
  const touch = useTrack(clock, inner.touch)
  const press = useTrack(clock, inner.press)
  const pressed = useTrack(clock, inner.pressed)
  const aim = useTrack(clock, inner.aim)
  const lock = useTrack(clock, inner.scan)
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
      const texts = [...list.querySelectorAll<HTMLElement>('.story-text')].map(text => {
        const box = text.getBoundingClientRect()
        // A pinned scene is measured where it starts to hold, whatever the scroll position is now.
        const pin = text.closest<HTMLElement>('.story-pin')
        const hold = pin?.parentElement ? pin.parentElement.getBoundingClientRect() : null
        const slid = pin && hold ? pin.getBoundingClientRect().top - hold.top : 0
        return { center: box.top - slid + box.height / 2, height: box.height, hold: pin && hold ? hold.height - pin.offsetHeight : 0 }
      })
      if (texts.length < 2) return
      const top = list.getBoundingClientRect().top + window.scrollY
      const held = texts.findIndex(text => text.hold > 0)
      const track: Track = {
        centers: texts.map(text => text.center + window.scrollY - viewport / 2),
        min: top,
        max: top + list.offsetHeight - viewport,
        ...(held >= 0 && { hold: { scene: held + 1, length: texts[held].hold } }),
      }
      const fits = fitFrames({ track, texts: texts.map(text => text.height), viewport, k: fitted, compositions })
      placement.current = { track, k: fitted, fits, compositions }
      tick.set(tick.get() + 1)
      if (!smooth.isAnimating()) smooth.jump(raw.get())
      if (!beat.isAnimating()) beat.jump(rawBeat.get())
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(node)
    watcher.observe(document.body)
    void document.fonts?.ready.then(measure)
    return () => watcher.disconnect()
  }, [k, tick, steps, raw, smooth, rawBeat, beat])
  useMotionValueEvent(smooth, 'change', value => {
    if (!root.current) return
    root.current.dataset.scene = String(Math.round(value))
    root.current.dataset.at = value.toFixed(3)
  })
  useMotionValueEvent(beat, 'change', value => {
    if (root.current) root.current.dataset.beat = value.toFixed(3)
  })

  const utc = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
  const at = (month: number, day = 1) => Date.UTC(sample.year, month, day)
  const amount = sampleMoney(sample.amount, locale)
  const corrected = sampleMoney(sample.corrected, locale)
  const none = sampleMoney(0, locale)
  const total = sampleMoney(sample.total, locale)
  const amounts = [amount, amount, corrected]
  const dates = [0, 1, 2].map(n => utc({ month: 'long', day: 'numeric' }).format(at(sample.firstMonth + n, sample.payDay)))
  const months = [0, 1, 2].map(n => upper(utc({ month: 'long' }).format(at(sample.firstMonth + n)), locale))
  const week = Array.from({ length: 7 }, (_, i) => ({ name: utc({ weekday: 'short' }).format(at(sample.firstMonth, 12 + i)), number: 12 + i }))
  const period = plainSpaces(utc({ month: 'short', year: 'numeric' }).formatRange(at(sample.firstMonth), at(sample.firstMonth + 2)))

  return <div className="cs-root" ref={root} data-scene="1" data-at="1.000" data-beat="0.000" style={{ '--k': idle.k } as CSSProperties}>
    <div className="cs-world">
      <Box layer={calendar} w={590} h={330} name="calendar" visual="week" z={1} className="cs-calendar">
        <span className="cs-month">{upper(utc({ month: 'long', year: 'numeric' }).format(at(sample.firstMonth)), locale)}</span>
        <span className="cs-days">
          {week.map((day, i) => <span key={day.number} className={`cs-day${markedDays.includes(i) ? ' marked' : ''}`}>
            <span>{day.name}</span><b>{day.number}</b>
          </span>)}
        </span>
      </Box>
      {markedDays.map((day, i) => <Note key={day} clock={clock} i={i} day={day} />)}

      <Box layer={form} w={580} h={390} name="form" visual="form" z={1} className="cs-form">
        <span className="cs-form-title">{t['landing.story.v.form']}</span>
        <span className="cs-filled"><i>{t['demo.name.marisol']}</i><i /></span>
        <span className="cs-form-label">{t['landing.story.v.payslip']}</span>
        <span className="cs-field">
          <Part clock={clock} keys={inner.missing} className="cs-missing" />
          <Part clock={clock} keys={inner.pencil} className="cs-pencil">{t['landing.story.v.nothing']}</Part>
        </span>
      </Box>

      <Box layer={slip} w={680} h={380} name="slip" visual="slips" z={3} className="cs-slip">
        <SlipFace t={t} date={dates[0]} amount={amount} marks={{ marisol, luz, edge, copy, written }} />
      </Box>
      <Box layer={nov} w={680} h={380} name="stack-slip" visual="slips" z={4} className="cs-slip">
        <SlipFace t={t} date={dates[1]} amount={amount} marks={confirmedMarks} />
      </Box>
      <Box layer={dec} w={680} h={380} name="december" visual="slips" z={5} className="cs-slip cs-december">
        <DecemberFace t={t} date={dates[2]} amount={amount} corrected={corrected} now={now} />
      </Box>
      <Box layer={counter} w={680} h={130} name="counter" visual="slips" z={2} className="cs-counter">
        <Counter t={t} count={now.count} amounts={[amount, none, corrected]} />
      </Box>

      <Box layer={phone} w={200} h={420} name="phone" visual="phone" z={4} className="cs-phone">
        <ConfirmPhone t={t} locale={locale} date={dates[0]} amount={amount} marks={{ touch, press, done: pressed, edge, copy }} />
      </Box>

      <Box layer={monthly} w={170} h={419} name="months" visual="slips" z={2} className="cs-bar">
        {months.map((month, i) => <span key={month} className="cs-month-cell">
          <span>{month}</span><b>{amounts[i]}</b>
          <span className="cs-track"><motion.span className="cs-fill" style={{ scaleX: fills[i] }} /></span>
        </span>)}
        <Part clock={clock} keys={inner.total} className="cs-bar-total">{t['landing.story.v.total']} <b>{total}</b></Part>
      </Box>

      <Box layer={scanner} w={214} h={449} name="scan" visual="scan" z={6} className="cs-phone cs-landlord">
        <ScanPhone t={t} locale={locale} period={period} total={total} marks={{ aim, lock, result: matches }} />
      </Box>

      <Box layer={cert} w={440} h={580} name="certificate" visual="certificate" z={7} className="cs-cert">
        <CertificateFace t={t} period={period} total={total} rows={months.map((month, i) => ({ month, amount: amounts[i] }))}
          marks={{ copy: certCopy, rows, seal: matches, footer }} />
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
