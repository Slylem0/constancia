'use client'

import { useMemo, useState, type ReactNode } from 'react'
import type { Locale } from '../i18n/catalogs'
import type { Payment, Profile, Version, WitnessLink } from '../lib/api'
import { NextSteps, PageHeader, type Step } from './app-shell'
import { Button, interpolate, ScreenTitle, type Messages } from './core-controls'
import { formerWitnessLabel } from './data-rights'
import { currentVersion, money, paymentStatus, todayIn } from './payment-values'
import { Status } from './payments'

type Filter = 'confirmed' | 'declared' | 'disputed'
type Entry = { payment: Payment; version: Version; status: Filter }

/** A saved zone that no longer resolves must not take the whole list down; fall back to UTC. */
function currentMonth(zone: string) {
  try { return todayIn(zone).slice(0, 7) } catch { return new Date().toISOString().slice(0, 7) }
}

export function shortDate(date: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })
    .format(new Date(date + 'T00:00:00Z'))
}

/** The summary line of a ledger: what is confirmed this month, what waits, what is disputed. Each one filters the list. */
function Ledger({ t, locale, entries, month, filter, choose }: {
  t: Messages; locale: Locale; entries: Entry[]; month: string; filter?: Filter; choose: (filter?: Filter) => void
}) {
  const confirmed = entries.filter(entry => entry.status === 'confirmed' && entry.version.payment_date.startsWith(month))
  const currencies = new Set(confirmed.map(entry => entry.version.currency))
  const total = currencies.size === 1
    ? money(confirmed.reduce((sum, entry) => sum + entry.version.amount_minor, 0), [...currencies][0], locale) : undefined
  const cells: { id: Filter; label: string; count: number; total?: string }[] = [
    { id: 'confirmed', label: t['summary.confirmed'], count: confirmed.length, total },
    { id: 'declared', label: t['summary.waiting'], count: entries.filter(entry => entry.status === 'declared').length },
    { id: 'disputed', label: t.disputed, count: entries.filter(entry => entry.status === 'disputed').length },
  ]
  return <div className="ledger-wrap">
    <div className="ledger" role="group" aria-label={t.filterPayments}>
      {cells.map(cell => <button key={cell.id} className={`ledger-cell ${cell.id}`} aria-pressed={filter === cell.id}
        onClick={() => choose(filter === cell.id ? undefined : cell.id)}>
        <span className="ledger-label"><span className="status-icon" aria-hidden="true" />{cell.label}</span>
        <span className="ledger-figures">
          <span className="ledger-count">{cell.count}</span>
          {cell.total && cell.count > 0 && <span className="ledger-total">{cell.total}</span>}
        </span>
      </button>)}
    </div>
    {filter && <button className="text-action" onClick={() => choose(undefined)}>{t.showAll}</button>}
  </div>
}

export function PaymentsDesktop({ t, locale, profile, payments, links, active, record, invite, select, selectedId,
  pane, closePane, certificateIssued, issueCertificate }: {
  t: Messages; locale: Locale; profile: Profile; payments: Payment[]; links: WitnessLink[]; active: boolean
  record: () => void; invite: () => void; select: (id: string) => void; selectedId?: string
  pane?: ReactNode; closePane: () => void; certificateIssued: boolean; issueCertificate: () => void
}) {
  const [filter, setFilter] = useState<Filter>()
  const own = links.filter(link => link.worker_id === profile.user_id)
  const witnessOnly = own.length === 0 && links.some(link => link.witness_id === profile.user_id)
  const entries = useMemo<Entry[]>(() => payments.flatMap(payment => {
    const version = currentVersion(payment)
    return version ? [{ payment, version, status: paymentStatus(version) as Filter }] : []
  }).sort((a, b) => b.version.payment_date.localeCompare(a.version.payment_date)
    || b.version.created_at.localeCompare(a.version.created_at)), [payments])
  const month = currentMonth(profile.time_zone)
  const shown = entries.filter(entry => !filter || entry.status === filter
    && (filter !== 'confirmed' || entry.version.payment_date.startsWith(month)))
  const hasConfirmed = entries.some(entry => entry.status === 'confirmed')

  const steps: Step[] = [
    { id: 'invite', title: t.inviteWitness, help: t['step.inviteHelp'], done: own.length > 0, action: invite },
    { id: 'record', title: t.recordPayment, done: entries.length > 0,
      help: active || entries.length > 0 ? t['step.recordHelp'] : t['step.recordWait'], action: active ? record : undefined },
    { id: 'certificate', title: t['certificate.issueNew'], done: certificateIssued,
      help: hasConfirmed ? t['step.certificateHelp'] : t['step.certificateWait'], action: hasConfirmed ? issueCertificate : undefined },
  ]
  const showSteps = !witnessOnly && !pane && steps.some(step => !step.done)

  function ask(entry: Entry) {
    const url = new URL(`/confirm#p=${encodeURIComponent(entry.payment.id)}`, window.location.origin).href
    return `https://wa.me/?text=${encodeURIComponent(interpolate(t.paymentShare, { url }))}`
  }
  const canAsk = ({ payment, version, status }: Entry) => status === 'declared' && payment.link.status === 'active'
    && payment.link.worker_id === profile.user_id
    && (version.author_id === 'worker' || version.author_id === profile.user_id)

  function close() {
    const id = selectedId
    closePane()
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-payment="${id}"]`)?.focus())
  }

  return <div className={`payments-page${pane ? ' has-detail' : ''}`}>
    <PageHeader title={<ScreenTitle>{t.myPayments}</ScreenTitle>} note={interpolate(t.greeting, { name: profile.name })}
      action={active ? <Button onClick={record}>{t.recordPayment}</Button>
        : <Button secondary={witnessOnly} onClick={invite}>{t.inviteWitness}</Button>} />
    {witnessOnly && <p className="intro">{t.witnessOnly}</p>}
    {showSteps && <NextSteps t={t} steps={steps} inHeader={active ? 'record' : 'invite'} />}
    {entries.length > 0 && <Ledger t={t} locale={locale} entries={entries} month={month} filter={filter} choose={setFilter} />}
    <div className="workspace">
      <div className="workspace-list">
        {entries.length === 0
          ? active && <p className="empty-sheet">{t.emptyPayments}</p>
          : <table className="data-table payments-table">
            <caption className="sr-only">{t.myPayments}</caption>
            <thead><tr>
              <th scope="col">{t['table.date']}</th>
              <th scope="col">{t['table.client']}</th>
              <th scope="col" className="num">{t.amount}</th>
              <th scope="col">{t['table.status']}</th>
              <th scope="col" className="col-action"><span className="sr-only">{t['table.actions']}</span></th>
            </tr></thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={5}>{t.noMatches}</td></tr>}
              {shown.map(entry => {
                const { payment, version } = entry
                const client = formerWitnessLabel(t, payment.link, links)
                const amount = money(version.amount_minor, version.currency, locale)
                return <tr key={payment.id} className={payment.id === selectedId ? 'selected' : undefined}
                  onClick={event => { if (!(event.target as Element).closest('a, button')) select(payment.id) }}>
                  <td><time dateTime={version.payment_date}>{shortDate(version.payment_date, locale)}</time></td>
                  <td>{client}</td>
                  <td className="num">
                    <button className="row-select" data-payment={payment.id}
                      aria-current={payment.id === selectedId ? 'true' : undefined} onClick={() => select(payment.id)}>
                      {amount}
                    </button>
                  </td>
                  <td><Status version={version} t={t} short /></td>
                  <td className="col-action">
                    {canAsk(entry) && <a className="action secondary" href={ask(entry)} target="_blank" rel="noreferrer">
                      {t.askConfirmation}<span className="sr-only"> · {client}</span>
                    </a>}
                  </td>
                </tr>
              })}
            </tbody>
          </table>}
      </div>
      {pane && <section className="detail-panel" aria-labelledby="payment-panel-title">
        <div className="detail-bar"><Button secondary onClick={close}>{t.closeDetails}</Button></div>
        {pane}
      </section>}
    </div>
  </div>
}
