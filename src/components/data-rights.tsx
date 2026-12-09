import { useState } from 'react'
import type { WitnessLink } from '../lib/api'
import { Button, Field, interpolate, ScreenTitle, type Messages } from './core-controls'

export const dataRightsContact = {
  controllerName: 'Pablo Nicolás Marín',
  email: 'pnicolasmarin2007@gmail.com',
} as const

export function YourData({ t, download, erase, busy }: {
  t: Messages
  download?: () => void
  erase?: () => void
  busy: boolean
}) {
  return <>
    <ScreenTitle>{t['dataRights.title']}</ScreenTitle>
    <dl>
      <dt>{t['dataRights.controller']}</dt>
      <dd>{dataRightsContact.controllerName}</dd>
    </dl>
    <p><a href={`mailto:${dataRightsContact.email}`}>{dataRightsContact.email}</a></p>
    <p>{t['dataRights.rights']}</p>
    <p>{t['dataRights.deadlines']}</p>
    <p>{t['dataRights.rollover']}</p>
    {download && <Button disabled={busy} onClick={download}>
      {busy ? t.working : t['dataRights.download']}
    </Button>}
    {erase && <Button secondary disabled={busy} onClick={erase}>{t['dataRights.delete']}</Button>}
    <p><a href={`mailto:${dataRightsContact.email}`}>{t['dataRights.emailDeletion']}</a></p>
  </>
}

export function DeleteAccount({ t, busy, stage, send, submit, cancel }: {
  t: Messages
  busy: boolean
  stage: 'disclosure' | 'code'
  send: () => void
  submit: (code: string) => void
  cancel: () => void
}) {
  const [code, setCode] = useState('')
  return <>
    <ScreenTitle>{t['dataRights.deleteTitle']}</ScreenTitle>
    {stage === 'disclosure' ? <>
      <p>{t['dataRights.eraseIdentity']}</p>
      <p>{t['dataRights.eraseWorker']}</p>
      <p>{t['dataRights.eraseWitness']}</p>
      <p>{t['dataRights.eraseCertificates']}</p>
      <p>{t['dataRights.rollover']}</p>
      <p>{t['dataRights.irreversible']}</p>
      <Button disabled={busy} onClick={send}>{t['dataRights.delete']}</Button>
    </> : <form onSubmit={event => {
      event.preventDefault()
      if (/^\d{6}$/.test(code)) submit(code)
    }}>
      <p>{t['dataRights.codeSent']}</p>
      <Field label={t['dataRights.code']} value={code}
        onChange={event => setCode(event.target.value)} inputMode="numeric"
        maxLength={6} autoComplete="one-time-code" required />
      <Button type="submit" disabled={busy || !/^\d{6}$/.test(code)}>{t['dataRights.confirm']}</Button>
      <Button secondary disabled={busy} onClick={() => { setCode(''); send() }}>{t['dataRights.resend']}</Button>
    </form>}
    <Button secondary disabled={busy} onClick={cancel}>{t.cancel}</Button>
  </>
}

export function formerWitnessLabel(t: Messages, link: WitnessLink, links: WitnessLink[]) {
  if (link.status !== 'closed') return link.display_name
  const earlier = links.filter(other => other.status === 'closed' && other.worker_id === link.worker_id
    && (other.created_at < link.created_at || (other.created_at === link.created_at && other.id < link.id)))
  const number = earlier.length + 1
  return number === 1 ? t['dataRights.formerWitness'] : interpolate(t['dataRights.formerWitnessNumbered'], { number })
}
