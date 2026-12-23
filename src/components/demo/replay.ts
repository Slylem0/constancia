import { confirm, currentVersion, statusOf } from '../../lib/demo/ledger'
import { exerciseId } from '../../lib/demo/sample'
import { exercisePayment, tourReducer, type Action, type TourState } from '../../lib/demo/tour'

export type ReplayAction = Action | { type: 'tryOldAmount' }

export function canTryOldAmount(state: TourState) {
  const payment = exercisePayment(state)
  return state.role === 'worker' && state.view === 'payment' && state.paymentId === exerciseId
    && payment && currentVersion(payment)?.number === 2 && statusOf(payment) === 'confirmed'
}

// AC-18: ask the local ledger about version 1. Never apply a payment change from this replay.
export function replayReducer(state: TourState, action: ReplayAction): TourState {
  if (action.type !== 'tryOldAmount') return tourReducer(state, action)
  if (!canTryOldAmount(state)) return state
  const result = confirm(state.payments, {
    id: exerciseId, version: 1, actor: 'marisol', at: '2026-12-05T15:11:00Z',
  })
  return result.ok ? state : { ...state, error: result.reason }
}
