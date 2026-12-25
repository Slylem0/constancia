// The arithmetic behind the wide scroll story (spec 011 AC-10, AC-21, AC-22, AC-24), kept free of React so it
// can be tested on its own.
//
// Each scene owns a *frame*: an invisible sheet the size of the stage, fastened to the page next to that
// scene's text. A frame rides up with the page, parks while its text is centered (DWELL either side of
// the whole scene number, or for as long as the scene is held) and then rides on with the page. A
// drawing placed on a frame therefore keeps the same distance from the texts above and below it as the
// page scrolls, so it can never slide under them. Scenes alternate sides; an object that belongs to two scenes leaves its frame for the empty
// middle column (the gutter between the two text columns), waits there while the texts pass, and lands
// on the next frame. Everything is a function of scroll position, so scrolling back plays it in reverse.

export const WORLD = { w: 1200, h: 720 }
export const DWELL = 0.15

// Where the page is, in scroll pixels. `centers[i]` is the scroll position at which scene i + 1's text is
// centered in the window; `min` and `max` bound the range in which the stage is pinned. One scene may be
// held: its text and drawing stay put for `length` pixels of scroll while its own beats play (AC-24).
export type Track = { centers: number[]; min: number; max: number; hold?: { scene: number; length: number } }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
export const smoothstep = (t: number) => {
  const x = clamp(t, 0, 1)
  return x * x * (3 - 2 * x)
}

// The scroll position at which scene i + 1 stops being centered: later than `centers[i]` only if held.
const endOf = (i: number, { centers, hold }: Track) => centers[i] + (hold?.scene === i + 1 ? hold.length : 0)
// The scroll between scene i + 1 and the next one.
const spanOf = (i: number, track: Track) => track.centers[i + 1] - endOf(i, track) || 1

function rawScene(y: number, track: Track) {
  const { centers } = track
  let i = 0
  while (i < centers.length - 2 && y > centers[i + 1]) i++
  if (y >= centers[i] && y <= endOf(i, track)) return i + 1
  return i + 1 + (y - endOf(i, track)) / spanOf(i, track)
}

// The scene number for a scroll position: whole numbers when a scene's text is centered, linear in
// between, and held at the ends where the stage stops being pinned.
export function sceneAt(y: number, track: Track) {
  return clamp(rawScene(y, track), rawScene(track.min, track), rawScene(track.max, track))
}

// The scroll position for a scene number (the inverse of `rawScene`, extended past the ends).
export function scrollAt(scene: number, track: Track) {
  const i = clamp(Math.floor(scene) - 1, 0, track.centers.length - 2)
  return endOf(i, track) + (scene - 1 - i) * spanOf(i, track)
}

// How far the held scene has played, from 0 (it has just been centered) to 1 (it is about to leave).
export function beatAt(y: number, { centers, hold }: Track) {
  return hold ? clamp((y - centers[hold.scene - 1]) / (hold.length || 1), 0, 1) : 0
}

// How far a frame sits below its parked position, in screen pixels, at a scroll position. A fractional
// frame (between two scenes) is the matching blend of its two neighbours.
export function frameOffset(frame: number, y: number, track: Track, dwell = DWELL): number {
  const whole = Math.floor(frame)
  if (frame !== whole) return lerp(frameOffset(whole, y, track, dwell), frameOffset(whole + 1, y, track, dwell), frame - whole)
  const i = whole - 1
  const last = track.centers.length - 1
  const rest = track.hold?.scene === whole ? 0 : dwell
  const from = track.centers[i] - rest * spanOf(Math.max(0, i - 1), track)
  const until = endOf(i, track) + rest * spanOf(Math.min(last - 1, i), track)
  const at = clamp(y, track.min, track.max)
  return clamp(at, from, until) - at
}

// How each frame is fitted to the window. A drawing sits level with its own text when there is room;
// if a neighbouring text is in the way, `shift` moves it just clear (screen pixels), and only when the
// band between both texts is too short does `fit` shrink it (around its origin).
export type Fit = { shift: number; fit: number }
export type Composition = { cx: number; cy: number; half: number } // origin and half-height, in world units

export function fitFrames({ track, texts, viewport, k, compositions, margin = 28, dwell = DWELL }: {
  track: Track
  texts: number[] // each scene's text height, in screen pixels
  viewport: number
  k: number
  compositions: Composition[]
  margin?: number
  dwell?: number
}): Fit[] {
  const last = track.centers.length - 1
  return compositions.map((composition, i) => {
    const moving = track.hold?.scene === i + 1 ? 1 : 1 - dwell
    const window = viewport / 2 - margin
    const above = i > 0 ? Math.min(window, moving * spanOf(i - 1, track) - texts[i - 1] / 2 - margin) : window
    const below = i < last ? Math.min(window, moving * spanOf(i, track) - texts[i + 1] / 2 - margin) : window
    const room = Math.max(0, (above + below) / 2)
    const wanted = composition.half * k
    const fit = wanted > 0 ? Math.min(1, room / wanted) : 1
    const half = wanted * fit
    return { shift: half > below ? below - half : half > above ? half - above : 0, fit }
  })
}

// One stop on an object's path: its pose on a frame, from scene `at` on. Between two stops the object
// eases from one to the other; before the first and after the last it stays on that stop's frame.
export type Stop = { at: number; frame: number; x: number; y: number; scale?: number; rotate?: number; ease?: 'linear' }
export type Pose = { x: number; y: number; scale: number; rotate: number }
export type Placement = { track: Track; k: number; fits: Fit[]; compositions: Composition[] }

function fitOf(frame: number, { fits, compositions }: Placement) {
  const whole = Math.floor(frame)
  const index = clamp(whole - 1, 0, fits.length - 1)
  if (frame === whole) return { fit: fits[index], composition: compositions[index] }
  const next = clamp(whole, 0, fits.length - 1)
  const t = frame - whole
  return {
    fit: { shift: lerp(fits[index].shift, fits[next].shift, t), fit: lerp(fits[index].fit, fits[next].fit, t) },
    composition: {
      cx: lerp(compositions[index].cx, compositions[next].cx, t),
      cy: lerp(compositions[index].cy, compositions[next].cy, t),
      half: lerp(compositions[index].half, compositions[next].half, t),
    },
  }
}

// A stop in world units for the current window: fitted around its frame's origin, then moved with its
// frame. `y` is the scroll position itself, so a frame stays fastened to the page exactly.
function resolve(stop: Stop, y: number, placement: Placement): Pose {
  const { fit, composition } = fitOf(stop.frame, placement)
  const offset = (frameOffset(stop.frame, y, placement.track) + fit.shift) / placement.k
  return {
    x: composition.cx + (stop.x - composition.cx) * fit.fit,
    y: composition.cy + (stop.y - composition.cy) * fit.fit + offset,
    scale: (stop.scale ?? 1) * fit.fit,
    rotate: stop.rotate ?? 0,
  }
}

export function poseAt(stops: Stop[], y: number, smooth: number, placement: Placement): Pose {
  let i = 0
  while (i < stops.length - 1 && smooth >= stops[i + 1].at) i++
  const from = resolve(stops[i], y, placement)
  if (i === stops.length - 1 || smooth <= stops[i].at) return from
  const to = resolve(stops[i + 1], y, placement)
  const t = (smooth - stops[i].at) / (stops[i + 1].at - stops[i].at)
  const f = stops[i + 1].ease === 'linear' ? clamp(t, 0, 1) : smoothstep(t)
  return { x: lerp(from.x, to.x, f), y: lerp(from.y, to.y, f), scale: lerp(from.scale, to.scale, f), rotate: lerp(from.rotate, to.rotate, f) }
}

// A value keyed on the scene number: linear between keys, held beyond the first and last.
export type Key = [number, number]
export function keyed(keys: Key[], scene: number) {
  if (scene <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [at, value] = keys[i]
    if (scene <= at) {
      const [before, previous] = keys[i - 1]
      return at === before ? value : lerp(previous, value, (scene - before) / (at - before))
    }
  }
  return keys[keys.length - 1][1]
}
