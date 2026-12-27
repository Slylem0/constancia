'use client'

import { useState } from 'react'
import type { Locale } from '../i18n/catalogs'
import type { Invitation, WitnessLink } from '../lib/api'
import { invitation } from './app/month'
import { PageHeader, useWide } from './app-shell'
import { Button, Field, interpolate, PrivacyLink, ScreenTitle, ShareLink, type Messages, type Task } from './core-controls'
import { formerWitnessLabel } from './data-rights'
import { validWitness } from './payment-values'

export function InviteForm({ t, busy, run, invite, initialName = '' }: {
  initialName?: string; t: Messages; busy: boolean; run: Task; invite: (name: string) => Promise<string>
}) {
  const [name, setName] = useState(initialName)
  const [invalid, setInvalid] = useState(false)
  const [token, setToken] = useState<string>()
  if (token) return <div className="form-screen">
    <ScreenTitle>{t.invitationReady}</ScreenTitle>
    <p>{interpolate(t.invitationSend, { name: name.trim() })}</p>
    <p>{t.invitationExpires}</p>
    <ShareLink t={t} invitation path={`/join#i=${encodeURIComponent(token)}`} />
  </div>
  return <div className="form-screen">
    <ScreenTitle>{t.inviteWitness}</ScreenTitle>
    <form noValidate onSubmit={event => {
      event.preventDefault()
      setInvalid(!validWitness(name))
      if (validWitness(name)) void run(async () => { setToken(await invite(name.trim())) })
    }}>
      <Field label={t.witnessName} value={name} onChange={event => setName(event.target.value)} autoComplete="off"
        aria-describedby="witness-hint" aria-invalid={invalid} required />
      <p id="witness-hint" className={invalid ? 'field-error' : 'help'} role={invalid ? 'alert' : undefined}>{t.witnessHint}</p>
      <Button type="submit" disabled={busy}>{busy ? t.working : t.createInvitation}</Button>
    </form>
  </div>
}

export function InvitationScreen({ t, locale, invitation, accept, run, busy }: {
  t: Messages; locale: Locale; invitation: Invitation; accept: () => Promise<void>; run: Task; busy: boolean
}) {
  return <>
    <ScreenTitle>{interpolate(t.inviteHeading, { worker: invitation.worker_name })}</ScreenTitle>
    <p>{t.inviteIntro}</p>
    <dl className="facts">
      <div><dt>{t.inviteName}</dt><dd>{invitation.display_name}</dd></div>
    </dl>
    <ul className="notice-list">
      <li>{t.inviteNoticeContract}</li>
      <li>{interpolate(t.inviteNoticeHistory, { witness: invitation.display_name })}</li>
      <li>{t.inviteNoticeLeave}</li>
      <li>{t.inviteNoticeAdvice}</li>
    </ul>
    <Button disabled={busy} onClick={() => void run(accept)}>{busy ? t.working : t.accept}</Button>
    <PrivacyLink t={t} locale={locale} />
  </>
}

/** What a client's row says, and the one thing that can be done about it (spec 017 AC-19 and AC-21). */
function ClientState({ link, own, t, locale, invite }: {
  link: WitnessLink; own: WitnessLink[]; t: Messages; locale: Locale; invite: (name?: string) => void
}) {
  const [now] = useState(() => new Date())
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long' })
  const pending = invitation(link, own, now)
  // Once a newer connection with the same name exists, there is nobody left to invite again.
  const again = !own.some(other => other !== link && other.display_name === link.display_name && other.created_at > link.created_at)
  const label = pending ? t[pending.state === 'open' ? 'invited' : 'app.expired'] : link.status === 'active' ? t.active : t.inactive
  const line = pending
    ? interpolate(t[pending.state === 'open' ? 'app.clientOpen' : 'app.clientExpired'], { date: date.format(pending.until) })
    : link.status === 'active'
      ? interpolate(t['app.clientActive'], { date: date.format(new Date(link.accepted_at ?? link.created_at)) })
      : t['app.clientLeft']
  const action = pending?.state === 'open' ? t['app.newLink'] : pending || link.status === 'inactive' ? t['app.inviteAgain'] : undefined
  return <>
    <span className="client-state"><strong>{label}</strong> <span className="help">{line}</span></span>
    {action && again && <Button secondary onClick={() => invite(link.display_name)}>
      {action}<span className="sr-only">, {link.display_name}</span>
    </Button>}
  </>
}

export function Witnesses({ t, locale, links, id, openInvite, leave, run, busy }: {
  t: Messages; locale: Locale; links: WitnessLink[]; id: string; openInvite: (name?: string) => void
  leave: (id: string) => Promise<void>; run: Task; busy: boolean
}) {
  const [leaving, setLeaving] = useState<string>()
  const all = links.filter(link => link.worker_id === id)
  // An invitation that was sent again under the same name is one client, not two.
  const own = all.filter(link => link.status !== 'invited' || !all.some(other => other.id !== link.id
    && other.display_name === link.display_name && other.created_at > link.created_at))
  const others = links.filter(link => link.witness_id === id)
  // Someone who only pays has no clients: the page is about the people they pay (spec 017 AC-29).
  const paysOnly = !all.length && others.length > 0
  const status = { invited: t.invited, active: t.active, inactive: t.inactive, closed: t.inactive }
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
  const wide = useWide()
  if (wide) return <>
    <PageHeader title={<ScreenTitle>{paysOnly ? t['app.whoYouPay'] : t.myWitnesses}</ScreenTitle>}
      action={!paysOnly && <Button onClick={() => openInvite()}>{t.inviteWitness}</Button>} />
    {!own.length && !paysOnly && <p className="empty-sheet">{t.emptyWitnesses}</p>}
    {own.length > 0 && <table className="data-table clients">
      <caption className="sr-only">{t.myWitnesses}</caption>
      <thead><tr>
        <th scope="col">{t['table.name']}</th>
        <th scope="col">{t['table.status']}</th>
      </tr></thead>
      <tbody>{own.map(link => <tr key={link.id}>
        <td>{formerWitnessLabel(t, link, own)}</td>
        <td><div className="client-row"><ClientState link={link} own={own} t={t} locale={locale} invite={openInvite} /></div></td>
      </tr>)}</tbody>
    </table>}
    {others.length > 0 && <>
      {!paysOnly && <h3>{t.witnessLinks}</h3>}
      <table className="data-table">
        <caption className="sr-only">{t.witnessLinks}</caption>
        <thead><tr>
          <th scope="col">{t['table.name']}</th>
          <th scope="col">{t['table.status']}</th>
          <th scope="col">{t['table.since']}</th>
          <th scope="col" className="col-action"><span className="sr-only">{t['table.actions']}</span></th>
        </tr></thead>
        <tbody>{others.map(link => <tr key={link.id}>
          <td>{link.worker?.name ?? t.workerRole}</td>
          <td>{status[link.status]}</td>
          <td>{date.format(new Date(link.accepted_at ?? link.created_at))}</td>
          <td className="col-action">
            {link.status === 'active' && (leaving === link.id ? <div className="inline-confirm">
              <p>{t.leaveNotice}</p>
              <Button disabled={busy} onClick={() => void run(async () => { await leave(link.id); setLeaving(undefined) })}>
                {busy ? t.working : t.leaveConfirm}
              </Button>
              <Button secondary disabled={busy} onClick={() => setLeaving(undefined)}>{t.cancel}</Button>
            </div> : <Button secondary onClick={() => setLeaving(link.id)}>{t.leave}</Button>)}
          </td>
        </tr>)}</tbody>
      </table>
    </>}
  </>
  return <>
    <ScreenTitle>{paysOnly ? t['app.whoYouPay'] : t.myWitnesses}</ScreenTitle>
    {!own.length && !paysOnly && <p>{t.emptyWitnesses}</p>}
    {!paysOnly && <Button onClick={() => openInvite()}>{t.inviteWitness}</Button>}
    {own.length > 0 && <ul className="receipt-list">
      {own.map(link => <li className="receipt" key={link.id}>
        <strong>{formerWitnessLabel(t, link, own)}</strong><div className="client-row">
          <ClientState link={link} own={own} t={t} locale={locale} invite={openInvite} /></div>
      </li>)}
    </ul>}
    {others.length > 0 && <>
      {!paysOnly && <h3>{t.witnessLinks}</h3>}
      <ul className="receipt-list">{others.map(link => <li className="receipt" key={link.id}>
        <strong>{link.worker?.name ?? t.workerRole}</strong><p>{status[link.status]}, {date.format(new Date(link.accepted_at ?? link.created_at))}</p>
        {link.status === 'active' && (leaving === link.id ? <>
          <p>{t.leaveNotice}</p>
          <Button disabled={busy} onClick={() => void run(async () => { await leave(link.id); setLeaving(undefined) })}>
            {busy ? t.working : t.leaveConfirm}
          </Button>
          <Button secondary disabled={busy} onClick={() => setLeaving(undefined)}>{t.cancel}</Button>
        </> : <Button secondary onClick={() => setLeaving(link.id)}>{t.leave}</Button>)}
      </li>)}</ul>
    </>}
  </>
}
