import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../i18n/catalogs'
import { currentVersion, roleOf, statusOf, versionHistory, type Payment, type Version } from '../../lib/demo/ledger'
import { sampleLetter, type SampleLetter } from '../../lib/demo/letter'
import { groupByMonth, type Month } from '../../lib/demo/months'
import { exercise, exerciseId } from '../../lib/demo/sample'
import { actorFor, consequence, disputeAmountMinor, exercisePayment, type TourState } from '../../lib/demo/tour'
import { displayDate } from '../../lib/verifier/certificate'
import { Button, interpolate, Notice, ScreenTitle, type Messages } from '../core-controls'
import { StatusStamp } from '../payment-status'
import { sampleMoney, paymentDate } from '../payment-values'
import { canTryOldAmount, type ReplayAction } from './replay'
import { nameOf, roleName } from './demo-parts'

// The tour's screens. They use the product's own markup and classes (receipts, status stamps, facts, notices)
// and its wording, but not its components that talk to the API client, so no screen here can make a request.
// Mirrored from src/components/payments.tsx: PaymentList, PaymentDetail and VersionHistory.

type Dispatch = (action: ReplayAction) => void
type Props = { t: Messages; locale: Locale; state: TourState; dispatch: Dispatch }

const zone = 'America/Bogota'
const sentenceCase = (text: string, locale: Locale) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)

const monthName = (month: string, locale: Locale, year = true) =>
  new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'long', ...(year && { year: 'numeric' }) })
    .format(new Date(`${month}-01T00:00:00Z`))

function monthLabel(month: string, locale: Locale) {
  return sentenceCase(monthName(month, locale), locale)
}

/** The party who has not confirmed the payment's current version yet, if any. */
function missingParty(payment: Payment) {
  const version = currentVersion(payment)!
  const role = (['worker', 'witness'] as const).find(entry =>
    !version.confirmations.some(confirmation => confirmation.role === entry && confirmation.decision === 'confirm'))
  return role && (role === 'worker' ? 'marisol' : payment.client)
}

function Receipt({ payment, t, locale, open }: { payment: Payment; t: Messages; locale: Locale; open: () => void }) {
  const version = currentVersion(payment)!
  const status = statusOf(payment)
  return <li className={`receipt ${status}`}>
    <button className="receipt-link" onClick={open}>
      <strong className="amount">{sampleMoney(version.amount_minor, locale)}</strong>
      <span>{nameOf(t, payment.client)}</span>
      <time dateTime={version.date}>{paymentDate(version.date, locale)}</time>
      <StatusStamp status={status} t={t} />
      {payment.versions.length > 1 && <span className="metadata">{interpolate(t['demo.corrected'], { number: version.number })}</span>}
    </button>
  </li>
}

function MonthGroup({ group, open, t, locale, dispatch }: { group: Month; open: boolean } & Omit<Props, 'state'>) {
  const summary = group.confirmed === 0 ? t['demo.month.none']
    : interpolate(t[group.confirmed === 1 ? 'demo.month.one' : 'demo.month.many'],
      { count: group.confirmed, total: sampleMoney(group.confirmed_minor, locale) })
  return <details className="demo-month" open={open}>
    <summary><h3>{monthLabel(group.month, locale)}</h3> <span className="metadata">{summary}</span></summary>
    <ul className="receipt-list">
      {group.payments.map(payment => <Receipt key={payment.id} payment={payment} t={t} locale={locale}
        open={() => dispatch({ type: 'openPayment', id: payment.id })} />)}
    </ul>
  </details>
}

/** Emily's "My payments": the list, month by month, with the one payment this tour records. */
export function WorkerHome({ t, locale, state, dispatch }: Props) {
  const recorded = Boolean(exercisePayment(state))
  return <>
    <ScreenTitle>{t.myPayments}</ScreenTitle>
    <p>{interpolate(t.greeting, { name: nameOf(t, 'marisol') })}</p>
    <div className="payment-actions">
      <Button disabled={recorded} aria-describedby={recorded ? 'demo-record-once' : undefined}
        onClick={() => dispatch({ type: 'startRecord' })}>{t.recordPayment}</Button>
      {recorded && <p id="demo-record-once" className="help">{t['demo.record.once']}</p>}
      <Button secondary onClick={() => dispatch({ type: 'openLetter' })}>{t['demo.viewLetter']}</Button>
    </div>
    {groupByMonth(state.payments).map((group, index) =>
      <MonthGroup key={group.month} group={group} open={index === 0} t={t} locale={locale} dispatch={dispatch} />)}
  </>
}

/** The "Record payment" form, with every value fixed: the tour takes no input from the visitor. */
export function RecordScreen({ t, locale, dispatch }: Omit<Props, 'state'>) {
  return <div className="form-screen">
    <ScreenTitle>{t.recordPayment}</ScreenTitle>
    <p>{t['demo.record.fixed']}</p>
    <dl className="facts">
      <div><dt>{t.witness}</dt><dd>{nameOf(t, exercise.client)}</dd></div>
      <div><dt>{t.amount}</dt><dd>{sampleMoney(exercise.amount_minor, locale)}</dd></div>
      <div><dt>{t.date}</dt><dd><time dateTime={exercise.date}>{displayDate(exercise.date, locale)}</time></dd></div>
      <div><dt>{t.method}</dt><dd>{t[exercise.method]}</dd></div>
    </dl>
    <div className="payment-actions">
      <Button onClick={() => dispatch({ type: 'record' })}>{t.savePayment}</Button>
      <Button secondary onClick={() => dispatch({ type: 'home' })}>{t.cancel}</Button>
    </div>
  </div>
}

function History({ payment, t, locale }: { payment: Payment; t: Messages; locale: Locale }) {
  const stamp = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: zone })
  const events = versionHistory(payment)
  const current = currentVersion(payment)!
  const text = (event: (typeof events)[number]) => {
    const name = nameOf(t, event.actor)
    const amount = sampleMoney(event.amount_minor, locale)
    switch (event.kind) {
      case 'recorded': return interpolate(t['demo.event.recorded'], { name, amount })
      case 'corrected': return roleOf(event.actor) === 'witness'
        ? interpolate(t['demo.event.corrected.client'], { name, amount, action: t.doesntMatch })
        : interpolate(t['demo.event.corrected.worker'], { name, amount })
      case 'confirmed': return interpolate(t['demo.event.confirmed'], { name, number: event.version })
      case 'unrecognised': return interpolate(t['demo.event.unrecognised'], { name })
    }
  }
  return <section className="demo-history" aria-labelledby="demo-history-title">
    <h3 id="demo-history-title">{t['demo.history.title']}</h3>
    <ol className="demo-events">
      {events.map(event => <li key={`${event.kind}-${event.version}-${event.actor}`}>
        <span>{text(event)}</span>
        <time dateTime={event.at}>{stamp.format(new Date(event.at))}</time>
      </li>)}
    </ol>
    {/* 012 AC-13: the history says a version counts only once both parties have confirmed it. */}
    <p className="help">{statusOf(payment) === 'confirmed'
      ? interpolate(t['demo.history.counts'], { number: current.number, replaced: t.replaced })
      : interpolate(t['demo.history.pending'], { name: nameOf(t, missingParty(payment) ?? payment.client), number: current.number })}</p>
  </section>
}

function VersionHistory({ payment, viewer, t, locale }: { payment: Payment; viewer: TourState['role']; t: Messages; locale: Locale }) {
  const stamp = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: zone })
  const current = currentVersion(payment)!
  const who = (actor: Version['author']) => actor === actorFor(viewer) ? t.authorYou : nameOf(t, actor)
  return <details className="version-history">
    <summary>{t.history}</summary>
    <ol className="receipt-list">{payment.versions.map((past, index) => {
      const previous = payment.versions[index - 1]
      const changes = previous && [
        past.amount_minor !== previous.amount_minor && t.amount,
        past.date !== previous.date && t.date,
        past.method !== previous.method && t.method,
      ].filter(Boolean).join(', ')
      return <li key={past.number} className="receipt">
        <h3>{interpolate(t.version, { number: past.number })}</h3>
        {past.number !== current.number && <strong className="replaced">{t.replaced}</strong>}
        <p>{sampleMoney(past.amount_minor, locale)} · {paymentDate(past.date, locale)} · {t[past.method]}</p>
        <dl className="facts">
          <div><dt>{t.author}</dt><dd>{who(past.author)}</dd></div>
          <div><dt>{t.recordedAt}</dt><dd>{stamp.format(new Date(past.at))}</dd></div>
          <div><dt>{t.changes}</dt><dd>{changes || t.noChanges}</dd></div>
        </dl>
        <h4>{t.confirmations}</h4>
        <ul>{past.confirmations.map(entry => <li key={entry.role}>
          {who(entry.actor)} · {t[entry.decision]} · {stamp.format(new Date(entry.at))}
        </li>)}</ul>
      </li>
    })}</ol>
  </details>
}

/** Whether a payment counts in Emily's record yet (003 status rule): once both confirmed its current version. */
function Counts({ payment, viewer, t }: { payment: Payment; viewer: TourState['role']; t: Messages }) {
  const version = currentVersion(payment)!
  const missing = missingParty(payment)
  const value = statusOf(payment) === 'confirmed' || !missing
    ? interpolate(t['demo.counts.yes'], { number: version.number })
    : roleOf(missing) === viewer ? interpolate(t['demo.counts.you'], { number: version.number })
    : interpolate(t['demo.counts.waiting'], { name: nameOf(t, missing), number: version.number })
  return <div><dt>{t['demo.counts.label']}</dt><dd>{value}</dd></div>
}

function OldAmount({ t, locale, state, dispatch }: Props) {
  const result = useRef<HTMLParagraphElement>(null)
  const rejected = state.error === 'stale'
  useEffect(() => {
    if (rejected) result.current?.focus()
  }, [rejected])

  return <div className="demo-replay">
    <p className="demo-tally-label">{t['demo.stale.simulation']}</p>
    {!rejected && <Button secondary onClick={() => dispatch({ type: 'tryOldAmount' })}>
      {t['demo.stale.action']}
    </Button>}
    <p role="status" ref={result} tabIndex={-1}>
      {rejected && <><strong>{interpolate(t['demo.stale.result'], { amount: sampleMoney(exercise.amount_minor, locale) })}</strong> {t['demo.stale.reason']}</>}
    </p>
    {rejected && <a target="_blank" rel="noopener"
      href="https://github.com/Slylem0/constancia/blob/d16a75c0f15eb27bef2ab9c29e7c4e6bbdab090c/tests/db/core.test.ts#L232">
      {t['demo.stale.test']}
    </a>}
  </div>
}

// Keep the previous computed total only as decorative ink while the new total rolls in.
function MonthTotal({ minor, locale }: { minor: number; locale: Locale }) {
  const [previous, setPrevious] = useState(minor)
  const changed = previous !== minor
  return <div className="demo-roll">
    {changed && <span aria-hidden="true">{sampleMoney(previous, locale)}</span>}
    <p className="demo-tally-total" aria-live="polite"
      onAnimationEnd={() => setPrevious(minor)}>{sampleMoney(minor, locale)}</p>
  </div>
}

/**
 * 012 AC-16: on the "Doesn't match" path, what the correction changes (the exercise month's confirmed total)
 * and what it does not (the sample period behind the live certificate). Every figure comes from the tour state.
 */
function Tally(props: Props) {
  const { t, locale, state } = props
  const shown = consequence(state)
  if (!shown) return null
  const { period } = shown
  return <section className="demo-tally" aria-labelledby="demo-tally-label">
    <p id="demo-tally-label" className="demo-tally-label">
      {interpolate(t['demo.consequence.total'], { month: locale === 'en' ? monthLabel(shown.month, locale) : monthName(shown.month, locale) })}
    </p>
    <MonthTotal minor={shown.confirmed_minor} locale={locale} />
    <p className="help">{interpolate(t['demo.consequence.unchanged'], {
      from: monthName(period.from, locale, false), to: monthName(period.to, locale, false),
      count: period.count, total: sampleMoney(period.total_minor, locale) })}</p>
    {canTryOldAmount(state) && <OldAmount {...props} />}
  </section>
}

/** 012 AC-12: Margaret's "Doesn't match". Like the record form, every value is fixed: nothing is typed. */
export function MismatchScreen({ t, locale, state, dispatch }: Props) {
  const payment = exercisePayment(state)!
  const version = currentVersion(payment)!
  const amount = sampleMoney(version.amount_minor, locale)
  const paid = sampleMoney(disputeAmountMinor, locale)
  return <div className="form-screen">
    <ScreenTitle>{t.doesntMatch}</ScreenTitle>
    <p>{interpolate(t['demo.mismatch.intro'], { amount, paid })}</p>
    <dl className="facts">
      <div><dt>{t['demo.mismatch.recorded']}</dt><dd><s>{amount}</s></dd></div>
      <div><dt>{t['demo.mismatch.paid']}</dt><dd><strong>{paid}</strong></dd></div>
      <div><dt>{t.date}</dt><dd><time dateTime={version.date}>{displayDate(version.date, locale)}</time></dd></div>
      <div><dt>{t.method}</dt><dd>{t[version.method]}</dd></div>
    </dl>
    <p className="help">{t['demo.mismatch.rule']}</p>
    <div className="payment-actions">
      <Button onClick={() => dispatch({ type: 'mismatch' })}>{t['demo.mismatch.send']}</Button>
      <Button secondary onClick={() => dispatch({ type: 'home' })}>{t.cancel}</Button>
    </div>
  </div>
}

/** One payment, as the worker sees it (details) or the client sees it (review). */
export function PaymentScreen({ t, locale, state, dispatch, payment }: Props & { payment: Payment }) {
  const version = currentVersion(payment)!
  const status = statusOf(payment)
  const worker = state.role === 'worker'
  const tour = payment.id === exerciseId
  const role = roleOf(actorFor(state.role))
  // Each role answers the current version once. Margaret answers only after Emily asked her; Emily answers
  // again only when Margaret authored a new version (012 AC-12, 003 AC-7).
  const canConfirm = tour && status === 'declared' && (worker || state.requested)
    && !version.confirmations.some(entry => entry.role === role)
  const canAsk = worker && tour && status === 'declared' && !state.requested
  const mismatched = worker && canConfirm && version.number > 1
  const author = version.author === actorFor(state.role) ? t.authorYou : nameOf(t, version.author)
  const motion = state.notice === 'confirmed' && status === 'confirmed' ? ' demo-confirmed'
    : state.notice === 'corrected' ? ' demo-corrected' : ''
  const notices = { recorded: t.recorded, confirmed: t.confirmedMessage, corrected: t['demo.notice.corrected'], requested: undefined }
  const notice = state.notice && notices[state.notice]
  return <>
    <ScreenTitle>{worker ? t.paymentDetails : t.reviewPayment}</ScreenTitle>
    {tour && <Tally dispatch={dispatch} t={t} locale={locale} state={state} />}
    <article className={`receipt featured ${status}${motion}`}>
      <strong className="amount">{sampleMoney(version.amount_minor, locale)}</strong>
      <StatusStamp status={status} t={t} />
      <dl className="facts">
        <div><dt>{t.witness}</dt><dd>{nameOf(t, payment.client)}</dd></div>
        <div><dt>{t.date}</dt><dd><time dateTime={version.date}>{paymentDate(version.date, locale)}</time></dd></div>
        <div><dt>{t.method}</dt><dd>{t[version.method]}</dd></div>
        <div><dt>{t.author}</dt><dd>{author}</dd></div>
        <Counts payment={payment} viewer={state.role} t={t} />
      </dl>
      <p className="metadata">{interpolate(t.version, { number: version.number })}</p>
    </article>
    {notice && <Notice>{notice}</Notice>}
    {mismatched && <Notice>{interpolate(t['demo.notice.mismatch'], { doesntMatch: t.doesntMatch, paid: sampleMoney(version.amount_minor, locale) })}</Notice>}
    {worker && tour && status === 'declared' && !mismatched && (state.requested
      ? <Notice>{t['demo.notice.requested']}</Notice>
      : <Notice>{t.waitingShare}</Notice>)}
    <div className="payment-actions">
      {canAsk && <Button onClick={() => dispatch({ type: 'request' })}>{t.askConfirmation}</Button>}
      {canConfirm && <Button onClick={() => dispatch({ type: 'confirm' })}>{t.confirmPayment}</Button>}
      {canConfirm && !worker && <Button secondary onClick={() => dispatch({ type: 'startMismatch' })}>{t.doesntMatch}</Button>}
      {worker && <Button secondary onClick={() => dispatch({ type: 'home' })}>{t.back}</Button>}
    </div>
    {canConfirm && !worker && <p className="help">{interpolate(t['demo.review.hint'], { unrecognised: t.unrecognised })}</p>}
    {canConfirm && !worker && <p className="help">{t['demo.review.reference']}</p>}
    {payment.versions.length > 1 && <History payment={payment} t={t} locale={locale} />}
    <VersionHistory payment={payment} viewer={state.role} t={t} locale={locale} />
  </>
}

/** Margaret's phone: the payment Emily asked her to confirm, or nothing yet. */
export function ClientScreen(props: Props) {
  const { t, state } = props
  const payment = exercisePayment(state)
  if (payment && state.requested && state.view === 'mismatch') return <MismatchScreen {...props} />
  if (payment && state.requested) return <PaymentScreen {...props} payment={payment} />
  return <>
    <ScreenTitle>{t.reviewPayment}</ScreenTitle>
    <p>{interpolate(t.greeting, { name: roleName(t, 'witness') })}</p>
    <Notice>{t['demo.review.empty']}</Notice>
  </>
}

/** `linkInGuide`: the guide's last step already offers the sample link (012 AC-14), so it is not repeated here. */
export function LetterScreen({ t, locale, dispatch, demoUrl, linkInGuide = false, letter = sampleLetter(locale) }: Omit<Props, 'state'> & {
  demoUrl: string; linkInGuide?: boolean; letter?: SampleLetter
}) {
  return <>
    {demoUrl && <div className="demo-separate">
      <p>{t['demo.letter.separate']}</p>
      {!linkInGuide && <a className="action secondary" href={demoUrl} target="_blank" rel="noreferrer">{t['landing.sample']}</a>}
    </div>}
    <ScreenTitle>{t['demo.letter.title']}</ScreenTitle>
    <Notice>{letter.origin === 'ai' ? t['demo.letter.preGenerated'] : t['demo.letter.standard']}</Notice>
    <section className="certificate-sheet" lang={locale} aria-label={t['demo.letter.title']}>
      <div className="demo-letter">{letter.text}</div>
    </section>
    <p>{t['one.demoCheck']} <a className="page-link" href="/check">{t['one.checkLink']}</a></p>
    <div className="payment-actions">
      <Button secondary onClick={() => dispatch({ type: 'back' })}>{t.back}</Button>
    </div>
  </>
}
