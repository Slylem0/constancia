'use client'

import { SignInSteps } from './sign-in/steps'
import { SplitField } from './split-field'
import Image from 'next/image'
import { useState } from 'react'
import type { Locale } from '../i18n/catalogs'
import type { Api, Profile } from '../lib/api'
import { Button, Field, interpolate, Notice, PrivacyLink, ScreenTitle, type MessageKey, type Messages, type Task } from './core-controls'
import { isEmbeddedBrowser } from './google-browser'
import { todayIn } from './payment-values'

export function SignIn({ t, api, afterSignIn, run, busy, entry, magicEnabled, googleEnabled, page = false }: {
  t: Messages; api: () => Api; afterSignIn: () => Promise<void>; run: Task; busy: boolean
  entry: 'home' | 'invite' | 'payment'; magicEnabled: boolean; googleEnabled: boolean
  /** The dedicated `/sign-in` page (spec 001 AC-25): own heading, step indicator, and `/` as the return URL. */
  page?: boolean
}) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [magicSent, setMagicSent] = useState(false)

  const [invalid, setInvalid] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  // Which way the next step slides in. Unset until the first change, so the page never animates on load.
  const [slide, setSlide] = useState<'forward' | 'back'>()

  // Email links and Google come back to the page that asked: the invitation or payment link keeps its
  // fragment (AC-23). The sign-in page has nothing to restore, so it returns to `/`.
  const returnUrl = () => page ? new URL('/', window.location.origin).href : window.location.href

  function back() {
    setSlide('back')
    setSent(false)
    setMagicSent(false)
    setInvalid(false)
  }

  function requestCode() {
    void run(async () => {
      await api().sendCode(email.trim())
      setMagicSent(false)
      setInvalid(false)
      setCode('')
      if (!sent) setSlide('forward')
      setSent(true)
    })
  }

  function requestMagicLink() {
    void run(async () => {
      await api().sendMagicLink(email.trim(), returnUrl())
      setMagicSent(true)
    })
  }

  const intro = entry === 'invite' ? t.inviteSignIn : entry === 'payment' ? t.paymentSignIn : t.homeSignIn
  const secondary = sent ? <>
    <Button secondary disabled={busy} onClick={requestCode}>{t.resend}</Button>
    {magicEnabled && <Button secondary disabled={busy} onClick={requestMagicLink}>{t.magicLink}</Button>}
    <Button secondary disabled={busy} onClick={back}>{t.back}</Button>
  </> : null

  return <>
    {page ? <h1 className="signin-title">{t.signIn}</h1> : <ScreenTitle>{t.signIn}</ScreenTitle>}
    {page && <SignInSteps t={t} step={confirmed ? 'done' : sent ? 'code' : 'email'} />}
    {(!page || !sent) && <p className={page ? 'signin-intro' : undefined}>{intro}</p>}
    <div className={page ? 'signin-step' : undefined} key={sent ? 'code' : 'email'} data-slide={page ? slide : undefined}>
      {!sent ? <form onSubmit={event => { event.preventDefault(); requestCode() }}>
        <Field label={t.email} autoFocus={Boolean(email)} value={email} onChange={event => setEmail(event.target.value)}
          type="email" autoComplete="email" autoCapitalize="none" required disabled={busy} />
        <Button type="submit" disabled={busy}>{busy ? t.working : t.sendCode}</Button>
        {magicEnabled && <Button secondary disabled={busy || !email} onClick={event => {
          if (!event.currentTarget.form?.reportValidity()) return
          requestMagicLink()
        }}>{t.magicLink}</Button>}
      </form> : <form onKeyDown={event => {
        if (!busy && event.key === 'Escape') back()
      }} onSubmit={event => {
        event.preventDefault()
        void run(async () => {
          try {
            await api().signIn(email.trim(), code)
          } catch (error) {
            if (!(error instanceof Error && error.message === 'invalidCode')) throw error
            setInvalid(true)
            setCode('')
            return
          }
          setConfirmed(true)
          await new Promise(resolve => setTimeout(resolve, 850))
          await afterSignIn()
        })
      }}>
        <SplitField t={t} value={code} busy={busy} invalid={invalid} confirmed={confirmed}
          change={value => { setInvalid(false); setCode(value) }} />
        {invalid && <Notice error>{t.invalidCode}</Notice>}
        <Notice>{confirmed ? t.codeConfirmed : interpolate(t.codeSent, { email })}</Notice>
        <Button type="submit" disabled={busy}>{busy ? t.working : t.signIn}</Button>
        {page ? <div className="signin-alt">{secondary}</div> : secondary}
      </form>}
    </div>
    {magicSent && <Notice>{t.magicSent}</Notice>}
    {googleEnabled && (isEmbeddedBrowser(navigator.userAgent)
      ? <Notice>{t.googleBrowserNotice}</Notice>
      : <Button secondary className="google-sign-in" disabled={busy} onClick={() => void run(async () => {
        // Amplify restores the original URL, including the invitation or payment fragment.
        window.location.assign(await api().signInWithGoogle(returnUrl()))
      })}>
        <Image src="/google-g.png" alt="" width={20} height={20} unoptimized />
        {t.continueWithGoogle}
      </Button>)}
  </>
}

// One IANA zone per country. Countries that span several zones list their main cities. The stored value
// stays the IANA id in `time_zone`; people only ever see a country (and city).
export const zoneChoices: { zone: string; region: string; city?: MessageKey }[] = [
  { zone: 'America/Bogota', region: 'CO' },
  { zone: 'America/Lima', region: 'PE' },
  { zone: 'America/Guayaquil', region: 'EC' },
  { zone: 'America/Caracas', region: 'VE' },
  { zone: 'America/Panama', region: 'PA' },
  { zone: 'America/Santiago', region: 'CL' },
  { zone: 'America/Argentina/Buenos_Aires', region: 'AR' },
  { zone: 'America/Mexico_City', region: 'MX', city: 'zone.mexicoCity' },
  { zone: 'America/Cancun', region: 'MX', city: 'zone.cancun' },
  { zone: 'America/Tijuana', region: 'MX', city: 'zone.tijuana' },
  { zone: 'America/Sao_Paulo', region: 'BR', city: 'zone.saoPaulo' },
  { zone: 'America/Manaus', region: 'BR', city: 'zone.manaus' },
  { zone: 'America/New_York', region: 'US', city: 'zone.newYork' },
  { zone: 'America/Chicago', region: 'US', city: 'zone.chicago' },
  { zone: 'America/Denver', region: 'US', city: 'zone.denver' },
  { zone: 'America/Los_Angeles', region: 'US', city: 'zone.losAngeles' },
]

export const fallbackZone = 'America/Bogota'

/** The browser's zone when the list covers it, otherwise Bogotá. */
export function defaultZone(browserZone?: string) {
  return zoneChoices.find(choice => choice.zone === browserZone)?.zone ?? fallbackZone
}

/** Options for the country select. A saved zone outside the list is kept, shown as its own id. */
export function zoneOptions(t: Messages, locale: Locale, current?: string) {
  const names = new Intl.DisplayNames(locale, { type: 'region' })
  const options = zoneChoices.map(({ zone, region, city }) => ({
    zone, label: city ? `${names.of(region)} (${t[city]})` : names.of(region) ?? region,
  }))
  return current && !options.some(option => option.zone === current) ? [...options, { zone: current, label: current }] : options
}

export function ProfileForm({ t, locale, profile, operator, busy, run, save }: {
  t: Messages; locale: Locale; profile?: Profile; operator?: string; busy: boolean; run: Task
  save: (name: string, zone: string) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [zone, setZone] = useState(() => profile?.time_zone ?? defaultZone(Intl.DateTimeFormat().resolvedOptions().timeZone))
  const [age, setAge] = useState(false)
  const [consent, setConsent] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [invalidZone, setInvalidZone] = useState(false)

  return <div className="form-screen">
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
      <label className="field">{t.timeZone}
        <select value={zone} onChange={event => setZone(event.target.value)} required
          aria-invalid={invalidZone} aria-describedby={invalidZone ? 'zone-help zone-error' : 'zone-help'}>
          {zoneOptions(t, locale, profile?.time_zone).map(option =>
            <option key={option.zone} value={option.zone}>{option.label}</option>)}
        </select>
      </label>
      <p id="zone-help" className="help">{t.timeZoneHelp}</p>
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
  </div>
}
