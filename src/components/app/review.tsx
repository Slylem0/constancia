'use client'

import { words } from '../../lib/speech/words'
import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../i18n/catalogs'
import type { Decision, Payment, PaymentValues, Profile, Version, WitnessLink } from '../../lib/api'
import { Button, interpolate, Notice, ScreenTitle, type MessageKey, type Messages, type Task } from '../core-controls'
import { catalogs } from '../../i18n/catalogs'
import { PaymentForm } from '../payments'
import { currentVersion, money, paymentDate } from '../payment-values'
import { ledger, monthInText, sums, turnOf, type Entry } from './month'
import { plural, sumText } from './words'

type State = 'open' | 'sending' | 'confirmed' | 'changed' | 'unknown' | 'unsent' | 'closed' | 'gone' | 'corrected' | 'disputed'
type Row = Entry & { ticked: boolean; state: State; before?: Version }

const answerable: State[] = ['open', 'changed', 'unknown', 'unsent']

/** What a payment that moved while it was on screen has become, for this person (AC-11). */
export function settle(row: Row, next: Payment | null, user: string): Row {
  const entry = next && ledger([next])[0]
  if (!entry) return { ...row, ticked: false, state: 'gone' }
  const turn = turnOf(entry, user)
  if (turn === 'mine') return entry.version.id === row.version.id
    ? { ...row, ...entry, state: 'unknown' }
    : { ...entry, ticked: false, state: 'changed', before: row.version }
  return { ...entry, ticked: false,
    state: turn === 'done' ? 'confirmed' : turn === 'stuck' ? 'closed' : entry.status === 'disputed' ? 'disputed' : 'corrected' }
}

/** One month, several payments, one tap. Each confirmation still names the exact version on this screen:
 *  the list is a snapshot, and nothing on it changes under the finger (AC-9 to AC-13). */
export function ReviewMonth({ t, locale, profile, links, entries, month, run, busy, respond, reload, correct, settled, back, next, review }: {
  t: Messages; locale: Locale; profile: Profile; links: WitnessLink[]; entries: Entry[]; month: string; run: Task; busy: boolean
  respond: (version: Version, decision: Decision) => Promise<void>; reload: (id: string) => Promise<Payment | null>
  correct: (payment: string, version: Version, values: PaymentValues) => Promise<void>
  /** The answers are in: the lists behind this screen can be read again. */
  settled: () => void; back: () => void; next?: { id: string; waiting: number }; review: (month: string) => void
}) {
  const [rows, setRows] = useState<Row[]>(() => entries.map(entry => ({ ...entry, ticked: false, state: 'open' })))
  const [open, setOpen] = useState<{ id: string; mode: 'choose' | 'correct' | 'dispute' }>()
  const [rowError, setRowError] = useState<MessageKey>()
  const [sent, setSent] = useState(false)
  const summary = useRef<HTMLParagraphElement>(null)
  const name = monthInText(month, locale)
  const left = rows.filter(row => answerable.includes(row.state))
  const ticked = left.filter(row => row.ticked)
  const confirmed = rows.filter(row => row.state === 'confirmed').length
  const finished = left.length === 0 && !busy

  useEffect(() => { if (sent && !busy) summary.current?.focus() }, [sent, busy])

  const put = (id: string, change: (row: Row) => Row) =>
    setRows(current => current.map(row => row.payment.id === id ? change(row) : row))

  async function confirm() {
    if (!ticked.length || busy) return
    setOpen(undefined)
    setSent(false)
    await run(async () => {
      for (const [index, row] of ticked.entries()) {
        const id = row.payment.id
        put(id, current => ({ ...current, state: 'sending' }))
        try {
          await respond(row.version, 'confirm')
          put(id, current => ({ ...current, ticked: false, state: 'confirmed' }))
        } catch (cause) {
          const reason = cause instanceof Error ? cause.message : ''
          if (reason === 'inactiveLink') {
            put(id, current => ({ ...current, ticked: false, state: 'closed' }))
            continue
          }
          if (reason === 'stalePayment') {
            const latest = await reload(id).catch(() => undefined)
            if (latest !== undefined) {
              put(id, current => settle(current, latest, profile.user_id))
              continue
            }
          }
          // No answer: this one may or may not be recorded, and the rest were never sent. Asking again is safe,
          // because the same answer to the same version is recorded once.
          const rest = new Set(ticked.slice(index + 1).map(other => other.payment.id))
          setRows(current => current.map(other => other.payment.id === id ? { ...other, state: 'unknown' }
            : rest.has(other.payment.id) ? { ...other, state: 'unsent' } : other))
          throw cause
        }
      }
    })
    setSent(true)
    settled()
  }

  /** Corrections and disagreements touch one row, so what goes wrong is said in that row. */
  const change = (id: string): Task => async action => {
    setRowError(undefined)
    await run(async () => {
      try {
        await action()
        setOpen(undefined)
      } catch (cause) {
        const reason = cause instanceof Error ? cause.message : ''
        if (reason === 'dataRights.locked') throw cause
        if (reason === 'stalePayment') {
          const latest = await reload(id).catch(() => undefined)
          if (latest !== undefined) {
            put(id, current => settle(current, latest, profile.user_id))
            setOpen(undefined)
            return
          }
        }
        setRowError(Object.hasOwn(catalogs.en, reason) ? reason as MessageKey : 'requestFailed')
      }
    })
    settled()
  }

  function message(row: Row) {
    const worker = row.payment.link.worker?.name ?? t.workerRole
    if (row.state === 'open') return undefined
    if (row.state === 'changed' && row.before) return interpolate(t['app.row.changed'], {
      before: `${money(row.before.amount_minor, row.before.currency, locale)}, ${paymentDate(row.before.payment_date, locale)}`,
    })
    return interpolate(t[`app.row.${row.state}`], { name: worker })
  }

  return <div className="review" data-speech={finished || open ? undefined : t['app.reviewIntro'] + ' ' + t['listen.review']}>
    <Button secondary className="back" disabled={busy} onClick={back}>{interpolate(t['app.backToMonth'], { month: name })}</Button>
    <ScreenTitle>{interpolate(t['app.reviewTitle'], { month: name })}</ScreenTitle>
    <p>{t['app.reviewIntro']}</p>
    {left.length > 1 && <Button secondary className="tick-all" disabled={busy} onClick={() => {
      const all = ticked.length < left.length
      setRows(current => current.map(row => answerable.includes(row.state) ? { ...row, ticked: all } : row))
    }}>{t[ticked.length < left.length ? 'app.tickAll' : 'app.untickAll']}</Button>}
    <ul className="review-rows">{rows.map(row => {
      const { payment: { id, link }, version } = row
      const can = answerable.includes(row.state)
      const opened = open?.id === id ? open.mode : undefined
      const note = message(row)
      const worker = link.worker?.name ?? t.workerRole
      return <li key={id} data-speech={open && !opened ? undefined : [
        words(locale).payment(row, profile.user_id, links, !note), row.state === 'changed' ? t['listen.changed'] : note,
        opened === 'choose' && t['listen.choose'],
        can && row.ticked && t['listen.selected'], opened === 'dispute' && t.disputePrompt].filter(Boolean).join(' ')}
        data-review={id} data-state={row.state}>
        <label className="review-pick">
          {can || row.state === 'sending'
            ? <input type="checkbox" checked={row.ticked} disabled={busy} onChange={event => {
              const { checked } = event.target
              put(id, current => ({ ...current, ticked: checked }))
            }} />
            : <span className={row.state === 'confirmed' ? 'confirmed' : row.state === 'disputed' ? 'disputed' : 'declared'}>
              <span className="status-icon" aria-hidden="true" /></span>}
          <span className="review-what">
            <strong className="review-amount">{money(version.amount_minor, version.currency, locale)}</strong>{' '}
            <span>{paymentDate(version.payment_date, locale)}</span>{' '}
            <span className="line-method">{t[version.method]}
              {version.reference && <>, {interpolate(t.referenceInline, { reference: version.reference })}</>}</span>{' '}
            <span className="line-method">{interpolate(t['app.recordedBy'], { name: worker })}</span>
          </span>
        </label>
        {note && <p className={`row-note ${row.state}`} role="status">{note}</p>}
        {can && !opened && <button type="button" className="text-action" disabled={busy}
          onClick={() => {
            setRowError(undefined)
            // A payment in doubt leaves the batch at once.
            put(id, current => ({ ...current, ticked: false }))
            setOpen({ id, mode: 'choose' })
          }}>
          {t['app.notRight']}<span className="sr-only">, {money(version.amount_minor, version.currency, locale)}, {paymentDate(version.payment_date, locale)}</span>
        </button>}
        {can && opened && <div className="review-fix">
          {rowError && <Notice error>{t[rowError]}</Notice>}
          {opened === 'choose' && <div className="payment-actions">
            <Button secondary disabled={busy} onClick={() => setOpen({ id, mode: 'correct' })}>{t['app.fix']}</Button>
            <Button secondary disabled={busy} onClick={() => setOpen({ id, mode: 'dispute' })}>{t.unrecognised}</Button>
          </div>}
          {opened === 'correct' && <PaymentForm t={t} links={links} payments={[]} profile={profile} headingLevel={3} version={version}
            run={change(id)} busy={busy} save={async (_, values) => {
              await correct(id, version, values)
              const latest = await reload(id).catch(() => null)
              put(id, current => ({ ...current, version: (latest && currentVersion(latest)) ?? { ...version, ...values, payment_date: values.date },
                ticked: false, state: 'corrected' }))
            }} />}
          {opened === 'dispute' && <div className="payment-actions">
            <p>{t.disputePrompt}</p>
            <Button disabled={busy} onClick={() => void change(id)(async () => {
              await respond(version, 'unrecognized')
              put(id, current => ({ ...current, ticked: false, state: 'disputed' }))
            })}>{busy ? t.working : t.confirmDispute}</Button>
          </div>}
          <Button secondary disabled={busy} onClick={() => setOpen(undefined)}>{t.cancel}</Button>
        </div>}
      </li>
    })}</ul>
    {/* While a correction or a report is open, its own button is the only main one. */}
    <div className="review-bar" hidden={!!open && open.mode !== 'choose'}>
      {(sent || finished) && <p ref={summary} tabIndex={-1} role="status">{finished
        ? interpolate(t['app.reviewDone'], { month: name })
        : interpolate(t['app.reviewResult'], { confirmed, left: left.length })}</p>}
      {!finished && <>
        <Button disabled={busy || !ticked.length} aria-describedby={ticked.length ? undefined : 'tick-first'} onClick={() => void confirm()}>
          {busy ? t.working : ticked.length ? plural(t, 'app.confirmTicked', ticked.length, { sum: sumText(sums(ticked.map(row => row.version)), locale) })
            : t.confirmPayment}
        </Button>
        {!ticked.length && !busy && <p id="tick-first" className="help">{t['app.tickFirst']}</p>}
      </>}
      {finished && (next
        ? <Button onClick={() => review(next.id)}>{interpolate(t['app.reviewTitle'], { month: monthInText(next.id, locale) })}</Button>
        : <Button onClick={back}>{interpolate(t['app.seeMonth'], { month: name })}</Button>)}
    </div>
  </div>
}
