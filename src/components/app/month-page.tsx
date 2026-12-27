'use client'

import { words } from '../../lib/speech/words'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Locale } from '../../i18n/catalogs'
import type { Payment, Profile, WitnessLink } from '../../lib/api'
import { NextSteps, PageHeader, useWide, type Step } from '../app-shell'
import { Button, interpolate, ScreenTitle, type Messages } from '../core-controls'
import { formerWitnessLabel } from '../data-rights'
import { money, paymentDate } from '../payment-values'
import {
  authorRole, calendar, invitation, ledger, monthInText, monthName, monthOf, monthsOf, safeToday, silentDays, totals, turnOf,
  type Entry, type Role, type Turn,
} from './month'
import { CertificateSlot } from './slots'
import { askUrl, dayMonth, listOf, otherParty, plural } from './words'

/** On a phone, how many confirmed lines stay in sight once the list is long (AC-30). */
const foldedLines = 3
const lineOf = (id: string) => document.querySelector<HTMLElement>(`[data-payment="${CSS.escape(id)}"]`)

type Shared = { t: Messages; locale: Locale; user: string; links: WitnessLink[] }

/** Which sides this person has. Someone new gets the worker's, because only a worker can start from nothing. */
export function sidesOf(links: WitnessLink[], user: string): Role[] {
  const pays = links.some(link => link.witness_id === user)
  return links.some(link => link.worker_id === user) || !pays ? pays ? ['worker', 'witness'] : ['worker'] : ['witness']
}

/** The current month if it has payments; if not, the latest one that does. */
export function openingMonth(entries: Entry[], current: string) {
  return !entries.length || entries.some(entry => monthOf(entry.version.payment_date) === current)
    ? current : monthOf(entries[0].version.payment_date)
}

function Line({ entry, turn, selected, open, t, locale, user, links }: Shared & {
  entry: Entry; turn: Turn; selected: boolean; open: (id: string) => void
}) {
  const { payment, version, status } = entry
  const name = otherParty(t, payment, links, user)
  const own = authorRole(entry) === (payment.link.worker_id === user ? 'worker' : 'witness')
  const note = turn === 'mine' && payment.link.worker_id === user
    ? interpolate(t[status === 'disputed' ? 'app.theyDispute' : 'app.theyChanged'], { name })
    : turn === 'mine' && version.version_number > 1 ? interpolate(t['app.theyChanged'], { name })
      : turn === 'theirs' && status === 'disputed' ? t['app.youDispute']
        : turn === 'theirs' && own && payment.link.witness_id === user ? t['app.youChanged']
          : turn === 'stuck' && status === 'disputed' ? t.disputed : undefined
  const [weekday, day] = [
    new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short' }).format(new Date(`${version.payment_date}T00:00:00Z`)).replace('.', ''),
    Number(version.payment_date.slice(8)),
  ]
  return <li className={`line ${status}`}>
    <button className="line-open" data-payment={payment.id} data-day={version.payment_date}
      aria-current={selected ? 'true' : undefined} onClick={() => open(payment.id)}>
      <span className="line-day" aria-hidden="true"><strong>{day}</strong> {weekday}</span>
      <span className="line-who">
        <span className="sr-only">{paymentDate(version.payment_date, locale)}, </span>
        <strong>{name}</strong> <span className="line-method">{t[version.method]}</span>
      </span>{' '}
      <span className="line-amount">{money(version.amount_minor, version.currency, locale)}</span>
      {note && <> <span className="line-note">{note}</span></>}
    </button>
  </li>
}

function Totals({ entries, t, locale }: { entries: Entry[]; t: Messages; locale: Locale }) {
  const { confirmed, declared, disputed } = totals(entries)
  const piece = (id: 'confirmed' | 'declared', group: typeof confirmed) => <div className={`total ${id}${group.count ? '' : ' none'}`}>
    <dt><span className="status-icon" aria-hidden="true" />{t[id]}</dt>
    <dd>
      {group.count === 0 ? <span className="total-none">{t['app.nothingYet']}</span> : <>
        {group.sums.map(({ amount, currency }) => <strong key={currency}>{money(amount, currency, locale)}</strong>)}
        <span>{plural(t, 'app.count', group.count)}</span>
      </>}
    </dd>
  </div>
  return <>
    <dl className="totals">{piece('confirmed', confirmed)}{piece('declared', declared)}</dl>
    {disputed > 0 && <p className="totals-disputed"><span className="disputed"><span className="status-icon" aria-hidden="true" /></span>
      {plural(t, 'app.disputedCount', disputed)}</p>}
  </>
}

function Calendar({ month, today, entries, record, goTo, t, locale }: {
  month: string; today: string; entries: Entry[]; record?: (date: string) => void; goTo: (date: string) => void
  t: Messages; locale: Locale
}) {
  const weeks = calendar(month, locale, today)
  const reference = weeks[1]
  const weekday = (date: string, style: 'narrow' | 'long') =>
    new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: style }).format(new Date(`${date}T00:00:00Z`))
  return <section className="calendar" id="calendar" aria-labelledby="calendar-title">
    <h3 id="calendar-title" tabIndex={-1}>{interpolate(t['app.calendar'], { month: monthInText(month, locale) })}</h3>
    <table>
      <thead><tr>{reference.map(cell => <th key={cell!.date} scope="col">
        <span aria-hidden="true">{weekday(cell!.date, 'narrow')}</span><span className="sr-only">{weekday(cell!.date, 'long')}</span>
      </th>)}</tr></thead>
      <tbody>{weeks.map((week, index) => <tr key={index}>{week.map((cell, column) => {
        if (!cell) return <td key={column} />
        const paid = entries.filter(entry => entry.version.payment_date === cell.date)
        const states = (['confirmed', 'declared', 'disputed'] as const)
          .map(status => ({ status, count: paid.filter(entry => entry.status === status).length })).filter(({ count }) => count)
        const date = dayMonth(cell.date, locale)
        const now = cell.date === today ? 'date' as const : undefined
        return <td key={column}>
          {paid.length > 0 ? <button className="day has-payments" aria-current={now} onClick={() => goTo(cell.date)}
            aria-label={`${date}: ${listOf(states.map(({ status, count }) => `${count} ${t[`app.day.${status}`]}`), locale)}`}>
            {cell.day}<span className="day-marks" aria-hidden="true">
              {states.map(({ status }) => <span key={status} className={status}><span className="status-icon" /></span>)}
            </span>
          </button> : record && !cell.future ? <button className="day" aria-current={now} onClick={() => record(cell.date)}
            aria-label={interpolate(t['app.day.record'], { date })}>{cell.day}</button>
            : <span className={cell.future ? 'day future' : 'day'} aria-current={now}>{cell.day}</span>}
        </td>
      })}</tr>)}</tbody>
    </table>
    {record && <p className="help">{t['app.calendarHelp']}</p>}
  </section>
}

export function MonthPage({
  t, locale, profile, links, payments, paid, side, chooseSide, month: chosen, chooseMonth, record, invite, clients, review,
  open, selected, pane, closePane, certificateIssued, issueCertificate, returnTo, now = new Date(),
}: {
  t: Messages; locale: Locale; profile: Profile; links: WitnessLink[]
  /** What this person was paid, and what this person paid. They are never shown together (AC-8). */
  payments: Payment[]; paid: Payment[]
  side: Role; chooseSide: (side: Role) => void; month?: string; chooseMonth: (month: string) => void
  record: (date?: string) => void; invite: () => void; clients: () => void; review: (month: string) => void
  open: (id: string) => void; selected?: string; pane?: ReactNode; closePane: () => void
  certificateIssued: boolean; issueCertificate: () => void; returnTo?: string; now?: Date
}) {
  const user = profile.user_id
  const sides = sidesOf(links, user)
  const role = sides.includes(side) ? side : sides[0]
  const worker = role === 'worker'
  const entries = ledger(worker ? payments : paid)
  const today = safeToday(profile.time_zone, now)
  const months = monthsOf(entries, monthOf(today), user)
  const month = months.some(({ id }) => id === chosen) ? chosen! : openingMonth(entries, monthOf(today))
  const shown = entries.filter(entry => monthOf(entry.version.payment_date) === month)
  const by = (turn: Turn) => shown.filter(entry => turnOf(entry, user) === turn)
  const active = links.some(link => link.worker_id === user && link.status === 'active')
  const shared = { t, locale, user, links }

  const restored = useRef(false)
  useEffect(() => {
    if (!returnTo || restored.current) return
    restored.current = true
    lineOf(returnTo)?.focus()
  }, [returnTo])

  const lines = (list: Entry[], turn: Turn) => <ul className="lines">{list.map(entry => <Line key={entry.payment.id} {...shared}
    entry={entry} turn={turn} selected={entry.payment.id === selected} open={open} />)}</ul>

  const mine = by('mine'), theirs = by('theirs'), stuck = by('stuck'), done = by('done')
  const groups = [...new Set(theirs.map(entry => entry.payment.link.id))].map(id => theirs.filter(entry => entry.payment.link.id === id))

  // Only confirmed payments ever fold, and only on a phone. What waits for anyone is always in sight.
  const wide = useWide()
  const page = `${role} ${month}`
  const [unfolded, setUnfolded] = useState(() => done.slice(foldedLines).some(entry => entry.payment.id === returnTo) ? page : undefined)
  const long = !wide && done.length > foldedLines + 1
  const folded = long && unfolded !== page
  const [calendarOpen, setCalendarOpen] = useState(false)

  function toggleDone(button: HTMLElement) {
    flushSync(() => setUnfolded(folded ? page : undefined))
    if (folded) lineOf(done[foldedLines].payment.id)?.focus()
    else button.scrollIntoView({ block: 'nearest' })
  }
  function toggleCalendar() {
    flushSync(() => setCalendarOpen(!calendarOpen))
    if (!calendarOpen) document.getElementById('calendar-title')?.focus()
  }
  function goTo(date: string) {
    const find = () => document.querySelector<HTMLElement>(`[data-day="${date}"]`)
    if (!find()) flushSync(() => setUnfolded(page))
    find()?.focus()
    find()?.scrollIntoView({ block: 'center' })
  }

  // Newest month first, so this is the nearest other month where something waits.
  const elsewhere = mine.length ? undefined : months.find(({ id, waiting }) => id !== month && waiting > 0)

  const own = links.filter(link => link.worker_id === user)
  const confirmedOnce = entries.some(entry => entry.status === 'confirmed')
  const pending = [...entries].reverse().find(entry => turnOf(entry, user) === 'theirs' && entry.status === 'declared')
  const accepted = own.some(link => link.accepted_at || link.status === 'active')
  const waitingInvitation = own.some(link => invitation(link, links, now)?.state === 'open')
  const steps: Step[] = [
    { id: 'invite', title: t.inviteWitness, help: t['step.inviteHelp'], done: own.length > 0, action: invite },
    { id: 'accept', title: t['app.step.accept'], help: t[own.length && !accepted && !waitingInvitation ? 'app.step.acceptExpired' : 'app.step.acceptHelp'],
      done: accepted, action: clients, actionLabel: t['app.step.acceptAction'] },
    { id: 'record', title: t.recordPayment, help: t['step.recordHelp'], done: entries.length > 0, action: active ? () => record() : undefined },
    { id: 'confirm', title: t['app.step.confirm'], help: t['app.step.confirmHelp'], done: confirmedOnce,
      href: pending && askUrl(t, pending.payment.id), actionLabel: t.askConfirmation },
  ]
  const starting = worker && !confirmedOnce
  const next = starting ? steps.find(step => !step.done) : undefined

  function close() {
    const id = selected
    closePane()
    requestAnimationFrame(() => { if (id) lineOf(id)?.focus() })
  }

  const title = sides.length === 1 && !worker ? t['app.paidTitle'] : t.myPayments
  const action = worker
    ? active && next?.id !== 'record' && <Button secondary={Boolean(next)} onClick={() => record()}>{t.recordPayment}</Button>
    : mine.length > 0 && <Button onClick={() => review(month)}>{plural(t, 'app.review', mine.length)}</Button>

  const days = <Calendar month={month} today={today} entries={shown} t={t} locale={locale} goTo={goTo}
    record={worker && active ? record : undefined} />
  const certificate = worker && confirmedOnce && !certificateIssued && <CertificateSlot t={t} issue={issueCertificate} />

  const guidance = next?.help ?? (worker && action ? t['listen.record'] : !worker && mine.length ? t['listen.check'] : '')
  return <div data-speech={pane ? undefined : [guidance, words(locale).month(month, shown, user, links)].join(' ')}
    className={`payments-page month-page${pane ? ' has-detail' : ''}`}>
    <PageHeader title={<ScreenTitle focus={!returnTo}>{title}</ScreenTitle>} note={interpolate(t.greeting, { name: profile.name })}
      action={action || undefined} />
    {sides.length === 2 && <div className="sides" role="group" aria-label={t['app.side']}>
      {sides.map(value => {
        const waits = ledger(value === 'worker' ? payments : paid).filter(entry => turnOf(entry, user) === 'mine').length
        return <button key={value} aria-pressed={value === role} onClick={() => chooseSide(value)}>
          {t[`app.side.${value}`]}
          {waits > 0 && <span className="waits"><span aria-hidden="true">{waits}</span><span className="sr-only">, {plural(t, 'app.waiting', waits)}</span></span>}
        </button>
      })}
    </div>}
    {starting && !pane && <NextSteps t={t} steps={steps} />}

    {!worker && entries.length === 0 ? <div className="empty-sheet">
      <p>{interpolate(t['app.emptyPaid'], { names: listOf([...new Set(links
        .filter(link => link.witness_id === user && link.status === 'active').map(link => link.worker?.name ?? t.workerRole))], locale) })}</p>
    </div> : entries.length > 0 && <div className="workspace">
      <div className="workspace-list">
        <nav className="month-tabs" aria-label={t['app.months']}><ul>
          {months.map(({ id, waiting }) => <li key={id}>
            <button aria-current={id === month ? 'true' : undefined} onClick={() => chooseMonth(id)}>
              {monthName(id, locale, 'short')}{id.slice(0, 4) !== today.slice(0, 4) && ` ${id.slice(0, 4)}`}
              {waiting > 0 && <span className="waits"><span aria-hidden="true">{waiting}</span><span className="sr-only">, {plural(t, 'app.waiting', waiting)}</span></span>}
            </button>
          </li>)}
        </ul></nav>
        <section className={month < monthOf(today) ? 'month-sheet bound' : 'month-sheet'} aria-labelledby="month-title">
          <div className="month-head">
            <h3 id="month-title">{monthName(month, locale)}</h3>
            {!wide && <button className="text-action" aria-expanded={calendarOpen} aria-controls={calendarOpen ? 'calendar' : undefined}
              onClick={toggleCalendar}>{t['app.calendarButton']}</button>}
          </div>
          {shown.length === 0 ? <p>{t['app.emptyMonth']}</p> : <Totals entries={shown} t={t} locale={locale} />}
          {!wide && calendarOpen && days}
          {elsewhere && <div className="elsewhere">
            <p>{plural(t, 'app.otherMonth', elsewhere.waiting, { month: monthInText(elsewhere.id, locale) })}</p>
            <Button secondary onClick={() => worker ? chooseMonth(elsewhere.id) : review(elsewhere.id)}>
              {worker ? interpolate(t['app.seeMonth'], { month: monthInText(elsewhere.id, locale) }) : plural(t, 'app.review', elsewhere.waiting)}
            </Button>
          </div>}

          {mine.length > 0 && <section className="turn mine"><h4>{t['app.mine']}</h4>{lines(mine, 'mine')}</section>}

          {theirs.length > 0 && <section className="turn theirs"><h4>{t['app.theirs']}</h4>
            {groups.map(group => {
              const oldest = [...group].reverse().find(entry => worker && entry.status === 'declared')
              const days = oldest ? silentDays(oldest.version.created_at, now) : 0
              return <Fragment key={group[0].payment.link.id}>
                {lines(group, 'theirs')}
                {oldest && <div className="ask">
                  {days >= 3 && <p>{interpolate(t['app.silent'], { days })}</p>}
                  <a className="action secondary" href={askUrl(t, oldest.payment.id)} target="_blank" rel="noreferrer">
                    {t.askConfirmation}<span className="sr-only">, {formerWitnessLabel(t, oldest.payment.link, links)}</span>
                  </a>
                </div>}
              </Fragment>
            })}
          </section>}

          {stuck.length > 0 && <section className="turn stuck"><h4>{t['app.stuck']}</h4>
            {lines(stuck, 'stuck')}
            <p className="help">{t[worker ? 'app.stuckHelp' : 'app.stuckHelpPayer']}</p>
          </section>}

          {done.length > 0 && <section className="turn done"><h4>{t['app.done']}</h4>
            {lines(folded ? done.slice(0, foldedLines) : done, 'done')}
            {long && <button className="text-action fold" aria-expanded={!folded} onClick={event => toggleDone(event.currentTarget)}>
              {folded ? interpolate(t['app.seeDone'], { count: done.length }) : t['app.fewer']}
            </button>}
          </section>}
        </section>
      </div>
      {pane ? <section className="detail-panel" aria-labelledby="payment-panel-title">
        <div className="detail-bar"><Button secondary onClick={close}>{t.closeDetails}</Button></div>
        {pane}
      </section> : (wide || certificate) && <aside className="month-aside">
        {wide && days}
        {certificate}
      </aside>}
    </div>}
    {sides.length === 1 && !worker && <div className="also-paid">
      <p className="help">{t['app.alsoPaid']}</p>
      <Button secondary onClick={invite}>{t.inviteWitness}</Button>
    </div>}
  </div>
}

/** The month before it arrives: the same sheet, tabs and lines, without content (AC-25). */
export function MonthSkeleton({ t }: { t: Messages }) {
  return <div data-speech={t['app.loadingPayments']} className="month-page skeleton" role="status">
    <span className="loading-words">{t['app.loadingPayments']}</span>
    <div className="skeleton-bar" aria-hidden="true" />
    <div className="month-sheet" aria-hidden="true">
      <div className="skeleton-title" /><div className="totals"><div className="total" /><div className="total" /></div>
      {[0, 1, 2, 3].map(line => <div key={line} className="skeleton-line" />)}
    </div>
  </div>
}
