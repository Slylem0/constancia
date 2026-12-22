import { confirm, correct, currentVersion, record, statusOf, type Actor, type Failure, type Payment, type Role, type Status } from './ledger'
import { correctedId, exercise, exerciseId, exerciseTimes, periodFrom, periodTo, samplePayments } from './sample'

// The tour's state (spec 012 AC-1 to AC-3, AC-6, AC-8): one pure reducer, no clock, no network, no store.
// A reload, Reset or a second tab starts from `initialState()`, which is rebuilt from the sample every time.
//
// Whose screen it is decides who acts: on Marisol's screen the actor is Marisol, on Doña Luz's it is Doña
// Luz. The ledger applies spec 003, so the worker alone can never make the exercise payment confirmed.

export type View = 'home' | 'record' | 'payment' | 'letter' | 'mismatch'
export type Notice = 'recorded' | 'requested' | 'confirmed' | 'corrected'

/**
 * 012 AC-12: what Doña Luz says she actually paid when she chooses "Doesn't match" (fixed: the tour takes no
 * typed input). Her correction and Marisol's confirmation of it happen on the exercise's simulated clock.
 */
export const disputeAmountMinor = 9000000
const disputeTimes = { corrected: exerciseTimes.confirmed, reconfirmed: '2026-12-05T15:10:00Z' }

export type TourState = {
  /** Whose screen this is: the worker (Marisol) or the client (Doña Luz). */
  role: Role
  view: View
  /** The payment on screen in the `payment` view. */
  paymentId?: string
  /** Where "Back" leaves the letter. */
  from: 'home' | 'payment'
  payments: Payment[]
  /** Marisol has asked Doña Luz to confirm (simulated: nothing is sent). */
  requested: boolean
  notice?: Notice
  error?: Failure
  seen: { history: boolean; letter: boolean }
}

export type Action =
  | { type: 'switchRole'; role: Role }
  | { type: 'home' }
  | { type: 'startRecord' }
  | { type: 'record' }
  | { type: 'openPayment'; id: string }
  | { type: 'request' }
  | { type: 'confirm' }
  | { type: 'startMismatch' }
  | { type: 'mismatch' }
  | { type: 'openLetter' }
  | { type: 'back' }
  | { type: 'reset' }

export function initialState(): TourState {
  return { role: 'worker', view: 'home', from: 'home', payments: samplePayments(), requested: false,
    seen: { history: false, letter: false } }
}

export const exercisePayment = (state: TourState) => state.payments.find(payment => payment.id === exerciseId)
export const actorFor = (role: Role): Actor => role === 'worker' ? 'marisol' : 'luz'

const without = (state: TourState): TourState => ({ ...state, notice: undefined, error: undefined })
const fail = (state: TourState, error: Failure): TourState => ({ ...state, notice: undefined, error })

/** Whether this role still has to answer the current version of the exercise payment. */
const pendingFor = (state: TourState, role: Role) => {
  const payment = exercisePayment(state)
  return Boolean(payment && statusOf(payment) === 'declared'
    && !currentVersion(payment)!.confirmations.some(entry => entry.role === role))
}
/** 003 AC-5: Doña Luz may say "Doesn't match" only on a payment Marisol asked her about and she has not answered. */
const canMismatch = (state: TourState) => state.role === 'witness' && state.requested && pendingFor(state, 'witness')

export function tourReducer(state: TourState, action: Action): TourState {
  if (action.type === 'reset') return initialState()
  if (action.type === 'switchRole') {
    return { ...without(state), role: action.role, view: 'home', paymentId: undefined }
  }
  const worker = state.role === 'worker'
  switch (action.type) {
    case 'home':
      return worker || state.view === 'mismatch' ? { ...without(state), view: 'home', paymentId: undefined } : state
    case 'startRecord':
      return worker && !exercisePayment(state) ? { ...without(state), view: 'record' } : state
    case 'record': {
      if (!worker) return state
      const outcome = record(state.payments, { ...exercise, actor: 'marisol', at: exerciseTimes.recorded })
      if (!outcome.ok) return fail(state, outcome.reason)
      return { ...without(state), payments: outcome.payments, view: 'payment', paymentId: exerciseId, notice: 'recorded' }
    }
    case 'openPayment': {
      const payment = state.payments.find(entry => entry.id === action.id)
      if (!worker || !payment) return state
      const corrected = payment.versions.length > 1
      return { ...without(state), view: 'payment', paymentId: payment.id,
        seen: { ...state.seen, history: state.seen.history || corrected } }
    }
    case 'request': {
      const payment = exercisePayment(state)
      if (!worker || !payment || statusOf(payment) !== 'declared' || state.requested) return state
      return { ...without(state), requested: true, notice: 'requested' }
    }
    case 'confirm': {
      const payment = exercisePayment(state)
      // Doña Luz sees the payment only after Marisol asked her. Marisol's own confirmation is already there.
      if (!payment || (!worker && !state.requested)) return fail(state, 'unknown')
      const version = currentVersion(payment)!.number
      const at = version > 1 ? disputeTimes.reconfirmed : exerciseTimes.confirmed
      const outcome = confirm(state.payments, { id: payment.id, version, actor: actorFor(state.role), at })
      if (!outcome.ok) return fail(state, outcome.reason)
      if (outcome.payments === state.payments) return state
      return { ...without(state), payments: outcome.payments, notice: 'confirmed' }
    }
    case 'startMismatch':
      return canMismatch(state) ? { ...without(state), view: 'mismatch' } : state
    case 'mismatch': {
      const payment = exercisePayment(state)
      if (!payment || !canMismatch(state)) return state
      // 003 AC-5: a new version authored by Doña Luz, counting as her confirmation. Version 1's confirmations
      // stay as history only, so the payment is declared again until Marisol confirms version 2 (AC-6, AC-7).
      const outcome = correct(state.payments, { id: payment.id, version: currentVersion(payment)!.number, actor: 'luz',
        amount_minor: disputeAmountMinor, at: disputeTimes.corrected })
      if (!outcome.ok) return fail(state, outcome.reason)
      return { ...without(state), payments: outcome.payments, view: 'home', notice: 'corrected' }
    }
    case 'openLetter':
      return worker ? { ...without(state), view: 'letter', from: state.view === 'payment' ? 'payment' : 'home',
        seen: { ...state.seen, letter: true } } : state
    case 'back':
      if (state.view === 'letter') return { ...without(state), view: state.from }
      return worker ? { ...without(state), view: 'home', paymentId: undefined } : state
  }
}

/** The one instruction the tour gives now. Each step names one next action. */
export type Step = 'record' | 'save' | 'ask' | 'switch' | 'wait' | 'confirm' | 'back' | 'history' | 'letter' | 'done'
  // 012 AC-12, the "Doesn't match" path.
  | 'mismatch' | 'corrected' | 'open' | 'reconfirm' | 'counted'

export function guide(state: TourState): { step: Step; status: Status | 'none' } {
  const payment = exercisePayment(state)
  const status = payment ? statusOf(payment) : 'none'
  const step = ((): Step => {
    if (state.role === 'witness') {
      if (status === 'confirmed') return 'back'
      if (status !== 'declared' || !state.requested) return 'wait'
      if (state.view === 'mismatch') return 'mismatch'
      return pendingFor(state, 'witness') ? 'confirm' : 'corrected'
    }
    if (status === 'none') return state.view === 'record' ? 'save' : 'record'
    if (status === 'declared' && pendingFor(state, 'worker')) {
      return state.view === 'payment' && state.paymentId === exerciseId ? 'reconfirm' : 'open'
    }
    if (status === 'declared') return state.requested ? 'switch' : 'ask'
    if (payment!.versions.length > 1) return state.seen.letter ? 'done' : 'counted'
    if (!state.seen.history) return 'history'
    return state.seen.letter ? 'done' : 'letter'
  })()
  return { step, status }
}

/** What the guide's own button does. The record, save, ask, confirm, mismatch and reconfirm steps use the button on the screen itself. */
export function guideAction(step: Step): Action | 'exit' | undefined {
  switch (step) {
    case 'switch': return { type: 'switchRole', role: 'witness' }
    case 'wait': case 'back': case 'corrected': return { type: 'switchRole', role: 'worker' }
    case 'history': return { type: 'openPayment', id: correctedId }
    case 'open': return { type: 'openPayment', id: exerciseId }
    case 'letter': case 'counted': return { type: 'openLetter' }
    case 'done': return 'exit'
    default: return undefined
  }
}

/**
 * 012 AC-16: what the "Doesn't match" path changes, and what it does not. Only on that path (the exercise
 * has a version 2): the confirmed total of the exercise's month, and the confirmed payments of the sample
 * period, which the exercise never enters. Computed from the tour state, so the view writes no figure.
 */
export type Consequence = {
  /** `YYYY-MM` of the exercise payment. */
  month: string
  confirmed_minor: number
  period: { from: string; to: string; count: number; total_minor: number }
}

export function consequence(state: TourState): Consequence | undefined {
  const payment = exercisePayment(state)
  if (!payment || payment.versions.length < 2) return undefined
  const confirmed = state.payments.filter(entry => statusOf(entry) === 'confirmed').map(entry => currentVersion(entry)!)
  const month = currentVersion(payment)!.date.slice(0, 7)
  const sum = (versions: typeof confirmed) => versions.reduce((total, version) => total + version.amount_minor, 0)
  const inPeriod = confirmed.filter(version => version.date >= periodFrom && version.date <= periodTo)
  return {
    month,
    confirmed_minor: sum(confirmed.filter(version => version.date.startsWith(`${month}-`))),
    period: { from: periodFrom.slice(0, 7), to: periodTo.slice(0, 7), count: inPeriod.length, total_minor: sum(inPeriod) },
  }
}
