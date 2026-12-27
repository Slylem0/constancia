import Link from 'next/link'
import type { Locale } from '../../i18n/catalogs'
import { exercise } from '../../lib/demo/sample'
import { disputeAmountMinor, guide, guideAction, type Action, type Step, type TourState } from '../../lib/demo/tour'
import type { Actor, Role } from '../../lib/demo/ledger'
import { displayDate } from '../../lib/verifier/certificate'
import { Button, interpolate, type Messages } from '../core-controls'
import { sampleMoney } from '../payment-values'

export const nameOf = (t: Messages, actor: Actor) => t[`demo.name.${actor}` as const]
export const roleName = (t: Messages, role: Role) => nameOf(t, role === 'worker' ? 'marisol' : 'luz')

type Dispatch = (action: Action) => void

/** The persistent label: whose phone this is, that the data is made up, that it is a local simulation. */
export function DemoBar({ t, role, reset }: { t: Messages; role: Role; reset: () => void }) {
  return <section className="demo-bar" aria-label={t['demo.bar.label']}>
    <div className="demo-bar-inner">
      <p className="demo-identity" aria-live="polite"><span key={role}>{interpolate(t['demo.bar.youAre'], { name: roleName(t, role) })}</span></p>
      <div className="demo-bar-actions">
        <Link className="action secondary" href="/" prefetch={false} aria-label={t['demo.exit.label']}>{t['demo.exit']}</Link>
        <Button secondary aria-label={t['demo.reset.label']} onClick={reset}>{t['demo.reset']}</Button>
      </div>
      <ul className="demo-tags">
        <li className="demo-tag">{t['demo.tag.fictional']}</li>
        <li className="demo-tag">{t['demo.tag.simulation']}</li>
      </ul>
      <p className="demo-bar-detail">{t['demo.bar.detail']}</p>
    </div>
  </section>
}

/**
 * One short instruction and, when the next action is not a button on the phone itself, the one button for it.
 * At Margaret's review it offers both of her choices instead, side by side and equal (012 AC-15).
 */
export function Guide({ t, locale, state, dispatch, demoUrl }: { demoUrl: string; t: Messages; locale: Locale; state: TourState; dispatch: Dispatch }) {
  const { step } = guide(state)
  // The steps whose button is on the phone itself name that button in the instruction.
  const buttons: Partial<Record<Step, string>> = {
    record: t.recordPayment, save: t.savePayment, ask: t.askConfirmation, confirm: t.confirmPayment,
    mismatch: t['demo.mismatch.send'], reconfirm: t.confirmPayment,
  }
  const instruction = step === 'done' && !demoUrl ? 'demo.guide.offline' : `demo.guide.${step}` as const
  const text = interpolate(t[instruction], {
    action: buttons[step] ?? '', amount: sampleMoney(exercise.amount_minor, locale), date: displayDate(exercise.date, locale),
    paid: sampleMoney(disputeAmountMinor, locale), doesntMatch: t.doesntMatch,
  })
  const next = guideAction(step)
  const labels: Partial<Record<Step, string>> = {
    switch: interpolate(t['demo.switchTo'], { name: roleName(t, 'witness') }),
    wait: interpolate(t['demo.switchTo'], { name: roleName(t, 'worker') }),
    back: interpolate(t['demo.switchTo'], { name: roleName(t, 'worker') }),
    corrected: interpolate(t['demo.switchTo'], { name: roleName(t, 'worker') }),
    history: t['demo.openCorrected'], letter: t['demo.viewLetter'], done: demoUrl ? t['landing.sample'] : t.homeLink,
    open: t['demo.openExercise'], counted: t['demo.viewLetter'],
  }
  const label = labels[step]
  return <section className="demo-guide" aria-label={t['demo.guide.label']}>
    <p className="demo-instruction" aria-live="polite" data-step={step}>{text}</p>
    {/* 012 AC-14: with a live sample the tour ends on it; Exit stays in the bar. Offline it ends at home. */}
    {next === 'exit' && (demoUrl
      ? <a className="action" href={demoUrl} target="_blank" rel="noreferrer">{label}</a>
      : <Link className="action" href="/" prefetch={false}>{label}</Link>)}
    {/* 012 AC-15: Margaret's two peer choices, so the correction is found without reading the phone. */}
    {step === 'confirm' && <div className="demo-choices">
      <Button secondary onClick={() => dispatch({ type: 'confirm' })}>
        {interpolate(t['demo.choice.confirm'], { amount: sampleMoney(exercise.amount_minor, locale) })}</Button>
      <Button secondary onClick={() => dispatch({ type: 'startMismatch' })}>
        {interpolate(t['demo.choice.correct'], { paid: sampleMoney(disputeAmountMinor, locale) })}</Button>
    </div>}
    {next && next !== 'exit' && <Button onClick={() => dispatch(next)}>{label}</Button>}
  </section>
}

/** The role switch: two large buttons, one per person. The pressed one is whose phone is on screen. */
export function RoleSwitch({ t, role, dispatch }: { t: Messages; role: Role; dispatch: Dispatch }) {
  return <section className="demo-switch" aria-label={t['demo.switch.label']}>
    <p className="demo-switch-label" aria-hidden="true">{t['demo.switch.label']}</p>
    <div className="demo-people">
      {(['worker', 'witness'] as const).map(person => <button key={person} className="demo-person" data-person={person}
        aria-pressed={role === person} onClick={() => dispatch({ type: 'switchRole', role: person })}>
        <strong>{roleName(t, person)}</strong>
        <span>{t[`demo.role.${person}`]}</span>
      </button>)}
    </div>
  </section>
}
