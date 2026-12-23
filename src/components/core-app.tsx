'use client'

import { clearDestination, consumeDestination, watchDestinations } from '../lib/sign-in-destination'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { catalogs, defaultLocale, type Locale } from '../i18n/catalogs'
import { LanguageSwitch } from '../i18n/language-switch'
import { connect, type Api, type BackendConfig, type CertificateRow, type Decision, type Invitation, type Payment, type PaymentValues, type Profile, type Version, type WitnessLink } from '../lib/api'
import { downloadDataExport } from '../lib/api/data-rights'
import { dataRightsContact, DeleteAccount, YourData } from './data-rights'
import { ProfileForm, SignIn } from './account'
import { CertificateList, IssueCertificate } from './certificates'
import { Button, interpolate, Notice, ScreenTitle, type MessageKey } from './core-controls'
import { PaymentDetail, PaymentForm, PaymentList } from './payments'
import { PaymentsDesktop } from './payments-desktop'
import { AppShell, useWide, wideQuery, type NavItem, type Section } from './app-shell'
import { todayIn } from './payment-values'
import { InvitationScreen, InviteForm, Witnesses } from './witnesses'
import { Landing } from './landing'

type Entry = 'home' | 'invite' | 'payment' | 'privacy' | 'rights'
type Screen = 'loading' | 'signIn' | 'setupProfile' | 'myPayments' | 'myWitnesses' | 'inviteWitness'
  | 'invitation' | 'accepted' | 'recordPayment' | 'paymentDetails' | 'profile' | 'unavailable'
  | 'myCertificates' | 'issueCertificate' | 'yourData'

const localeKey = 'constancia.locale'

export function authDeadline<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('sessionUnavailable'))
    const timer = setTimeout(fail, 8_000)
    void request.then(resolve, fail).finally(() => clearTimeout(timer))
  })
}

function chosenLocale(): Locale {
  try {
    const saved = localStorage.getItem(localeKey)
    if (saved === 'en' || saved === 'es-CO') return saved
  } catch { /* Browser storage can be unavailable. */ }
  return navigator.language.toLowerCase().startsWith('es') ? 'es-CO' : defaultLocale
}

function fragment(key: string) {
  return new URLSearchParams(window.location.hash.slice(1)).get(key) ?? ''
}

export function CoreApp(props: { config: BackendConfig; entry: Entry }) {
  useEffect(watchDestinations, [])
  const [revision, setRevision] = useState(0)
  const { entry } = props
  useEffect(() => {
    if (entry !== 'invite' && entry !== 'payment') return
    const key = entry === 'invite' ? 'i' : 'p'
    let token = fragment(key)
    const update = () => {
      const next = fragment(key)
      if (next === token) return
      token = next
      setRevision(previous => previous + 1)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [entry])
  return <CoreSession key={revision} {...props} />
}

function CoreSession({ config, entry }: { config: BackendConfig; entry: Entry }) {
  const [locale, setLocale] = useState<Locale>(defaultLocale)
  const [screen, setScreen] = useState<Screen>(config.key && config.url ? 'loading' : 'signIn')
  const [profile, setProfile] = useState<Profile>()
  const [deletion, setDeletion] = useState<'disclosure' | 'code'>()
  const [receipt, setReceipt] = useState<{ deletion_id: string; deleted_at: string }>()
  const [witnessDeleted, setWitnessDeleted] = useState(false)
  const [workerDeleted, setWorkerDeleted] = useState(false)
  const [rightsSignedIn, setRightsSignedIn] = useState(false)
  const [links, setLinks] = useState<WitnessLink[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [payment, setPayment] = useState<Payment | null>(null)
  const [certificates, setCertificates] = useState<CertificateRow[]>([])
  const [invitation, setInvitation] = useState<Invitation>()
  const [feedback, setFeedback] = useState<MessageKey>()
  const [error, setError] = useState<MessageKey>()
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)
  const [methodAttempt, setMethodAttempt] = useState(0)
  const [methodsFailed, setMethodsFailed] = useState(false)
  const [signInMethods, setSignInMethods] = useState({ magicLink: false, google: false })
  const [animate, setAnimate] = useState(false)
  const lock = useRef(false)
  const starting = useRef(false)
  const apiRef = useRef<{ locale: Locale; client: Api } | null>(null)
  const retry = useRef<(() => Promise<void>) | null>(null)
  const t = catalogs[locale]
  const wide = useWide()
  // Desktop frame for the signed-in app. Phones and tablets keep the single column.
  const inShell = wide && entry === 'home' && Boolean(profile) && !receipt

  const getApi = useCallback((language: Locale) => {
    if (apiRef.current?.locale !== language) {
      apiRef.current = { locale: language, client: connect(config, language) }
    }
    return apiRef.current.client
  }, [config])
  const api = () => getApi(locale)

  const run = useCallback(async (action: () => Promise<void>) => {
    if (lock.current) return
    if (!navigator.onLine) { setError('offline'); return }
    lock.current = true
    setError(undefined)
    setFeedback(undefined)
    setBusy(true)
    try {
      await action()
    } catch (cause) {
      const key = cause instanceof Error ? cause.message : ''
      if (key === 'dataRights.locked') {
        setProfile(undefined)
        setLinks([])
        setPayments([])
        setPayment(null)
        setCertificates([])
        setRightsSignedIn(false)
        setDeletion(undefined)
        setScreen('signIn')
      }
      setError(navigator.onLine && Object.hasOwn(catalogs.en, key) ? key as MessageKey :
        navigator.onLine ? 'requestFailed' : 'offline')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }, [])

  const loadHome = useCallback(async (client: Api, id: string) => {
    const [nextLinks, nextPayments] = await Promise.all([client.links(), client.payments(id)])
    setLinks(nextLinks)
    setPayments(nextPayments)
    // The desktop checklist needs to know whether a certificate was ever issued, so it asks once payments exist.
    if (window.matchMedia(wideQuery).matches && nextPayments.length > 0 && nextLinks.some(link => link.worker_id === id)) {
      setCertificates(await client.certificates().then(rows => rows ?? [], () => []))
    }
    setScreen('myPayments')
  }, [])

  const loadEntry = useCallback(async (client: Api, id: string) => {
    switch (entry) {
      case 'invite': {
        const token = fragment('i')
        if (!token) { setScreen('unavailable'); throw new Error('invalidInvite') }
        setInvitation(await client.invitation(token))
        setScreen('invitation')
        break
      }
      case 'payment':
        setPayment(fragment('p') ? await client.payment(fragment('p')) : null)
        setScreen('paymentDetails')
        break
      case 'home': await loadHome(client, id); break
    }
  }, [entry, loadHome])

  const restore = useCallback(async (language: Locale) => {
    const client = getApi(language)
    const user = await authDeadline(client.session())
    if (entry === 'home' && window.location.pathname === '/') {
      const url = new URL(window.location.href)
      const ids = url.searchParams.getAll('resume')
      if (ids.length) {
        url.searchParams.delete('resume')
        window.history.replaceState(window.history.state, '', url.href)
        const destination = user && ids.length === 1 && consumeDestination(ids[0], user.email)
        if (destination) {
          window.location.replace(destination)
          return
        }
      }
    }
    if (entry === 'rights') {
      setRightsSignedIn(Boolean(user))
      return
    }
    if (!user) {
      setProfile(undefined)
      setScreen('signIn')
      return
    }
    const next = await authDeadline(client.profile())
    if (!next) {
      setScreen('setupProfile')
      return
    }
    setProfile(next)
    if (next.locale === 'en' || next.locale === 'es-CO') setLocale(next.locale)
    setScreen('unavailable')
    await loadEntry(client, user.id)
    if (entry === 'home' && next.witness_deleted_notice) {
      const notices = await client.accountNotices('witness_deleted').catch(() => null)
      if (notices?.witness_deleted) setWitnessDeleted(true)
    }
  }, [loadEntry, getApi, entry])

  useEffect(() => {
    if (starting.current) return
    starting.current = true
    const lang = new URLSearchParams(window.location.search).get('lang')
    const initial = (entry === 'privacy' || entry === 'rights') && (lang === 'en' || lang === 'es-CO') ? lang : chosenLocale()
    setLocale(initial)
    if (entry === 'privacy') return
    if (!config.key || !config.url) return
    retry.current = () => restore(initial)
    void run(retry.current)
  }, [config, entry, restore, run])

  useEffect(() => {
    if (screen !== 'signIn' || entry === 'home' || !config.key || !config.url) return
    let active = true
    void authDeadline(getApi(locale).signInMethods()).then(methods => {
      if (active) {
        setMethodsFailed(false)
        setSignInMethods(methods)
      }
    }, () => { if (active) setMethodsFailed(true) })
    return () => { active = false }
  }, [config, entry, getApi, locale, methodAttempt, screen])

  useEffect(() => {
    document.documentElement.lang = locale
    if (entry !== 'privacy' && entry !== 'rights') {
      try { localStorage.setItem(localeKey, locale) } catch { /* Language still works in this tab. */ }
    }
  }, [entry, locale])

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  function navigate(next: Screen) {
    setScreen(next)
    setError(undefined)
    setFeedback(undefined)
    setAnimate(false)
  }

  function showPayments() {
    if (profile) {
      navigate('myPayments')
      void run(() => loadHome(api(), profile.user_id))
    }
  }

  function showWitnesses() {
    navigate('myWitnesses')
    void run(async () => {
      const client = api()
      setLinks(await client.links())
      const current = await client.profile()
      const notices = current?.worker_deleted_notice
        ? await client.accountNotices('worker_deleted').catch(() => null) : null
      setWorkerDeleted(notices?.worker_deleted === true)
    })
  }

  function showCertificates() {
    navigate('myCertificates')
    void run(async () => setCertificates(await api().certificates()))
  }

  async function loadPayment(id: string) {
    const next = await api().payment(id)
    setPayment(next)
    // The desktop list stays on screen next to the detail, so it takes the fresh version without another request.
    if (next) setPayments(current => current.some(entry => entry.id === next.id)
      ? current.map(entry => entry.id === next.id ? next : entry) : [next, ...current])
    setScreen('paymentDetails')
  }

  async function updatePayment(change: () => Promise<void>, message: MessageKey) {
    if (!payment) return
    const id = payment.id
    const refresh = async () => {
      if (!inShell) {
        setPayment(null)
        setScreen('unavailable')
      }
      await loadPayment(id)
    }
    retry.current = refresh
    try {
      await change()
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'stalePayment') {
        await refresh()
      }
      throw cause
    }
    await refresh()
    setAnimate(message === 'confirmedMessage')
    setFeedback(message)
  }

  const signOut = () => void run(async () => {
    clearDestination()
    await api().signOut()
    setWitnessDeleted(false)
    setWorkerDeleted(false)
    setProfile(undefined)
    setLinks([])
    setPayments([])
    setPayment(null)
    setCertificates([])
    setScreen('signIn')
  })

  const changeLocale = (next: Locale) => {
    setLocale(next)
    if (profile) void run(async () => {
      await getApi(locale).preferences({ ...profile, locale: next })
      setProfile({ ...profile, locale: next })
    })
  }

  const section: Section | undefined = screen === 'myPayments' || screen === 'paymentDetails' || screen === 'recordPayment' ? 'payments'
    : screen === 'myWitnesses' || screen === 'inviteWitness' ? 'clients'
    : screen === 'myCertificates' || screen === 'issueCertificate' ? 'certificates'
    : screen === 'profile' || screen === 'yourData' ? 'profile' : undefined
  const navItems: NavItem[] = [
    { section: 'payments', label: t.myPayments, go: showPayments },
    { section: 'clients', label: t.myWitnesses, go: showWitnesses },
    { section: 'certificates', label: t['certificate.title'], go: showCertificates },
    { section: 'profile', label: t.profile, go: () => navigate('profile') },
  ]

  const download = () => void run(async () => downloadDataExport(await api().exportData()))

  const openDeletion = () => {
    setError(undefined)
    setDeletion('disclosure')
  }
  const deletionScreen = deletion && <DeleteAccount t={t} stage={deletion} busy={busy}
    cancel={() => { setError(undefined); setDeletion(undefined) }}
    send={() => void run(async () => { await api().sendDeletionCode(); setDeletion('code') })}
    submit={code => void run(async () => {
      const next = await api().deleteAccount(code)
      setProfile(undefined)
      setLinks([])
      setPayments([])
      setPayment(null)
      setCertificates([])
      setRightsSignedIn(false)
      setDeletion(undefined)
      setReceipt(next)
    })} />
  const deletionError = error && <Notice error>{error === 'dataRights.failed'
    ? interpolate(t[error], { email: dataRightsContact.email }) : t[error]}</Notice>

  // Spec 011: signed-out visitors on `/` get the public landing; sign-in is its own page, `/sign-in`.
  // It also shows while the session check runs, so a paused backend never hides the product.
  const landing = entry === 'home' && !profile && !receipt && !deletion && (screen === 'signIn' || screen === 'loading')
  const shell = (content: ReactNode) => landing
    ? <Landing t={t} locale={locale} />
    : <AppShell wide={inShell} t={t} locale={locale} name={profile?.name ?? ''} current={section} items={navItems}
      screen={screen} busy={busy} changeLocale={changeLocale} signOut={signOut}>{content}</AppShell>

  return <>
    {!inShell && <header className={landing ? 'site-header core-header landing-header' : 'site-header core-header'}>
      {/* Spec 011 AC-17: on the landing the value proposition is the page's h1, so the wordmark is not a heading. */}
      {landing
        ? <p className="wordmark"><Link href="/">{t.brand}</Link></p>
        : <h1 className="wordmark"><Link href="/">{t.brand}</Link></h1>}
      {landing && <p className="site-tagline">{t['landing.eyebrow']}</p>}
      <LanguageSwitch locale={locale} onChange={changeLocale} />
    </header>}
    {shell(receipt ? <>
        <Notice>{interpolate(t['dataRights.receipt'], {
          date: new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'America/Bogota' })
            .format(new Date(receipt.deleted_at)),
          reference: receipt.deletion_id,
        })}</Notice>
        <Link href="/" onClick={() => { setReceipt(undefined); setScreen('signIn') }}>
          {t['dataRights.home']}
        </Link>
      </> : deletionScreen ? <>
        {deletionError}
        {deletionScreen}
      </> : entry === 'privacy' ? <>
        <ScreenTitle>{t.privacyTitle}</ScreenTitle>
        <Notice>{t.privacyDraft}</Notice>
        <p>{t.privacyLaw}</p>
        <p>{t.privacyRights}</p>
        <footer className="core-footer">
          <Link href={`/your-data?lang=${locale}`}>{t['dataRights.title']}</Link>
        </footer>
      </> : entry === 'rights' ? <>
        {deletionError}
        <YourData t={t} busy={busy} download={rightsSignedIn ? download : undefined}
          erase={rightsSignedIn ? openDeletion : undefined} />
      </> : <>
        {offline && <Notice>{t.offline}</Notice>}
        {deletionError}
        {screen === 'signIn' && methodsFailed && <>
          <Notice error>{t.sessionUnavailable}</Notice>
          <Button disabled={busy} onClick={() => {
            apiRef.current = null
            setMethodsFailed(false)
            setMethodAttempt(attempt => attempt + 1)
          }}>{t['verifier.retry']}</Button>
          <Link className="action secondary" href="/demo">{t['landing.demo']}</Link>
        </>}
        {feedback && <Notice>{t[feedback]}</Notice>}
        {profile && entry === 'home' && !inShell && <nav aria-label={t.navigation} className="core-nav">
          <button disabled={busy} aria-current={screen === 'myPayments' ? 'page' : undefined} onClick={showPayments}>{t.myPayments}</button>
          <button disabled={busy} aria-current={screen === 'myWitnesses' ? 'page' : undefined} onClick={showWitnesses}>{t.myWitnesses}</button>
          <button disabled={busy} aria-current={screen === 'myCertificates' || screen === 'issueCertificate' ? 'page' : undefined}
            onClick={showCertificates}>{t['certificate.title']}</button>
          <button disabled={busy} aria-current={screen === 'profile' ? 'page' : undefined} onClick={() => navigate('profile')}>{t.profile}</button>
        </nav>}
        {screen === 'signIn' && <SignIn t={t} api={api} run={run} busy={busy} entry={entry}
          magicEnabled={signInMethods.magicLink} googleEnabled={signInMethods.google} afterSignIn={async () => {
            retry.current = () => restore(locale)
            setScreen('unavailable')
            await restore(locale)
          }} />}
        {screen === 'setupProfile' && <ProfileForm t={t} locale={locale} operator={config.operator} run={run} busy={busy}
          save={async (name, zone) => {
            await api().createProfile(name, locale, zone)
            setScreen('unavailable')
            retry.current = () => restore(locale)
            await restore(locale)
          }} />}
        {profile && screen === 'profile' && <ProfileForm t={t} locale={locale} profile={profile} run={run} busy={busy}
          save={async (_, zone) => {
            await api().preferences({ ...profile, time_zone: zone })
            setProfile({ ...profile, time_zone: zone })
            setFeedback('profileSaved')
          }} />}
        {profile && witnessDeleted && <Notice>{t['dataRights.witnessDeleted']}</Notice>}
        {profile && workerDeleted && screen === 'myWitnesses' && <Notice>{t['dataRights.workerDeleted']}</Notice>}
        {profile && screen === 'profile' && <div className="core-footer">
          <Button secondary disabled={busy} onClick={() => navigate('yourData')}>{t['dataRights.title']}</Button>
          <Button secondary disabled={busy} onClick={download}>{t['dataRights.download']}</Button>
          <Button secondary disabled={busy} onClick={openDeletion}>{t['dataRights.delete']}</Button>
        </div>}
        {profile && screen === 'yourData' && <YourData t={t} busy={busy} download={download} erase={openDeletion} />}
        {screen === 'invitation' && invitation && <InvitationScreen t={t} locale={locale} invitation={invitation}
          run={run} busy={busy} accept={async () => {
            await api().accept(fragment('i'))
            window.history.replaceState(null, '', window.location.pathname)
            setScreen('accepted')
            setFeedback('accepted')
          }} />}
        {screen === 'accepted' && <Link className="action" href="/">{t.homeLink}</Link>}
        {profile && inShell && (screen === 'myPayments' || screen === 'paymentDetails') && <PaymentsDesktop t={t} locale={locale}
          profile={profile} payments={payments} links={links}
          active={links.some(link => link.worker_id === profile.user_id && link.status === 'active')}
          record={() => navigate('recordPayment')} invite={() => navigate('inviteWitness')}
          select={id => void run(async () => { setAnimate(false); await loadPayment(id) })}
          selectedId={screen === 'paymentDetails' ? payment?.id : undefined}
          closePane={() => navigate('myPayments')}
          certificateIssued={certificates.length > 0} issueCertificate={() => {
            navigate('issueCertificate')
            void run(async () => setLinks(await api().links()))
          }}
          pane={screen === 'paymentDetails' && (payment ? <PaymentDetail key={payment.id} panel payment={payment}
            profile={profile} t={t} locale={locale} links={links} run={run} busy={busy} shared={false} animate={animate}
            respond={(version: Version, decision: Decision) => updatePayment(
              () => api().respond(version.id, version.hash, decision), decision === 'confirm' ? 'confirmedMessage' : 'disputedMessage',
            )}
            correct={(version: Version, values: PaymentValues) => updatePayment(() => api().correct(payment.id, version.hash, values), 'correctionSaved')}
          /> : <Notice error>{t.paymentUnavailable}</Notice>)} />}
        {profile && !inShell && screen === 'myPayments' && <PaymentList t={t} locale={locale} profile={profile} payments={payments} links={links}
          active={links.some(link => link.worker_id === profile.user_id && link.status === 'active')}
          record={() => navigate('recordPayment')} invite={() => navigate('inviteWitness')}
          detail={id => void run(async () => { setAnimate(false); await loadPayment(id) })} />}
        {profile && screen === 'myWitnesses' && <Witnesses t={t} locale={locale} links={links} id={profile.user_id}
          openInvite={() => navigate('inviteWitness')} run={run} busy={busy} leave={async id => {
            await api().leave(id)
            setLinks(current => current.map(link => link.id === id ? { ...link, status: 'inactive' } : link))
          }} />}
        {profile && screen === 'myCertificates' && <CertificateList t={t} locale={locale} certificates={certificates}
          busy={busy} run={run} issue={() => {
            navigate('issueCertificate')
            void run(async () => setLinks(await api().links()))
          }} revoke={async id => {
            await api().revokeCertificate(id)
            setCertificates(await api().certificates())
            setFeedback('certificate.revoked')
          }} />}
        {profile && screen === 'issueCertificate' && <IssueCertificate t={t} locale={locale} links={links} id={profile.user_id}
          today={todayIn(profile.time_zone)} busy={busy} run={run}
          prepare={selection => api().prepareCertificate(selection)}
          issue={(selection, snapshot) => api().issueCertificate(selection, snapshot)}
          done={showCertificates} />}
        {screen === 'inviteWitness' && <InviteForm t={t} run={run} busy={busy} invite={name => api().invite(name)} />}
        {profile && screen === 'recordPayment' && <PaymentForm t={t} profile={profile} links={links} payments={payments}
          run={run} busy={busy} save={async (link, values) => {
            const id = await api().record(link, values)
            retry.current = () => loadPayment(id)
            setScreen('unavailable')
            await loadPayment(id)
            setFeedback('recorded')
          }} />}
        {profile && !inShell && screen === 'paymentDetails' && (payment ? <PaymentDetail key={payment.id} payment={payment}
          profile={profile} t={t} locale={locale} links={links} run={run} busy={busy} shared={entry === 'payment'} animate={animate}
          respond={(version: Version, decision: Decision) => updatePayment(
            () => api().respond(version.id, version.hash, decision), decision === 'confirm' ? 'confirmedMessage' : 'disputedMessage',
          )}
          correct={(version: Version, values: PaymentValues) => updatePayment(() => api().correct(payment.id, version.hash, values), 'correctionSaved')}
        /> : <Notice error>{t.paymentUnavailable}</Notice>)}
        {(screen === 'loading' || screen === 'unavailable') && (!error
          ? <Notice>{t.loading}</Notice>
          : <>
            <Button disabled={busy} onClick={() => {
              // The SDK can share an in-flight lookup. Retry with a fresh client.
              if (error === 'sessionUnavailable') apiRef.current = null
              if (retry.current) void run(retry.current)
            }}>
              {error === 'sessionUnavailable' ? t['verifier.retry'] : t.retry}
            </Button>
            {error === 'sessionUnavailable' && <Link className="action secondary" href="/demo">{t['landing.demo']}</Link>}
          </>)}
        {(profile || screen === 'setupProfile') && screen !== 'accepted' && !inShell && <footer className="core-footer">
          <Button secondary disabled={busy} onClick={signOut}>{t.signOut}</Button>
        </footer>}
        {!profile && entry === 'home' && <Link href="/v" className="page-link">{t.verifierTitle}</Link>}
      </>)}
  </>
}
