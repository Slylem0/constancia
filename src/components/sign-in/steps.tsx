import type { Messages } from '../core-controls'

export type SignInStep = 'email' | 'code' | 'done'
const order: SignInStep[] = ['email', 'code', 'done']

// Where the visitor is: email, code, done. Words carry the state, not color: a finished step has a
// check, the current one is solid, the next ones are dashed (not yet, like a declared sheet).
export function SignInSteps({ t, step }: { t: Messages; step: SignInStep }) {
  const current = order.indexOf(step)
  return <ol className="signin-steps" aria-label={t['signIn.steps']}>
    {order.map((name, index) => {
      const finished = index < current || step === 'done'
      return <li key={name} className={index < current ? 'finished' : index === current ? 'current' : 'next'}
        aria-current={index === current ? 'step' : undefined}>
        <span className="step-mark" aria-hidden="true">
          {finished && <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor"
            strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3.2L13 4.6" /></svg>}
        </span>
        <span className="step-name">{t[`signIn.step.${name}`]}</span>
        {index < current && <span className="sr-only"> {t['signIn.step.completed']}</span>}
      </li>
    })}
  </ol>
}
