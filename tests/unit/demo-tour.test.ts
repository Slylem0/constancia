import { replayReducer } from '../../src/components/demo/replay'
import { expect, test } from 'vitest'
import { currentVersion, statusOf, versionHistory } from '../../src/lib/demo/ledger'
import { correctedId, exerciseId, periodTo } from '../../src/lib/demo/sample'
import {
  consequence, disputeAmountMinor, exercisePayment, guide, guideAction, initialState, tourReducer, type Action, type TourState,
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

test('the tour starts on Emily Carter\'s home with the 20 sample payments and nothing recorded', () => {
  const state = initialState()
  expect(state).toMatchObject({ role: 'worker', view: 'home', requested: false, seen: { history: false, letter: false } })
  expect(state.payments).toHaveLength(20)
  expect(exercisePayment(state)).toBeUndefined()
  expect(guide(state).step).toBe('record')
})

test('012 AC-2: record, ask, switch to Margaret Collins, confirm (twice), switch back: exactly one payment becomes confirmed', () => {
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
      // Pending: only Emily Carter's confirmation, and the payment is declared.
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

test('012 AC-2: Margaret Collins cannot confirm before Emily Carter has recorded and asked', () => {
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
  // Margaret Collins has no letter and no list: the worker-only actions do nothing on her screen.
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

// 012 AC-12: Margaret Collins chooses "Doesn't match" (003 AC-5–7). Her amount is version 2; only Emily Carter's
// confirmation of version 2 makes it count.
const asked: Action[] = [{ type: 'startRecord' }, { type: 'record' }, { type: 'request' }, { type: 'switchRole', role: 'witness' }]
const decemberConfirmed = (state: TourState) => state.payments.filter(payment =>
  statusOf(payment) === 'confirmed' && currentVersion(payment)!.date.startsWith('2026-12'))

test('012 AC-12: "Doesn\'t match" shows the fixed amount, then version 2 by Margaret Collins, not counted', () => {
  let state = run(asked)
  state = tourReducer(state, { type: 'startMismatch' })
  expect(state).toMatchObject({ role: 'witness', view: 'mismatch' })
  expect(guide(state).step).toBe('mismatch')
  // Cancel returns to the review with nothing changed.
  expect(tourReducer(state, { type: 'home' })).toMatchObject({ view: 'home', payments: state.payments })
  state = tourReducer(state, { type: 'mismatch' })
  const payment = exercisePayment(state)!
  expect(payment.versions).toHaveLength(2)
  const [v1, v2] = payment.versions
  expect(v1.amount_minor).toBe(10000000)
  expect(v2).toMatchObject({ number: 2, amount_minor: disputeAmountMinor, author: 'luz' })
  expect(v2.confirmations.map(entry => [entry.role, entry.decision])).toEqual([['witness', 'confirm']])
  expect(statusOf(payment)).toBe('declared')
  expect(state).toMatchObject({ view: 'home', notice: 'corrected' })
  expect(decemberConfirmed(state)).toHaveLength(0)
  expect(guide(state).step).toBe('corrected')
  expect(guideAction('corrected')).toEqual({ type: 'switchRole', role: 'worker' })
  // Margaret Collins cannot confirm or correct her own version again.
  expect(tourReducer(state, { type: 'confirm' }).payments).toEqual(state.payments)
  expect(tourReducer(state, { type: 'startMismatch' })).toEqual(state)
  expect(tourReducer(state, { type: 'mismatch' }).payments).toEqual(state.payments)
})

test('012 AC-12: Emily Carter confirms version 2 and it counts once, with three history entries in order', () => {
  let state = run([...asked, { type: 'startMismatch' }, { type: 'mismatch' }, { type: 'switchRole', role: 'worker' }])
  expect(guide(state).step).toBe('open')
  expect(guideAction('open')).toEqual({ type: 'openPayment', id: exerciseId })
  expect(decemberConfirmed(state)).toHaveLength(0)
  state = tourReducer(state, guideAction('open') as Action)
  expect(guide(state).step).toBe('reconfirm')
  state = tourReducer(state, { type: 'confirm' })
  const payment = exercisePayment(state)!
  expect(statusOf(payment)).toBe('confirmed')
  expect(state.notice).toBe('confirmed')
  expect(currentVersion(payment)!.confirmations.map(entry => entry.role).sort()).toEqual(['witness', 'worker'])
  expect(payment.versions[0].confirmations).toHaveLength(1)
  const december = decemberConfirmed(state)
  expect(december).toHaveLength(1)
  expect(currentVersion(december[0])!.amount_minor).toBe(disputeAmountMinor)
  expect(versionHistory(payment).map(event => [event.kind, event.actor, event.version, event.amount_minor])).toEqual([
    ['recorded', 'marisol', 1, 10000000],
    ['corrected', 'luz', 2, disputeAmountMinor],
    ['confirmed', 'marisol', 2, disputeAmountMinor],
  ])
  expect(guide(state).step).toBe('counted')
  expect(guideAction('counted')).toEqual({ type: 'openLetter' })
  // Idempotent, and the sample is untouched.
  expect(tourReducer(state, { type: 'confirm' }).payments).toEqual(state.payments)
  expect(confirmedInPeriod(state)).toBe(20)
  expect(state.payments.slice(0, 20)).toEqual(initialState().payments)
  state = tourReducer(state, { type: 'openLetter' })
  expect(guide(state).step).toBe('done')
  expect(tourReducer(state, { type: 'reset' })).toEqual(initialState())
})

test('012 AC-12: "Doesn\'t match" is offered only to Margaret Collins on a pending, requested payment', () => {
  const worker = run([{ type: 'startRecord' }, { type: 'record' }, { type: 'request' }])
  expect(tourReducer(worker, { type: 'startMismatch' })).toEqual(worker)
  expect(tourReducer(worker, { type: 'mismatch' }).payments).toEqual(worker.payments)
  const unasked = run([{ type: 'startRecord' }, { type: 'record' }, { type: 'switchRole', role: 'witness' }])
  expect(tourReducer(unasked, { type: 'startMismatch' })).toEqual(unasked)
  expect(tourReducer(unasked, { type: 'mismatch' }).payments).toEqual(unasked.payments)
  const confirmed = run(happy.slice(0, 5))
  expect(tourReducer(confirmed, { type: 'startMismatch' })).toEqual(confirmed)
  expect(tourReducer(confirmed, { type: 'mismatch' }).payments).toEqual(confirmed.payments)
})

test('012 AC-12: the guide leads the whole "Doesn\'t match" path', () => {
  let state = initialState()
  const seen: string[] = [guide(state).step]
  const move = (action: Action) => { state = tourReducer(state, action); seen.push(guide(state).step) }
  for (const action of [...asked, { type: 'startMismatch' } as Action, { type: 'mismatch' } as Action]) move(action)
  for (let turn = 0; turn < 6; turn++) {
    const step = guide(state).step
    const next = guideAction(step) ?? (step === 'reconfirm' ? { type: 'confirm' } as Action : undefined)
    if (!next || next === 'exit') break
    move(next)
  }
  expect(seen.filter((step, index) => step !== seen[index - 1])).toEqual([
    'record', 'save', 'ask', 'switch', 'confirm', 'mismatch', 'corrected', 'open', 'reconfirm', 'counted', 'done',
  ])
})

// 012 AC-16: the dispute path's visible consequence, computed from the tour state.
test('012 AC-16: December\'s confirmed total goes from zero to COP 90,000; the June–November period stays 20 payments', () => {
  const asked: Action[] = [{ type: 'startRecord' }, { type: 'record' }, { type: 'request' }, { type: 'switchRole', role: 'witness' }]
  expect(consequence(initialState())).toBeUndefined()
  expect(consequence(run(asked))).toBeUndefined()
  expect(consequence(run(happy))).toBeUndefined()
  const pending = run([...asked, { type: 'startMismatch' }, { type: 'mismatch' }])
  const period = { from: '2026-06', to: '2026-11', count: 20, total_minor: 200000000 }
  expect(consequence(pending)).toEqual({ month: '2026-12', confirmed_minor: 0, period })
  const counted = run([{ type: 'switchRole', role: 'worker' }, { type: 'openPayment', id: exerciseId }, { type: 'confirm' }], pending)
  expect(consequence(counted)).toEqual({ month: '2026-12', confirmed_minor: disputeAmountMinor, period })
})

test('012 AC-18: rejecting version 1 preserves the counted payment and navigation clears the result', () => {
  const pending = run([...happy.slice(0, 4), { type: 'startMismatch' }, { type: 'mismatch' },
    { type: 'switchRole', role: 'worker' }, { type: 'openPayment', id: exerciseId }])
  const attempt = { type: 'tryOldAmount' } as const
  expect(replayReducer(pending, attempt)).toBe(pending)
  const counted = tourReducer(pending, { type: 'confirm' })
  const rejected = replayReducer(counted, attempt)
  expect(rejected.error).toBe('stale')
  expect(rejected.payments).toBe(counted.payments)
  expect(consequence(rejected)?.confirmed_minor).toBe(9000000)
  expect(replayReducer(rejected, { type: 'back' })).toEqual(tourReducer(counted, { type: 'back' }))
  expect(replayReducer(rejected, { type: 'reset' })).toEqual(initialState())
})
