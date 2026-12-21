'use client'

import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { Locale } from '../../i18n/catalogs'
import type { Messages } from '../core-controls'
import { money } from '../payment-values'
import { plainSpaces, qrPath, sample, upper } from './story-visual'

// The wide layout of the landing's scroll story (spec 011 AC-10): one sticky stage where the same
// objects travel from scene to scene. Scroll position, smoothed by a spring, is the only clock.
//
//   scene 1  a week of cash        scene 5  the slip joins a stack; the stage moves to the left
//   scene 2  the empty payslip     scene 6  the stack folds into the certificate
//   scene 3  the slip is written   scene 7  the certificate says what it is not
//   scene 4  it travels to Doña Luz's phone and is stamped
//
// `scene` is a number from 1 to 7 (a scene's text is centered when it is a whole number). Every
// object is a layer positioned by the center of its box in a fixed 1200 x 720 world, which is scaled
// to the stage. Layers move with `transform` and `opacity` only and are promoted with `will-change`.
// Scrolling back up plays everything in reverse, because each value is a function of scroll.

const WORLD = { w: 1200, h: 720 }
const dwell = 0.18 // a scene's objects rest this far either side of its whole number

type Key = [number, number]
const flat = (value: number): Key[] => [[1, value], [7, value]]
const hold = (scene: number, value: number): Key[] => [[scene - dwell, value], [scene + dwell, value]]
const path = (...parts: Key[][]): Key[] => parts.flat()
const to = (scene: number, value: number): Key[] => [[scene, value]]
const ramp = (from: number, until: number, start: number, end: number): Key[] => [[from, start], [until, end]]

type Spec = Partial<Record<'x' | 'y' | 'scale' | 'scaleY' | 'rotate' | 'opacity', Key[]>>
type Layer = Record<keyof Spec, MotionValue<number>>

function useTrack(scene: MotionValue<number>, keys: Key[]) {
  return useTransform(scene, keys.map(([at]) => at), keys.map(([, value]) => value), { clamp: true })
}

function useLayer(scene: MotionValue<number>, spec: Spec): Layer {
  return {
    x: useTrack(scene, spec.x ?? flat(0)),
    y: useTrack(scene, spec.y ?? flat(0)),
    scale: useTrack(scene, spec.scale ?? flat(1)),
    scaleY: useTrack(scene, spec.scaleY ?? flat(1)),
    rotate: useTrack(scene, spec.rotate ?? flat(0)),
    opacity: useTrack(scene, spec.opacity ?? flat(1)),
  }
}

// Where each object is, scene by scene. Positions are the center of the object's box.
const fold = { scaleY: [[1, 1], [5.4, 1], [5.9, 0.1]] as Key[], opacityOut: [5.6, 5.95] as const }
const stackSlip = (enter: number, slot: number, rotate: number): Spec => ({
  x: path(to(enter, 910), to(enter + 0.4, 165), to(5.25, 165), to(5.9, 860)),
  y: path(to(enter, -60), to(enter + 0.4, slot), to(5.25, slot), to(5.9, 360)),
  scale: path(to(enter, 0.7), to(5.25, 0.7), to(5.9, 0.5)),
  scaleY: fold.scaleY,
  rotate: path(to(enter, rotate), to(enter + 0.4, 0), to(5.25, 0), to(5.9, -rotate / 2)),
  opacity: path(to(enter, 0), to(enter + 0.25, 1), to(fold.opacityOut[0], 1), to(fold.opacityOut[1], 0)),
})

const specs = {
  calendar: { x: flat(840), y: path(to(1, 180), to(2.5, 180), to(2.9, 150)), opacity: path(to(1, 1), to(2.5, 1), to(2.9, 0)) },
  form: {
    x: flat(840),
    y: path(to(1.4, 510), to(1.9, 450), to(2.5, 450), to(2.9, 480)),
    opacity: path(to(1.4, 0), to(1.9, 1), to(2.5, 1), to(2.9, 0)),
  },
  slip: {
    x: path(to(2.5, 690), hold(3, 690), to(3.5, 790), hold(4, 890), to(4.5, 530), hold(5, 165), to(5.9, 860)),
    y: path(to(2.5, 425), hold(3, 355), to(3.5, 300), hold(4, 335), to(4.5, 515), hold(5, 150), to(5.9, 360)),
    scale: path(to(2.5, 0.94), hold(3, 1), hold(4, 1), to(4.5, 0.85), hold(5, 0.7), to(5.9, 0.5)),
    scaleY: fold.scaleY,
    rotate: path(to(2.5, -6), hold(3, -2), hold(4, 0), to(4.5, -5), hold(5, 0), to(5.9, 6)),
    opacity: path(to(2.5, 0), to(2.85, 1), to(fold.opacityOut[0], 1), to(fold.opacityOut[1], 0)),
  },
  nov: stackSlip(4.5, 293, 12),
  dec: stackSlip(4.6, 436, -10),
  phone: {
    x: path(to(3, 1165), to(3.5, 1105), to(4.4, 1105), to(4.9, 1195)),
    y: flat(335),
    opacity: path(to(3, 0), to(3.4, 1), to(4.4, 1), to(4.8, 0)),
  },
  disputed: {
    x: path(to(4.7, 165), to(4.95, 435)),
    y: path(to(4.7, 436), to(4.95, 325)),
    rotate: path(to(4.7, 0), to(4.95, 3)),
    opacity: path(to(4.65, 0), to(4.8, 1), to(5.55, 1), to(5.85, 0)),
  },
  bar: { x: flat(360), y: flat(610), opacity: path(to(4.6, 0), to(4.8, 1), to(5.55, 1), to(5.9, 0)) },
  cert: {
    x: flat(860),
    y: path(to(5.6, 420), to(6, 360)),
    scale: path(to(5.6, 0.94), to(6, 1)),
    opacity: path(to(5.6, 0), to(6, 1)),
  },
} satisfies Record<string, Spec>

// Parts that fade or slide inside an object.
const inner = {
  edge: path(to(3.6, 1), to(3.8, 0)), // the dashed edge of a slip only one person has written
  icon: path(to(3.9, 0), to(4, 1)), // the two-sheets mark once both have confirmed
  copy: path(to(3.8, 0), to(4, 12)), // the carbon copy slides out from behind the slip
  copyOpacity: path(to(3.8, 0), to(3.9, 1)),
  missing: ramp(1.7, 1.95, 0, 1),
  pencil: ramp(1.85, 2, 0, 1),
  declared: path(to(2.7, 0), to(2.9, 1), to(3.7, 1), to(3.85, 0)),
  confirmed: path(to(3.85, 0), to(4, 1), to(4.3, 1), to(4.5, 0)),
  phoneDone: ramp(3.5, 3.7, 0, 1),
  total: ramp(4.9, 5, 0, 1),
  rows: [0, 1, 2].map(i => ramp(5.7 + i * 0.05, 5.85 + i * 0.05, 0, 1)),
  seal: ramp(5.85, 6, 0, 1),
  scan: ramp(5.8, 5.95, 0, 1),
  certCopy: ramp(5.8, 6, 0, 12),
  certCopyOpacity: ramp(5.8, 5.9, 0, 1),
  footer: ramp(6.7, 6.95, 0, 1),
  fills: [0, 1, 2].map(i => ramp(4.7 + i * 0.05, 4.9 + i * 0.05, 0, 1)),
  notes: [0, 1, 2].map(i => ({
    x: path(to(1, 0), to(1.3 + i * 0.06, 0), to(1.9, 90)),
    y: path(to(1, 0), to(1.3 + i * 0.06, 0), to(1.9, -50)),
    opacity: path(to(1, 1), to(1.3 + i * 0.06, 1), to(1.8 + i * 0.06, 0)),
  })),
}

const markedDays = [0, 2, 4]
const cell = 72
const gap = 8

function Part({ scene, keys, className, children }: { scene: MotionValue<number>; keys: Key[]; className: string; children?: ReactNode }) {
  return <motion.span className={className} style={{ opacity: useTrack(scene, keys) }}>{children}</motion.span>
}

function Box({ layer, w, h, name, z, className, children }: {
  layer: Layer; w: number; h: number; name: string; z: number; className: string; children: ReactNode
}) {
  return <motion.div className={`cs-obj ${className}`} data-object={name}
    style={{ ...layer, width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, zIndex: z }}>
    {children}
  </motion.div>
}

function Note({ scene, i, day }: { scene: MotionValue<number>; i: number; day: number }) {
  const spec = inner.notes[i]
  const x = useTrack(scene, spec.x.map(([at, v]) => [at, 596 + day * (cell + gap) + v] as Key))
  const y = useTrack(scene, spec.y.map(([at, v]) => [at, 284 + v] as Key))
  const opacity = useTrack(scene, spec.opacity)
  return <motion.div className="cs-obj cs-note" data-object="cash" style={{ x, y, opacity, width: 64, height: 36, marginLeft: -32, marginTop: -18, zIndex: 2 }}>
    <svg viewBox="0 0 64 36" aria-hidden="true"><rect x="1.5" y="1.5" width="61" height="33" rx="3" /><circle cx="32" cy="18" r="8" /></svg>
  </motion.div>
}

function Slip({ scene, layer, date, amount, label, always }: {
  scene: MotionValue<number>; layer: Layer; date: string; amount: string; label: string; always: boolean
}) {
  const copy = useTrack(scene, always ? flat(12) : inner.copy)
  const copyOpacity = useTrack(scene, always ? flat(1) : inner.copyOpacity)
  const edge = useTrack(scene, always ? flat(0) : inner.edge)
  const icon = useTrack(scene, always ? flat(1) : inner.icon)
  return <Box layer={layer} w={300} h={170} name={always ? 'stack-slip' : 'slip'} z={always ? 5 : 6} className="cs-slip">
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
  // Stamps are drawn in screen pixels, so their type keeps the app's size at any stage size.
  const x = useTransform([slip.x, k], ([value, scale]: number[]) => (value - 150) * scale)
  const y = useTransform([slip.y, k], ([value, scale]: number[]) => (value + 100) * scale)
  return <motion.p className={`receipt-status ${className} cs-stamp`} style={{ x, y, opacity }}>{children}</motion.p>
}

export function StoryStage({ t, locale, steps }: { t: Messages; locale: Locale; steps: RefObject<HTMLElement | null> }) {
  const root = useRef<HTMLDivElement>(null)
  const k = useMotionValue(0.85)
  // Progress is 0 when the list of scenes reaches the top of the screen and 1 when its end reaches the
  // bottom. The list's position is measured again whenever the page changes size (fonts, window), so it
  // stays exact; scroll position itself comes from `useScroll`.
  const { scrollY } = useScroll()
  const layout = useMotionValue(0)
  const span = useRef({ top: 0, range: 1 })
  const progress = useTransform([scrollY, layout], ([y]: number[]) => Math.min(1, Math.max(0, (y - span.current.top) / span.current.range)))
  const smooth = useSpring(progress, { stiffness: 140, damping: 30, mass: 0.6, restDelta: 0.00005, restSpeed: 0.0005 })
  const scene = useTransform(smooth, value => Math.min(7, Math.max(1, 1 + 6 * value)))

  const calendar = useLayer(scene, specs.calendar)
  const form = useLayer(scene, specs.form)
  const slip = useLayer(scene, specs.slip)
  const nov = useLayer(scene, specs.nov)
  const dec = useLayer(scene, specs.dec)
  const phone = useLayer(scene, specs.phone)
  const disputed = useLayer(scene, specs.disputed)
  const bar = useLayer(scene, specs.bar)
  const cert = useLayer(scene, specs.cert)
  const declared = useTrack(scene, inner.declared)
  const confirmed = useTrack(scene, inner.confirmed)
  const phoneDone = useTrack(scene, inner.phoneDone)
  const totalOpacity = useTrack(scene, inner.total)
  const fills = [useTrack(scene, inner.fills[0]), useTrack(scene, inner.fills[1]), useTrack(scene, inner.fills[2])]
  const rows = [useTrack(scene, inner.rows[0]), useTrack(scene, inner.rows[1]), useTrack(scene, inner.rows[2])]
  const seal = useTrack(scene, inner.seal)
  const scan = useTrack(scene, inner.scan)
  const certCopy = useTrack(scene, inner.certCopy)
  const certCopyOpacity = useTrack(scene, inner.certCopyOpacity)
  const footer = useTrack(scene, inner.footer)

  // Fit the fixed world to the stage, and say which scene is in view (read by tests and debugging).
  useLayoutEffect(() => {
    const node = root.current
    if (!node) return
    const fit = () => {
      const fitted = Math.min(node.clientWidth / WORLD.w, (node.clientHeight * 0.9) / WORLD.h)
      node.style.setProperty('--k', String(fitted))
      k.set(fitted)
    }
    const measure = () => {
      const list = steps.current
      if (!list) return
      const top = list.getBoundingClientRect().top + window.scrollY
      span.current = { top, range: Math.max(1, list.offsetHeight - window.innerHeight) }
      layout.set(layout.get() + 1)
    }
    const refit = () => { fit(); measure() }
    refit()
    const watcher = new ResizeObserver(refit)
    watcher.observe(node)
    watcher.observe(document.body)
    void document.fonts?.ready.then(measure)
    return () => watcher.disconnect()
  }, [k, layout, steps])
  useMotionValueEvent(scene, 'change', value => {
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

  return <div className="cs-root" ref={root} data-scene="1" data-at="1.000" style={{ '--k': 0.85 } as CSSProperties}>
    <div className="cs-world">
      <Box layer={calendar} w={560} h={140} name="calendar" z={1} className="cs-calendar">
        <span className="cs-month">{upper(utc({ month: 'long', year: 'numeric' }).format(at(sample.firstMonth)), locale)}</span>
        <span className="cs-days">
          {week.map((day, i) => <span key={day.number} className={`cs-day${markedDays.includes(i) ? ' marked' : ''}`}>
            <span>{day.name}</span><b>{day.number}</b>
          </span>)}
        </span>
      </Box>
      {markedDays.map((day, i) => <Note key={day} scene={scene} i={i} day={day} />)}

      <Box layer={form} w={560} h={240} name="form" z={1} className="cs-form">
        <span className="cs-form-title">{t['landing.story.v.form']}</span>
        <span className="cs-form-label">{t['landing.story.v.payslip']}</span>
        <span className="cs-field">
          <Part scene={scene} keys={inner.missing} className="cs-missing" />
          <Part scene={scene} keys={inner.pencil} className="cs-pencil">{t['landing.story.v.nothing']}</Part>
        </span>
      </Box>

      <Box layer={disputed} w={190} h={150} name="disputed" z={3} className="cs-disputed">
        <b>{t['landing.story.v.disputed']}</b>
        <span>{t['landing.story.v.notCounted']}</span>
      </Box>
      <Slip scene={scene} layer={dec} date={dates[2]} amount={amount} label={received} always />
      <Slip scene={scene} layer={nov} date={dates[1]} amount={amount} label={received} always />
      <Slip scene={scene} layer={slip} date={dates[0]} amount={amount} label={received} always={false} />

      <Box layer={phone} w={150} h={290} name="phone" z={4} className="cs-phone">
        <span className="cs-screen">
          <span className="cs-mini" />
          <span className="cs-line" /><span className="cs-line short" />
          <span className="cs-button"><motion.span className="done" style={{ opacity: phoneDone }} />
            <svg viewBox="0 0 40 30" aria-hidden="true"><polyline points="8,16 17,24 32,7" /></svg>
          </span>
        </span>
      </Box>

      <Box layer={bar} w={600} h={140} name="months" z={2} className="cs-bar">
        {months.map((month, i) => <span key={month} className="cs-month-cell">
          <span className="cs-track"><motion.span className="cs-fill" style={{ scaleX: fills[i] }} /></span>
          <span>{month}</span>
        </span>)}
        <motion.span className="cs-bar-total" style={{ opacity: totalOpacity }}>{t['landing.story.v.total']}: <b>{total}</b></motion.span>
      </Box>

      <Box layer={cert} w={440} h={580} name="certificate" z={7} className="cs-cert">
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
