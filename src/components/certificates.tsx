'use client'

import { words } from '../lib/speech/words'
import { useState } from 'react'
import { LetterPanel } from './letter-panel'
import { catalogs, type Locale } from '../i18n/catalogs'
import type { CertificateRow, CertificateSelection, IssuedCertificate as Issued, Validity, WitnessLink } from '../lib/api'
import { displayDate, type Certificate } from '../lib/verifier/certificate'
import { CertificateDetails, displayWitnessLabel } from '../lib/verifier/certificate-details'
import { verifierMessages } from '../lib/verifier/messages'
import { PrintableCertificate, defaultValidityDays, verificationQr } from '../lib/verifier/printable'
import { PageHeader, useWide } from './app-shell'
import { Button, Field, interpolate, Notice, ScreenTitle, type MessageKey, type Messages, type Task } from './core-controls'
import { formerWitnessLabel } from './data-rights'
import { ProofExport } from './proof-export'
import '../app/v/verifier.css'

const validities: Validity[] = [7, 30, 90]
const locales = Object.keys(catalogs) as Locale[]

export function selectableLinks(links: WitnessLink[], id: string) {
  return links.filter(link => link.worker_id === id && link.status !== 'invited')
}

export function defaultPeriod(today: string) {
  const [year, month] = today.split('-').map(Number)
  const start = new Date(Date.UTC(year, month - 3, 1))
  return { from: start.toISOString().slice(0, 10), to: today }
}

function monthIndex(date: string) {
  const [year, month] = date.split('-').map(Number)
  return year * 12 + month
}

export function selectionError(selection: CertificateSelection, today: string): MessageKey | undefined {
  const { from, to, links } = selection
  const iso = /^\d{4}-\d{2}-\d{2}$/
  if (!iso.test(from) || !iso.test(to) || from > to || to > today || monthIndex(to) - monthIndex(from) >= 12) {
    return 'certificate.invalidPeriod'
  }
  if (links.length === 0) return 'certificate.witnessRequired'
}

export function CertificateForm({ t, locale, links, id, today, busy, run, prepare, initial }: {
  t: Messages; locale: Locale; links: WitnessLink[]; id: string; today: string; busy: boolean; run: Task
  prepare: (selection: CertificateSelection) => Promise<void>; initial?: CertificateSelection
}) {
  const choices = selectableLinks(links, id)
  const [from, setFrom] = useState(initial?.from ?? defaultPeriod(today).from)
  const [to, setTo] = useState(initial?.to ?? today)
  const [chosen, setChosen] = useState<string[]>(initial?.links ?? choices.map(link => link.id))
  const [validity, setValidity] = useState<Validity>(initial?.validity ?? defaultValidityDays as Validity)
  // Spec 013 D6: off by default, so a certificate shows only monthly totals unless she opts in.
  const [references, setReferences] = useState(initial?.references ?? false)
  const [invalid, setInvalid] = useState<MessageKey>()

  const speech = words(locale)
  const names = choices.filter(link => chosen.includes(link.id)).map(link => formerWitnessLabel(t, link, choices))
  if (choices.length === 0) return <div className="form-screen">
    <ScreenTitle>{t['certificate.issueNew']}</ScreenTitle>
    <p data-speech={t['certificate.noWitnesses']}>{t['certificate.noWitnesses']}</p>
  </div>

  return <div className="form-screen">
    <ScreenTitle>{t['certificate.issueNew']}</ScreenTitle>
    <p data-speech={[t['certificate.formIntro'], interpolate(t['listen.period'], {
      from: speech.date(from), to: speech.date(to),
    }), names.length && interpolate(t['listen.payers'], { names: names.join(', ') }),
    references && t['certificate.includeReferencesHint'],
    interpolate(t['listen.prepare'], { days: speech.number(validity) })].filter(Boolean).join(' ')}>{t['certificate.formIntro']}</p>
    <form noValidate onSubmit={event => {
      event.preventDefault()
      const selection = { from, to, links: chosen, validity, references }
      const problem = selectionError(selection, today)
      setInvalid(problem)
      if (!problem) void run(() => prepare(selection))
    }}>
      <fieldset className="choice-group">
        <legend>{t['certificate.period']}</legend>
        <Field label={t['certificate.from']} type="date" value={from} max={today} required
          aria-describedby="period-hint" onChange={event => setFrom(event.target.value)} />
        <Field label={t['certificate.to']} type="date" value={to} max={today} required
          aria-describedby="period-hint" onChange={event => setTo(event.target.value)} />
        <p id="period-hint" className="help">{t['certificate.periodHint']}</p>
      </fieldset>
      <fieldset className="choice-group">
        <legend>{t['certificate.witnesses']}</legend>
        {choices.map(link => <label className="check" key={link.id}>
          <input type="checkbox" checked={chosen.includes(link.id)} onChange={event => setChosen(current =>
            event.target.checked ? [...current, link.id] : current.filter(value => value !== link.id))} />
          <span>{formerWitnessLabel(t, link, choices)}{link.status === 'inactive' ? ` · ${t.inactive}` : ''}</span>
        </label>)}
      </fieldset>
      <fieldset className="choice-group">
        <legend>{t['certificate.validity']}</legend>
        {validities.map(days => <label className="check" key={days}>
          <input type="radio" name="validity" value={days} checked={validity === days} onChange={() => setValidity(days)} />
          <span>{interpolate(t['certificate.days'], { days })}</span>
        </label>)}
        <p className="help">{t['certificate.validityHint']}</p>
      </fieldset>
      <div className="choice-group">
        <label className="check">
          <input type="checkbox" checked={references} aria-describedby="references-hint"
            onChange={event => setReferences(event.target.checked)} />
          <span>{t['certificate.includeReferences']}</span>
        </label>
        <p id="references-hint" className="help">{t['certificate.includeReferencesHint']}</p>
      </div>
      {invalid && <p className="field-error" role="alert">{t[invalid]}</p>}
      <Button type="submit" disabled={busy}>{busy ? t.working : t['certificate.preview']}</Button>
    </form>
  </div>
}

export function CertificatePreview({ t, locale, certificate, references = false, busy, run, issue, edit }: {
  t: Messages; locale: Locale; certificate: Certificate; references?: boolean; busy: boolean; run: Task
  issue: () => Promise<void>; edit: () => void
}) {
  const speech = words(locale)
  const names = certificate.witnesses.map(witness => displayWitnessLabel(witness, locale))
  return <>
    <ScreenTitle>{t['certificate.previewTitle']}</ScreenTitle>
    <p data-speech={[t['certificate.previewIntro'], certificate.worker_name + '.',
      names.length && interpolate(t['listen.payers'], { names: names.join(', ') }),
      interpolate(t['listen.period'], { from: speech.date(certificate.from_date), to: speech.date(certificate.to_date) }),
      ...certificate.months.flatMap(row => Object.entries(row.totals_minor).map(([currency, value]) =>
        speech.date(row.month) + '. ' + interpolate(t['listen.confirmed'], { sum: speech.amount(Number(value), currency) }))),
      certificate.references && t['certificate.includeReferencesHint'],
      interpolate(t['listen.issue'], { date: speech.date(certificate.expires_on) })].filter(Boolean).join(' ')}>{t['certificate.previewIntro']}</p>
    {/* She asked for the list and the server found nothing to put in it (spec 013 AC-19). */}
    {references && !certificate.references && <Notice>{t['certificate.noReferences']}</Notice>}
    <article className="certificate-sheet" lang={locale}>
      <h3>{catalogs[locale]['verifier.title']}</h3>
      <CertificateDetails certificate={certificate} locale={locale} />
    </article>
    <div className="certificate-actions">
      <Button disabled={busy} onClick={() => void run(issue)}>{busy ? t.working : t['certificate.issue']}</Button>
      <Button secondary disabled={busy} onClick={edit}>{t['certificate.edit']}</Button>
    </div>
  </>
}

export function IssuedCertificate({ t, locale, documentLocale, certificate, token, digest, origin, done, certificateId }: {
  t: Messages; locale: Locale; documentLocale?: Locale; certificate: Certificate; token: string; digest: string
  origin: string; done?: () => void; certificateId?: string
}) {
  const [language, setLanguage] = useState<Locale>(documentLocale ?? locale)
  const [copied, setCopied] = useState<MessageKey>()
  const { url } = verificationQr(origin, token)
  const text = interpolate(t['certificate.shareText'], { url, date: displayDate(certificate.expires_on, locale) })
  return <>
    <ScreenTitle>{t['certificate.issuedTitle']}</ScreenTitle>
    <p className="notice" data-speech={t['certificate.onlyOnce']}>{t['certificate.onlyOnce']}</p>
    <div className="certificate-actions no-print">
      <a className="action" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
        {t['certificate.shareWhatsApp']}
      </a>
      <Button secondary onClick={async () => {
        try {
          await navigator.clipboard.writeText(url)
          setCopied('copied')
        } catch {
          setCopied('copyFailed')
        }
      }}>{t.copyLink}</Button>
      <Button secondary onClick={() => window.print()}>{t['certificate.print']}</Button>
      <label className="field">{t['certificate.documentLanguage']}
        <select value={language} onChange={event => setLanguage(event.target.value as Locale)}>
          {locales.map(option => <option key={option} value={option} lang={option}>{catalogs[option]['certificate.languageName']}</option>)}
        </select>
      </label>
      {copied && <Notice>{t[copied]}</Notice>}
    </div>
    <div className="print-area">
      <PrintableCertificate certificate={certificate} locale={language} token={token} origin={origin} digest={digest} />
    </div>
    {certificateId && <LetterPanel id={certificateId} locale={locale} />}
    {certificateId && <ProofExport id={certificateId} locale={locale} expires={certificate.expires_on} />}
    {done && <Button secondary className="no-print" onClick={done}>{t['certificate.done']}</Button>}
  </>
}

export function IssueCertificate({ t, locale, links, id, today, busy, run, prepare, issue, done }: {
  t: Messages; locale: Locale; links: WitnessLink[]; id: string; today: string; busy: boolean; run: Task
  prepare: (selection: CertificateSelection) => Promise<Certificate>
  issue: (selection: CertificateSelection, snapshot: Certificate) => Promise<Issued>
  done: () => void
}) {
  const [selection, setSelection] = useState<CertificateSelection>()
  const [snapshot, setSnapshot] = useState<Certificate>()
  const [issued, setIssued] = useState<Issued>()

  if (issued && snapshot) return <IssuedCertificate t={t} locale={locale} certificate={snapshot} token={issued.token}
    digest={issued.digest} certificateId={issued.id} origin={window.location.origin} done={done} />
  if (snapshot && selection) return <CertificatePreview t={t} locale={locale} certificate={snapshot}
    references={selection.references} busy={busy} run={run}
    edit={() => setSnapshot(undefined)} issue={async () => {
      try {
        setIssued(await issue(selection, snapshot))
      } catch (cause) {
        if (cause instanceof Error && cause.message === 'certificate.changed') setSnapshot(await prepare(selection))
        throw cause
      }
    }} />
  return <CertificateForm t={t} locale={locale} links={links} id={id} today={today} busy={busy} run={run}
    initial={selection} prepare={async next => {
      setSnapshot(await prepare(next))
      setSelection(next)
    }} />
}

export function CertificateList({ t, locale, certificates, busy, run, issue, revoke }: {
  t: Messages; locale: Locale; certificates: CertificateRow[]; busy: boolean; run: Task
  issue: () => void; revoke: (id: string) => Promise<void>
}) {
  const [revoking, setRevoking] = useState<string>()
  const v = verifierMessages(locale)
  const date = (value: string) => displayDate(value, locale)
  const witnesses = (row: CertificateRow) => row.witnesses?.map(witness =>
    displayWitnessLabel(witness, locale)).join(', ') || t['certificate.contentRemoved']
  const wide = useWide()
  const revocation = (row: CertificateRow) => revoking === row.id ? <div className="inline-confirm">
    <p>{t['certificate.revokeNotice']}</p>
    <Button disabled={busy} onClick={() => void run(async () => { await revoke(row.id); setRevoking(undefined) })}>
      {busy ? t.working : t['certificate.revokeConfirm']}
    </Button>
    <Button secondary disabled={busy} onClick={() => setRevoking(undefined)}>{t.cancel}</Button>
  </div> : <Button secondary onClick={() => setRevoking(row.id)}>{t['certificate.revoke']}</Button>
  if (wide) return <>
    <PageHeader title={<ScreenTitle>{t['certificate.title']}</ScreenTitle>} action={<Button onClick={issue}>{t['certificate.issueNew']}</Button>} />
    {certificates.some(row => row.witness_withdrawal) && <Notice>{t['verifier.withdrawalNotice']}</Notice>}
    <p className="intro">{t['certificate.intro']}</p>
    <p className="intro">{t['one.request']} <a className="page-link" href="/ask">{t['one.requestLink']}</a></p>
    {certificates.length === 0 ? <p className="empty-sheet">{t['certificate.empty']}</p> : <table className="data-table certificates-table">
      <caption className="sr-only">{t['certificate.title']}</caption>
      <thead><tr>
        <th scope="col">{t['table.status']}</th>
        <th scope="col">{t['certificate.period']}</th>
        <th scope="col">{t['certificate.witnessList']}</th>
        <th scope="col">{t['certificate.code']}</th>
        <th scope="col">{t['certificate.expires']}</th>
      </tr></thead>
      {certificates.map(row => <tbody key={row.id} className={`certificate-row ${row.status}`}>
        <tr>
          <td className="certificate-status">{t[`certificate.status.${row.status}`]}</td>
          <td>{v('dateRange', { from: date(row.from_date), to: date(row.to_date) })}</td>
          <td>{witnesses(row)}</td>
          <td><code>{row.short_code}</code></td>
          <td>{date(row.expires_at)}</td>
        </tr>
        {row.status !== 'withdrawn' && (row.witnesses !== null || row.status === 'active') && <tr className="row-tools"><td colSpan={5}>
          {row.witnesses !== null && <LetterPanel id={row.id} locale={locale} inactive={row.status !== 'active'} />}
          {row.status === 'active' && <ProofExport id={row.id} locale={locale} expires={row.expires_at} />}
          {row.status === 'active' && revocation(row)}
        </td></tr>}
      </tbody>)}
    </table>}
  </>
  return <>
    <ScreenTitle>{t['certificate.title']}</ScreenTitle>
    {certificates.some(row => row.witness_withdrawal) && <Notice>{t['verifier.withdrawalNotice']}</Notice>}
    <p>{t['certificate.intro']}</p>
    <p>{t['one.request']} <a className="page-link" href="/ask">{t['one.requestLink']}</a></p>
    <Button onClick={issue}>{t['certificate.issueNew']}</Button>
    {certificates.length === 0 ? <p>{t['certificate.empty']}</p> : <ul className="receipt-list">
      {certificates.map(row => <li key={row.id} className={`receipt certificate-row ${row.status}`}>
        <strong className="certificate-status">{t[`certificate.status.${row.status}`]}</strong>
        <dl className="facts">
          <div><dt>{t['certificate.period']}</dt><dd>{v('dateRange', { from: date(row.from_date), to: date(row.to_date) })}</dd></div>
          <div><dt>{t['certificate.witnessList']}</dt><dd>{witnesses(row)}</dd></div>
          <div><dt>{t['certificate.code']}</dt><dd><code>{row.short_code}</code></dd></div>
          <div><dt>{t['certificate.expires']}</dt><dd>{date(row.expires_at)}</dd></div>
        </dl>
        {row.status !== 'withdrawn' && row.witnesses !== null && <LetterPanel id={row.id} locale={locale} inactive={row.status !== 'active'} />}
        {row.status === 'active' && <ProofExport id={row.id} locale={locale} expires={row.expires_at} />}
        {row.status === 'active' && (revoking === row.id ? <>
          <p>{t['certificate.revokeNotice']}</p>
          <Button disabled={busy} onClick={() => void run(async () => { await revoke(row.id); setRevoking(undefined) })}>
            {busy ? t.working : t['certificate.revokeConfirm']}
          </Button>
          <Button secondary disabled={busy} onClick={() => setRevoking(undefined)}>{t.cancel}</Button>
        </> : <Button secondary onClick={() => setRevoking(row.id)}>{t['certificate.revoke']}</Button>)}
      </li>)}
    </ul>}
  </>
}
