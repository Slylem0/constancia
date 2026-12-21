import { confirm, currentVersion, record, statusOf, type Actor, type Failure, type Payment, type Role, type Status } from './ledger'
import { correctedId, exercise, exerciseId, exerciseTimes, samplePayments } from './sample'

// The tour's state (spec 012 AC-1 to AC-3, AC-6, AC-8): one pure reducer, no clock, no network, no store.
// A reload, Reset or a second tab starts from `initialState()`, which is rebuilt from the sample every time.
//
// Whose screen it is decides who acts: on Marisol's screen the actor is Marisol, on Doña Luz's it is Doña
// Luz. The ledger applies spec 003, so the worker alone can never make the exercise payment confirmed.

export type View = 'home' | 'record' | 'payment' | 'letter'
export type Notice = 'recorded' | 'requested' | 'confirmed'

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

export function tourReducer(state: TourState, action: Action): TourState {
  if (action.type === 'reset') return initialState()
  if (action.type === 'switchRole') {
    return { ...without(state), role: action.role, view: 'home', paymentId: undefined }
  }
  const worker = state.role === 'worker'
  switch (action.type) {
    case 'home':
      return worker ? { ...without(state), view: 'home', paymentId: undefined } : state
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
      const outcome = confirm(state.payments, { id: payment.id, version, actor: actorFor(state.role), at: exerciseTimes.confirmed })
      if (!outcome.ok) return fail(state, outcome.reason)
      if (outcome.payments === state.payments) return state
      return { ...without(state), payments: outcome.payments, notice: 'confirmed' }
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

export function guide(state: TourState): { step: Step; status: Status | 'none' } {
  const payment = exercisePayment(state)
  const status = payment ? statusOf(payment) : 'none'
  const step = ((): Step => {
    if (state.role === 'witness') {
      if (status === 'confirmed') return 'back'
      return status === 'declared' && state.requested ? 'confirm' : 'wait'
    }
    if (status === 'none') return state.view === 'record' ? 'save' : 'record'
    if (status === 'declared') return state.requested ? 'switch' : 'ask'
    if (!state.seen.history) return 'history'
    return state.seen.letter ? 'done' : 'letter'
  })()
  return { step, status }
}

/** What the guide's own button does. The record, save, ask and confirm steps use the button on the screen itself. */
export function guideAction(step: Step): Action | 'exit' | undefined {
  switch (step) {
    case 'switch': return { type: 'switchRole', role: 'witness' }
    case 'wait': case 'back': return { type: 'switchRole', role: 'worker' }
    case 'history': return { type: 'openPayment', id: correctedId }
    case 'letter': return { type: 'openLetter' }
    case 'done': return 'exit'
    default: return undefined
  }
}
