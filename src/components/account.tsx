'use client'

import Image from 'next/image'
import { useState } from 'react'
import type { Locale } from '../i18n/catalogs'
import type { Api, Profile } from '../lib/api'
import { Button, Field, interpolate, Notice, PrivacyLink, ScreenTitle, type Messages, type Task } from './core-controls'
import { isEmbeddedBrowser } from './google-browser'
import { todayIn } from './payment-values'

export function SignIn({ t, api, afterSignIn, run, busy, entry, magicEnabled, googleEnabled }: {
  t: Messages; api: () => Api; afterSignIn: () => Promise<void>; run: Task; busy: boolean
  entry: 'home' | 'invite' | 'payment'; magicEnabled: boolean; googleEnabled: boolean
}) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [magicSent, setMagicSent] = useState(false)

  function requestCode() {
    void run(async () => {
      await api().sendCode(email.trim())
      setMagicSent(false)
      setCode('')
      setSent(true)
    })
  }

  function requestMagicLink() {
    void run(async () => {
      await api().sendMagicLink(email.trim(), window.location.href)
      setMagicSent(true)
    })
  }

  return <>
    <ScreenTitle>{t.signIn}</ScreenTitle>
    <p>{entry === 'invite' ? t.inviteSignIn : entry === 'payment' ? t.paymentSignIn : t.homeDescription}</p>
    {!sent ? <form onSubmit={event => { event.preventDefault(); requestCode() }}>
      <Field label={t.email} value={email} onChange={event => setEmail(event.target.value)}
        type="email" autoComplete="email" autoCapitalize="none" required disabled={busy} />
      <Button type="submit" disabled={busy}>{busy ? t.working : t.sendCode}</Button>
      {magicEnabled && <Button secondary disabled={busy || !email} onClick={event => {
        if (!event.currentTarget.form?.reportValidity()) return
        requestMagicLink()
      }}>{t.magicLink}</Button>}
    </form> : <form onSubmit={event => {
      event.preventDefault()
      void run(async () => {
        await api().signIn(email.trim(), code)
        await afterSignIn()
      })
    }}>
      <Notice>{interpolate(t.codeSent, { email })}</Notice>
      <Field label={t.code} value={code} onChange={event => setCode(event.target.value)}
        inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required disabled={busy} />
      <Button type="submit" disabled={busy}>{busy ? t.working : t.signIn}</Button>
      <Button secondary disabled={busy} onClick={requestCode}>{t.resend}</Button>
      {magicEnabled && <Button secondary disabled={busy} onClick={requestMagicLink}>{t.magicLink}</Button>}
      <Button secondary disabled={busy} onClick={() => setSent(false)}>{t.changeEmail}</Button>
    </form>}
    {magicSent && <Notice>{t.magicSent}</Notice>}
    {googleEnabled && (isEmbeddedBrowser(navigator.userAgent)
      ? <Notice>{t.googleBrowserNotice}</Notice>
      : <Button secondary className="google-sign-in" disabled={busy} onClick={() => void run(async () => {
        // Amplify restores the original URL, including the invitation or payment fragment.
        window.location.assign(await api().signInWithGoogle(window.location.href))
      })}>
        <Image src="/google-g.png" alt="" width={20} height={20} unoptimized />
        {t.continueWithGoogle}
      </Button>)}
  </>
}

export function ProfileForm({ t, locale, profile, operator, busy, run, save }: {
  t: Messages; locale: Locale; profile?: Profile; operator?: string; busy: boolean; run: Task
  save: (name: string, zone: string) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [zone, setZone] = useState(profile?.time_zone ?? 'America/Bogota')
  const [age, setAge] = useState(false)
  const [consent, setConsent] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [invalidZone, setInvalidZone] = useState(false)

  return <>
    <ScreenTitle>{profile ? t.profile : t.setupProfile}</ScreenTitle>
    <form onSubmit={event => {
      event.preventDefault()
      setSubmitted(true)
      try {
        if (/^[+-]/.test(zone.trim())) throw new RangeError()
        todayIn(zone.trim())
        setInvalidZone(false)
      } catch {
        setInvalidZone(true)
        return
      }
      if (!profile && (!age || !consent || !name.trim())) return
      void run(() => save(name.trim(), zone.trim()))
    }}>
      {!profile && <Field label={t.yourName} autoComplete="name" value={name}
        onChange={event => setName(event.target.value)} required pattern=".*\S.*" maxLength={80} />}
      <Field label={t.timeZone} value={zone} onChange={event => setZone(event.target.value)} required
        aria-invalid={invalidZone} aria-describedby={invalidZone ? 'zone-error' : undefined} />
      {invalidZone && <div id="zone-error"><Notice error>{t.invalidZone}</Notice></div>}
      {!profile && <>
        <label className="check">
          <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
          <span>{interpolate(t.authorize, { operator: operator || t.operatorDraft })}</span>
        </label>
        <PrivacyLink t={t} locale={locale} />
        {submitted && !consent && <Notice error>{t.consentRequired}</Notice>}
        <label className="check">
          <input type="checkbox" checked={age} onChange={event => setAge(event.target.checked)} />
          <span>{t.age}</span>
        </label>
        {submitted && !age && <Notice error>{t.ageRequired}</Notice>}
      </>}
      <Button type="submit" disabled={busy}>{busy ? t.working : t.saveProfile}</Button>
    </form>
  </>
}
