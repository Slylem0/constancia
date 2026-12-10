'use client'

import { useState } from 'react'
import type { Locale } from '../i18n/catalogs'
import type { Invitation, WitnessLink } from '../lib/api'
import { Button, Field, interpolate, PrivacyLink, ScreenTitle, ShareLink, type Messages, type Task } from './core-controls'
import { formerWitnessLabel } from './data-rights'
import { validWitness } from './payment-values'

export function InviteForm({ t, busy, run, invite }: {
  t: Messages; busy: boolean; run: Task; invite: (name: string) => Promise<string>
}) {
  const [name, setName] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [token, setToken] = useState<string>()
  if (token) return <>
    <ScreenTitle>{t.invitationReady}</ScreenTitle>
    <p>{interpolate(t.invitationSend, { name: name.trim() })}</p>
    <p>{t.invitationExpires}</p>
    <ShareLink t={t} invitation path={`/join#i=${encodeURIComponent(token)}`} />
  </>
  return <>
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
  </>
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

export function Witnesses({ t, locale, links, id, openInvite, leave, run, busy }: {
  t: Messages; locale: Locale; links: WitnessLink[]; id: string; openInvite: () => void
  leave: (id: string) => Promise<void>; run: Task; busy: boolean
}) {
  const [leaving, setLeaving] = useState<string>()
  const own = links.filter(link => link.worker_id === id)
  const others = links.filter(link => link.witness_id === id)
  const status = { invited: t.invited, active: t.active, inactive: t.inactive, closed: t.inactive }
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
  return <>
    <ScreenTitle>{t.myWitnesses}</ScreenTitle>
    {!own.length && <p>{t.emptyWitnesses}</p>}
    <Button onClick={openInvite}>{t.inviteWitness}</Button>
    {own.length > 0 && <ul className="receipt-list">
      {own.map(link => <li className="receipt" key={link.id}>
        <strong>{formerWitnessLabel(t, link, own)}</strong><p>{status[link.status]} · {date.format(new Date(link.accepted_at ?? link.created_at))}</p>
      </li>)}
    </ul>}
    {others.length > 0 && <>
      <h3>{t.witnessLinks}</h3>
      <ul className="receipt-list">{others.map(link => <li className="receipt" key={link.id}>
        <strong>{link.worker?.name ?? t.workerRole}</strong><p>{status[link.status]} · {date.format(new Date(link.accepted_at ?? link.created_at))}</p>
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
