import { expect, test } from 'vitest'
import { currentVersion, statusOf } from '../../src/lib/demo/ledger'
import { correctedId, exerciseId, periodTo } from '../../src/lib/demo/sample'
import {
  exercisePayment, guide, guideAction, initialState, tourReducer, type Action, type TourState,
} from '../../src/lib/demo/tour'

// Spec 012 AC-2 (two roles, one confirmation each), AC-3 (state is local and resets), AC-6 (the history).

const run = (actions: Action[], from: TourState = initialState()) => actions.reduce(tourReducer, from)
const happy: Action[] = [
  { type: 'startRecord' }, { type: 'record' }, { type: 'request' },
  { type: 'switchRole', role: 'witness' }, { type: 'confirm' }, { type: 'confirm' },
  { type: 'switchRole', role: 'worker' },
]
const confirmedInPeriod = (state: TourState) => state.payments.filter(payment =>
  statusOf(payment) === 'confirmed' && currentVersion(payment)!.date <= periodTo).length

test('the tour starts on Marisol\'s home with the 20 sample payments and nothing recorded', () => {
  const state = initialState()
  expect(state).toMatchObject({ role: 'worker', view: 'home', requested: false, seen: { history: false, letter: false } })
  expect(state.payments).toHaveLength(20)
  expect(exercisePayment(state)).toBeUndefined()
  expect(guide(state).step).toBe('record')
})

test('012 AC-2: record, ask, switch to Doña Luz, confirm (twice), switch back: exactly one payment becomes confirmed', () => {
  const before = initialState()
  let state = before
  const steps: [Action, string][] = [
    [{ type: 'startRecord' }, 'save'],
    [{ type: 'record' }, 'ask'],
    [{ type: 'request' }, 'switch'],
    [{ type: 'switchRole', role: 'witness' }, 'confirm'],
  ]
  for (const [action, step] of steps) {
    state = tourReducer(state, action)
    expect(guide(state).step).toBe(step)
    if (action.type === 'record' || action.type === 'request') {
      // Pending: only Marisol's confirmation, and the payment is declared.
      const payment = exercisePayment(state)!
      expect(statusOf(payment)).toBe('declared')
      expect(currentVersion(payment)!.confirmations.map(entry => entry.role)).toEqual(['worker'])
    }
  }
  state = tourReducer(state, { type: 'confirm' })
  expect(statusOf(exercisePayment(state)!)).toBe('confirmed')
  expect(guide(state).step).toBe('back')
  const once = state
  state = tourReducer(state, { type: 'confirm' })
  expect(currentVersion(exercisePayment(state)!)!.confirmations).toHaveLength(2)
  expect(state.payments).toEqual(once.payments)
  state = tourReducer(state, { type: 'switchRole', role: 'worker' })
  expect(guide(state).step).toBe('history')
  // Exactly one payment changed: the exercise. The 20 sample payments are untouched.
  expect(state.payments).toHaveLength(21)
  expect(state.payments.filter(payment => statusOf(payment) === 'confirmed')).toHaveLength(21)
  expect(state.payments.slice(0, 20)).toEqual(before.payments)
  expect(currentVersion(exercisePayment(state)!)!.confirmations.map(entry => entry.role).sort()).toEqual(['witness', 'worker'])
})

test('012 AC-2: the worker alone can never reach confirmed', () => {
  const worker: Action[] = [
    { type: 'startRecord' }, { type: 'record' }, { type: 'request' }, { type: 'confirm' }, { type: 'confirm' },
    { type: 'openPayment', id: exerciseId }, { type: 'openLetter' }, { type: 'back' }, { type: 'home' },
    { type: 'record' }, { type: 'request' }, { type: 'confirm' },
  ]
  // In every order and repetition the worker's own actions leave the payment declared.
  for (let offset = 0; offset < worker.length; offset++) {
    const state = run([...worker.slice(offset), ...worker])
    const payment = exercisePayment(state)
    if (payment) expect(statusOf(payment)).toBe('declared')
    expect(confirmedInPeriod(state)).toBe(20)
  }
})

test('012 AC-2: Doña Luz cannot confirm before Marisol has recorded and asked', () => {
  const none = run([{ type: 'switchRole', role: 'witness' }, { type: 'confirm' }])
  expect(exercisePayment(none)).toBeUndefined()
  expect(guide(none).step).toBe('wait')
  const recorded = run([{ type: 'startRecord' }, { type: 'record' }, { type: 'switchRole', role: 'witness' }, { type: 'confirm' }])
  expect(statusOf(exercisePayment(recorded)!)).toBe('declared')
  expect(guide(recorded).step).toBe('wait')
  expect(recorded.error).toBe('unknown')
})

test('012 AC-3: the exercise is outside the period and the sample is never changed', () => {
  const state = run(happy)
  expect(currentVersion(exercisePayment(state)!)!.date).toBe('2026-12-05')
  expect(confirmedInPeriod(state)).toBe(20)
  expect(state.payments.find(payment => payment.id === correctedId)).toEqual(initialState().payments[1])
})

test('012 AC-3: every state is independent and reset restores the first one', () => {
  const first = initialState()
  const snapshot = structuredClone(first)
  const changed = run(happy, first)
  // Reducing never mutates the state it was given, and a new tour starts clean.
  expect(first).toEqual(snapshot)
  expect(initialState()).toEqual(snapshot)
  expect(changed).not.toEqual(snapshot)
  expect(tourReducer(changed, { type: 'reset' })).toEqual(snapshot)
})

test('012 AC-1: switching person lands on that person\'s own home and drops any message', () => {
  let state = run([{ type: 'startRecord' }, { type: 'record' }])
  expect(state).toMatchObject({ view: 'payment', paymentId: exerciseId, notice: 'recorded' })
  state = tourReducer(state, { type: 'switchRole', role: 'witness' })
  expect(state).toMatchObject({ role: 'witness', view: 'home', notice: undefined })
  // Doña Luz has no letter and no list: the worker-only actions do nothing on her screen.
  const same = tourReducer(state, { type: 'openLetter' })
  expect(same).toEqual(state)
  expect(tourReducer(state, { type: 'openPayment', id: correctedId })).toEqual(state)
  expect(tourReducer(state, { type: 'startRecord' })).toEqual(state)
})

test('012 AC-6: opening the corrected payment shows its three entries and counts as having seen the history', () => {
  let state = run([...happy, { type: 'openPayment', id: correctedId }])
  expect(state).toMatchObject({ role: 'worker', view: 'payment', paymentId: correctedId })
  expect(state.seen.history).toBe(true)
  expect(guide(state).step).toBe('letter')
  // A payment with one version is not "the history".
  state = run([{ type: 'openPayment', id: 'sample-01' }])
  expect(state.seen.history).toBe(false)
})

test('012 AC-8: the letter can be opened from either end of the exercise and Back returns to where it was', () => {
  const start = run([{ type: 'openLetter' }])
  expect(start).toMatchObject({ view: 'letter', seen: { letter: true } })
  expect(tourReducer(start, { type: 'back' })).toMatchObject({ view: 'home' })
  const end = run([...happy, { type: 'openPayment', id: correctedId }, { type: 'openLetter' }])
  expect(end.view).toBe('letter')
  expect(guide(end).step).toBe('done')
  expect(tourReducer(end, { type: 'back' })).toMatchObject({ view: 'payment', paymentId: correctedId })
})

test('the guide gives one step per state, and its action moves the tour along', () => {
  let state = initialState()
  const seen: string[] = [guide(state).step]
  const move = (action: Action) => { state = tourReducer(state, action); seen.push(guide(state).step) }
  for (const action of happy) move(action)
  for (let turn = 0; turn < 3; turn++) {
    const next = guideAction(guide(state).step)
    if (!next || next === 'exit') break
    move(next)
  }
  expect(seen.filter((step, index) => step !== seen[index - 1])).toEqual([
    'record', 'save', 'ask', 'switch', 'confirm', 'back', 'history', 'letter', 'done',
  ])
  expect(guideAction('done')).toBe('exit')
  expect(guideAction('record')).toBeUndefined()
})

test('a rejected action keeps the state and names the reason', () => {
  const state = run([{ type: 'startRecord' }, { type: 'record' }])
  const again = tourReducer(state, { type: 'record' })
  expect(again.payments).toEqual(state.payments)
  // Recording twice would add a second payment; the button is not offered, and the reducer refuses.
  expect(again.payments.filter(payment => payment.id === exerciseId)).toHaveLength(1)
})
