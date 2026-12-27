'use client'

import { Listen } from './listen'
import { clearDestination, consumeDestination, watchDestinations } from '../lib/sign-in-destination'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { catalogs, defaultLocale, type Locale } from '../i18n/catalogs'
import { LanguageSwitch } from '../i18n/language-switch'
import { ThemeSwitch } from '../theme/theme-switch'
import { connect, type Api, type BackendConfig, type CertificateRow, type Decision, type Invitation, type Payment, type PaymentValues, type Profile, type Version, type WitnessLink } from '../lib/api'
import { downloadDataExport } from '../lib/api/data-rights'
import { dataRightsContact, DeleteAccount, YourData } from './data-rights'
import { signOutPending } from '../lib/signing-out'
import { ProfileForm, SignIn } from './account'
import { ProofSession } from './proof-export'
import { CertificateList, IssueCertificate } from './certificates'
import { Button, interpolate, Notice, PublicLinks, ScreenTitle, type MessageKey } from './core-controls'
import { PaymentDetail, PaymentForm } from './payments'
import { AppShell, Icon, useWide, type NavItem, type Section } from './app-shell'
import { ledger, monthInText, monthOf, monthsOf, safeToday, turnOf, type Role } from './app/month'
import { MonthPage, MonthSkeleton, openingMonth, sidesOf } from './app/month-page'
import { payerPayments } from './app/payer-payments'
import { ReviewMonth } from './app/review'
import { plural } from './app/words'
import { currentVersion, todayIn } from './payment-values'
import { InvitationScreen, InviteForm, Witnesses } from './witnesses'
import { Landing } from './landing'
import { Outbox, useOutbox } from './outbox'
import * as book from '../lib/offline/book'
import '../app/app.css'

type Entry = 'home' | 'invite' | 'payment' | 'privacy' | 'rights'
type Screen = 'loading' | 'signIn' | 'setupProfile' | 'myPayments' | 'myWitnesses' | 'inviteWitness'
  | 'invitation' | 'accepted' | 'recordPayment' | 'paymentDetails' | 'profile' | 'unavailable'
  | 'myCertificates' | 'issueCertificate' | 'yourData' | 'reviewMonth'

const localeKey = 'constancia.locale'

export function authDeadline<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const fail = (cause?: unknown) => reject(new Error('sessionUnavailable', { cause }))
    const timer = setTimeout(fail, 8_000)
    void request.then(resolve, fail).finally(() => clearTimeout(timer))
  })
}

/** Nobody answered. A refusal is an answer, and must not open what this phone keeps. */
function unanswered(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return error.message === 'offline' || (error.message === 'sessionUnavailable' && (!error.cause || unanswered(error.cause)))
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

async function fetchHome(client: Api, id: string) {
  const [[links, paid], payments] = await Promise.all([
    client.links().then(async links => [links, links.some(link => link.witness_id === id) ? await payerPayments(id) : []] as const),
    client.payments(id),
  ])
  return { links, paid, payments }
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
  /** Until the links arrive, nobody can tell whether this person collects, pays, or both. */
  const [known, setKnown] = useState(false)
  const [payments, setPayments] = useState<Payment[]>([])
  const [paid, setPaid] = useState<Payment[]>([])
  const [payment, setPayment] = useState<Payment | null>(null)
  /** The open payment moved on the server. It waits here until the person asks to see it (AC-22). */
  const [newer, setNewer] = useState<Payment>()
  const [shown, setShown] = useState(0)
  const [month, setMonth] = useState<string>()
  const [side, setSide] = useState<Role>('worker')
  const [returnTo, setReturnTo] = useState<string>()
  const [recordDate, setRecordDate] = useState<string>()
  const [inviteName, setInviteName] = useState<string>()
  const [stale, setStale] = useState(false)
  const [certificates, setCertificates] = useState<CertificateRow[]>()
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
  const epoch = useRef(0)
  const latest = useRef<Record<string, number>>({})
  const openId = useRef<string>(undefined)
  const direct = useRef<string>(undefined)
  const [owner, setOwner] = useState('')
  const [local, setLocal] = useState(false)
  const [expired, setExpired] = useState(false)
  const lastRefresh = useRef(0)
  const starting = useRef(false)
  const apiRef = useRef<{ locale: Locale; client: Api } | null>(null)
  const retry = useRef<(() => Promise<void>) | null>(null)
  const t = catalogs[locale]
  const wide = useWide()
  // Desktop frame for the signed-in app. Phones and tablets keep the single column.
  const inShell = !local && wide && entry === 'home' && Boolean(profile) && !receipt

  const getApi = useCallback((language: Locale) => {
    if (apiRef.current?.locale !== language) {
      apiRef.current = { locale: language, client: connect(config, language) }
    }
    return apiRef.current.client
  }, [config])
  const api = () => getApi(locale)

  const forget = useCallback(() => {
    // Answers still on their way belong to the person who left.
    for (const key in latest.current) latest.current[key]++
    setProfile(undefined)
    setKnown(false)
    setLinks([])
    setPayments([])
    setPaid([])
    setPayment(null)
    setNewer(undefined)
    setCertificates(undefined)
    setMonth(undefined)
    setSide('worker')
    openId.current = undefined
    setOwner('')
  }, [])
  const lockOut = useCallback((deleted = false) => {
    if (owner) void book.release(owner).then(async () => {
      // Another account may have signed in from another tab, so erase only what belongs to this session.
      if (deleted && (await getApi(locale).session())?.id === owner) await book.exclusive(() => book.erase(owner))
    }).catch(() => undefined)
    forget()
    setLocal(false)
    setRightsSignedIn(false)
    setDeletion(undefined)
    setScreen('signIn')
  }, [forget, getApi, locale, owner])

  const run = useCallback(async (action: () => Promise<void>, allowLocal = false) => {
    if (lock.current) return
    if (!allowLocal && !navigator.onLine) { setError('offline'); return }
    lock.current = true
    epoch.current++
    setError(undefined)
    setFeedback(undefined)
    setBusy(true)
    try {
      await action()
    } catch (cause) {
      const key = cause instanceof Error ? cause.message : ''
      if (key === 'dataRights.locked') lockOut(true)
      setError((allowLocal || navigator.onLine) && Object.hasOwn(catalogs.en, key) ? key as MessageKey :
        navigator.onLine ? 'requestFailed' : 'offline')
    } finally {
      lock.current = false
      epoch.current++
      setBusy(false)
    }
  }, [lockOut])

  /** Reads behind the screen. Nothing is disabled meanwhile. An answer that started before a write, or that
   *  a later read overtook, is thrown away and never replaces newer data (AC-24). */
  const quiet = useCallback(async <T,>(key: string, load: () => Promise<T>, apply: (value: T) => void) => {
    const turn = latest.current[key] = (latest.current[key] ?? 0) + 1
    for (;;) {
      const started = epoch.current
      try {
        const value = await load()
        if (latest.current[key] !== turn) return
        if (started !== epoch.current) continue
        setStale(false)
        apply(value)
      } catch (cause) {
        if (cause instanceof Error && cause.message === 'dataRights.locked') lockOut(true)
        else if (latest.current[key] === turn) setStale(true)
      }
      return
    }
  }, [lockOut])

  const applyHome = useCallback((home: Awaited<ReturnType<typeof fetchHome>>) => {
    setLinks(home.links)
    setKnown(true)
    setPayments(home.payments)
    setPaid(home.paid)
  }, [])

  const loadHome = useCallback(async (client: Api, id: string) => {
    applyHome(await fetchHome(client, id))
    setScreen('myPayments')
  }, [applyHome])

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

  const openLocal = useCallback((language: Locale) => book.current().then(snapshot => {
    setLocal(true)
    if (signOutPending()) { setFeedback('out.leaving'); setScreen('signIn'); return }
    if (!snapshot) { setExpired(true); setScreen('signIn'); return }
    setOwner(snapshot.owner)
    setProfile({ user_id: snapshot.owner, name: '', locale: language,
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone })
    setLinks(snapshot.payers.map(payer => ({ ...payer, worker_id: snapshot.owner, status: 'active',
      witness_id: null, created_at: '', accepted_at: null })))
    setScreen(snapshot.payers.length && !snapshot.drafts.length ? 'recordPayment' : 'myPayments')
  }).catch(() => { setLocal(true); setError('out.storage'); setScreen('unavailable') }), [])

  /** Reads the profile. When the server says the account is gone, nothing of it stays on this phone. */
  const ownProfile = useCallback(async (client: Api, id: string) => {
    try {
      return await client.profile()
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'dataRights.locked') {
        await book.exclusive(() => book.erase(id)).catch(() => undefined)
      }
      throw cause
    }
  }, [])

  const restore = useCallback(async (language: Locale) => {
    const client = getApi(language)
    const user = await authDeadline(client.session())
    await book.selectAccount(user?.id).then(() => setOwner(user?.id ?? '')).catch(() => setError('out.storage'))
    if (user) setExpired(false)
    else if (location.pathname === '/book') setExpired(true)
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
    const next = await authDeadline(ownProfile(client, user.id))
    if (!next) {
      setScreen('setupProfile')
      return
    }
    setProfile(next)
    setLocal(false)
    if (next.locale === 'en' || next.locale === 'es-CO') setLocale(next.locale)
    setScreen('unavailable')
    await loadEntry(client, user.id)
    if (entry === 'home' && next.witness_deleted_notice) {
      const notices = await client.accountNotices('witness_deleted').catch(() => null)
      if (notices?.witness_deleted) setWitnessDeleted(true)
    }
  }, [loadEntry, getApi, entry, ownProfile])

  useEffect(() => {
    if (starting.current) return
    starting.current = true
    const lang = new URLSearchParams(window.location.search).get('lang')
    const initial = (entry === 'privacy' || entry === 'rights') && (lang === 'en' || lang === 'es-CO') ? lang : chosenLocale()
    setLocale(initial)
    if (entry === 'privacy') return
    if (!config.key || !config.url) return
    if (entry === 'home' && !navigator.onLine && location.pathname === '/book') {
      void openLocal(initial)
      return
    }
    retry.current = () => restore(initial).catch(cause => {
      // Connected to a network that leads nowhere: the browser says online, but nobody answers.
      if (entry !== 'home' || location.pathname !== '/book') throw cause
      // A refusal is an answer: say it here, never behind the public landing.
      if (!unanswered(cause) && !signOutPending()) { setScreen('unavailable'); throw cause }
      return openLocal(initial)
    })
    void run(retry.current)
  }, [config, entry, openLocal, restore, run])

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
    if (next !== 'recordPayment') box.edit(undefined)
    setScreen(next)
    setError(undefined)
    setFeedback(undefined)
    setAnimate(false)
    setNewer(undefined)
    if (next !== 'paymentDetails') openId.current = undefined
  }

  const user = profile?.user_id ?? ''
  const refreshHome = useCallback(() => {
    if (user) void quiet('home', () => fetchHome(getApi(locale), user), applyHome)
  }, [applyHome, getApi, locale, quiet, user])
  // Finish the initial ledger read before replay, so it cannot overwrite a newer receipt.
  const readyOwner = entry === 'home' && !known && !local ? '' : owner
  const box = useOutbox(readyOwner, api, refreshHome, () => {
    lockOut()
    setExpired(true)
  })
  useEffect(() => {
    if (!known || !owner || local || entry !== 'home') return
    void book.remember(owner, links).then(book.install).catch(() => setError('out.storage'))
  }, [owner, links, local, known, entry])

  useEffect(() => {
    if (!local) return
    let active = true
    const online = (asked = true) => {
      if (!owner) { if (asked) window.location.reload(); return }
      const client = getApi(locale)
      void authDeadline(client.session()).then(async session => {
        if (!active) return
        if (session?.id !== owner) {
          await book.selectAccount(session?.id)
          if (!active) return
          lockOut()
          setExpired(true)
          return
        }
        const next = await ownProfile(client, owner)
        if (!active) return
        if (!next) { await book.release(owner); lockOut(); return }
        setProfile(next)
        await quiet('home', () => fetchHome(client, owner), applyHome)
        if (active) setLocal(false)
      }).catch(cause => {
        if (!active) return
        if (cause instanceof Error && cause.message === 'dataRights.locked') {
          lockOut()
          setExpired(true)
        } else if (asked) setError('sessionUnavailable')
      })
    }
    // A Wi-Fi without internet never fires `online`, so ask again now and then.
    const timer = setInterval(() => { if (navigator.onLine) online(false) }, 20_000)
    const reconnected = () => online()
    window.addEventListener('online', reconnected)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('online', reconnected)
    }
  }, [local, owner, locale, getApi, applyHome, lockOut, ownProfile, quiet])
  useEffect(() => {
    const finish = () => void getApi(locale).finishSignOut().then(() =>
      setFeedback(current => current === 'out.leaving' ? undefined : current), () => undefined)
    window.addEventListener('online', finish)
    return () => window.removeEventListener('online', finish)
  }, [getApi, locale])
  const refreshClients = useCallback(() => void quiet('clients', async () => {
    const client = getApi(locale)
    const [next, current] = await Promise.all([client.links(), client.profile()])
    const notices = current?.worker_deleted_notice ? await client.accountNotices('worker_deleted').catch(() => null) : null
    return { next, deleted: notices?.worker_deleted === true }
  }, ({ next, deleted }) => { setLinks(next); setWorkerDeleted(deleted) }), [getApi, locale, quiet])
  const refreshCertificates = useCallback(() => void quiet('certificates',
    async () => await getApi(locale).certificates() ?? [], setCertificates), [getApi, locale, quiet])

  const merge = useCallback((next: Payment) => {
    const put = (current: Payment[]) => current.some(entry => entry.id === next.id)
      ? current.map(entry => entry.id === next.id ? next : entry) : [next, ...current]
    if (next.link.worker_id === user) setPayments(put)
    else setPaid(put)
  }, [user])

  const refreshPayment = useCallback((id: string, seen?: string) => void quiet('payment', () => getApi(locale).payment(id), next => {
    if (openId.current !== id) return
    if (next && seen && currentVersion(next)?.id !== seen) { setNewer(next); return }
    setPayment(next)
    if (next) merge(next)
  }), [getApi, locale, merge, quiet])

  const seen = payment ? currentVersion(payment)?.id : undefined
  const refresh = useCallback(() => {
    if (local || !profile || entry !== 'home') return
    if (screen === 'myPayments' || screen === 'paymentDetails') refreshHome()
    if (screen === 'paymentDetails' && openId.current) refreshPayment(openId.current, seen)
    if (screen === 'myWitnesses') refreshClients()
    if (screen === 'myCertificates') refreshCertificates()
  }, [entry, local, profile, refreshCertificates, refreshClients, refreshHome, refreshPayment, screen, seen])

  // Coming back to the tab, or back online, brings what changed meanwhile.
  useEffect(() => {
    const update = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - lastRefresh.current < 10_000) return
      lastRefresh.current = Date.now()
      refresh()
    }
    const online = () => { lastRefresh.current = Date.now(); refresh() }
    document.addEventListener('visibilitychange', update)
    window.addEventListener('online', online)
    return () => {
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('online', online)
    }
  }, [refresh])

  // Only someone with a confirmed payment can be offered a certificate, so only then is the list needed.
  const needsCertificates = entry === 'home' && screen === 'myPayments' && !certificates
    && ledger(payments).some(entry => entry.status === 'confirmed')
  useEffect(() => {
    if (!needsCertificates) return
    const timer = setTimeout(refreshCertificates)
    return () => clearTimeout(timer)
  }, [needsCertificates, refreshCertificates])

  // After answering from a shared link, say whether more payments wait (AC-14).
  const answeredHere = entry === 'payment' && Boolean(feedback) && Boolean(payment)
  useEffect(() => {
    if (!answeredHere || !user) return
    const timer = setTimeout(() => void quiet('paid', () => payerPayments(user), setPaid))
    return () => clearTimeout(timer)
  }, [answeredHere, quiet, user])
  const alsoWaiting = answeredHere
    ? ledger(paid).filter(entry => entry.payment.id !== payment?.id && turnOf(entry, user) === 'mine').length : 0

  function showPayments() {
    setReturnTo(undefined)
    navigate('myPayments')
    refreshHome()
  }

  function showWitnesses() {
    navigate('myWitnesses')
    refreshClients()
  }

  function showCertificates() {
    navigate('myCertificates')
    refreshCertificates()
  }

  function openPayment(id: string) {
    const known = [...payments, ...paid].find(entry => entry.id === id)
    if (!known) return
    navigate('paymentDetails')
    openId.current = id
    setPayment(known)
    setShown(count => count + 1)
    refreshPayment(id, currentVersion(known)?.id)
  }

  function backToMonth() {
    setReturnTo(payment?.id)
    navigate('myPayments')
  }

  async function loadPayment(id: string) {
    const next = await api().payment(id)
    openId.current = id
    setPayment(next)
    setNewer(undefined)
    if (next && entry === 'home') merge(next)
    setScreen('paymentDetails')
  }

  async function updatePayment(change: () => Promise<void>, message: MessageKey) {
    if (!payment) return
    const id = payment.id
    const reload = async () => {
      try {
        await loadPayment(id)
      } catch (cause) {
        // What is on screen is no longer true, so it doesn't stay with its buttons.
        setPayment(null)
        setScreen('unavailable')
        throw cause
      }
    }
    retry.current = reload
    try {
      await change()
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'stalePayment') await reload()
      throw cause
    }
    await reload()
    setAnimate(message === 'confirmedMessage')
    setFeedback(message)
  }

  async function record(link: string, values: PaymentValues) {
    const prior = box.editing
    const retrying = prior && box.rows.some(row => row.key === prior.key && row.issue === 'out.unknown')
    // One payment keeps one key on every path, so whichever answer was lost, asking again cannot double it.
    const draft = { link, values, key: prior?.key ?? (direct.current ??= crypto.randomUUID()) }
    try {
      try {
        await book.enqueue(user, draft, prior?.key)
      } catch (cause) {
        // Without local storage a payment can still be recorded, but only with a connection.
        if (cause instanceof Error && cause.message.startsWith('out.') || !navigator.onLine) throw cause
        await recordDirectly(link, values, draft.key)
        return
      }
      direct.current = undefined
      if (!navigator.onLine) {
        navigate('myPayments')
        window.scrollTo(0, 0)
        return
      }
      box.edit(draft)
      // Only claim a prior success when this exact server ID already existed.
      const before = retrying ? await api().payments(user).catch(() => []) : []
      const sent = await book.send(user, api(), true)
      const id = sent.get(draft.key)
      if (!id) {
        // Nobody answered before it was sent. It waits like any payment made without signal.
        const kept = (await book.current())?.drafts.find(row => row.key === draft.key)
        if (kept && !kept.issue) { navigate('myPayments'); window.scrollTo(0, 0) }
        return
      }
      box.edit(undefined)
      await recorded(id, values, before.some(row => row.id === id) ? 'app.savedFirstTime' : 'recorded')
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'out.session') {
        lockOut()
        setExpired(true)
        return
      }
      if (cause instanceof DOMException) throw Error('out.storage')
      throw cause
    }
  }

  async function recordDirectly(link: string, values: PaymentValues, key: string) {
    try {
      const id = await api().record(link, values, key)
      direct.current = undefined
      await recorded(id, values, 'recorded')
    } catch (cause) {
      // Keep the key only while the answer is unknown, so a retry cannot record it twice.
      if (!(cause instanceof Error && ['requestFailed', 'offline'].includes(cause.message))) direct.current = undefined
      throw cause
    }
  }

  async function recorded(id: string, values: PaymentValues, message: MessageKey) {
    setMonth(monthOf(values.date))
    setSide('worker')
    retry.current = () => loadPayment(id)
    setScreen('unavailable')
    await loadPayment(id)
    setFeedback(message)
  }

  const leave = (action: () => void) => {
    if (!box.rows.length) { action(); return }
    box.edit(undefined)
    box.setWarning(true)
    setDeletion(undefined)
    window.scrollTo(0, 0)
  }
  const signOut = () => leave(() => void run(async () => {
    clearDestination()
    // This phone first: it must work without signal. The server is told now or on reconnecting.
    const told = api().signOut().catch(() => setFeedback('out.leaving'))
    const kept = owner && await book.release(owner).then(() => false, () => true)
    setWitnessDeleted(false)
    setWorkerDeleted(false)
    setExpired(false)
    setLocal(false)
    forget()
    setScreen('signIn')
    await told
    if (kept) setError('out.kept')
  }, true))

  const changeLocale = (next: Locale) => {
    setLocale(next)
    if (profile) void run(async () => {
      await getApi(locale).preferences({ ...profile, locale: next })
      setProfile({ ...profile, locale: next })
    })
  }

  const paysOnly = known && !sidesOf(links, user).includes('worker')
  const section: Section | undefined = screen === 'myPayments' || screen === 'paymentDetails' || screen === 'recordPayment' || screen === 'reviewMonth'
    || (paysOnly && screen === 'inviteWitness') ? 'payments'
    : screen === 'myWitnesses' || screen === 'inviteWitness' ? 'clients'
    : screen === 'myCertificates' || screen === 'issueCertificate' ? 'certificates'
    : screen === 'profile' || screen === 'yourData' ? 'profile' : undefined
  // Someone who only pays gets names that say so, and nothing about collecting (AC-29).
  const navItems: NavItem[] = [
    paysOnly ? { section: 'payments', label: t['app.paidTitle'], short: t['app.paidTitle'], go: showPayments }
      : { section: 'payments', label: known ? t.myPayments : t['app.nav.payments'], short: t['app.nav.payments'], go: showPayments },
    ...(paysOnly ? [{ section: 'clients', label: t['app.whoYouPay'], short: t['app.whoYouPay'], go: showWitnesses } as const]
      : known ? [
        { section: 'clients', label: t.myWitnesses, short: t['app.nav.clients'], go: showWitnesses },
        { section: 'certificates', label: t['certificate.title'], short: t['app.nav.certificates'], go: showCertificates },
      ] as const : []),
    { section: 'profile', label: t.profile, short: t['app.nav.profile'], go: () => navigate('profile') },
  ]

  const today = safeToday(profile?.time_zone ?? 'UTC')
  const owed = ledger(paid)
  const reviewing = month ?? openingMonth(owed, monthOf(today))
  const invite = (name?: string) => { setInviteName(name); navigate('inviteWitness') }
  const issue = () => {
    navigate('issueCertificate')
    void run(async () => setLinks(await api().links()))
  }
  const openReview = (next: string) => {
    setMonth(next)
    navigate('reviewMonth')
    window.scrollTo(0, 0)
  }
  const detail = (panel: boolean) => profile && (payment ? <>
    {newer && <div className="newer">
      <Notice>{t['app.changedOpen']}</Notice>
      <Button secondary onClick={() => {
        setPayment(newer)
        merge(newer)
        setNewer(undefined)
        setShown(count => count + 1)
      }}>{t['app.showNew']}</Button>
    </div>}
    <PaymentDetail key={`${payment.id}:${shown}`} panel={panel} payment={payment}
      profile={profile} t={t} locale={locale} links={links} run={run} busy={busy} shared={entry === 'payment'} animate={animate}
      respond={(version: Version, decision: Decision) => updatePayment(
        () => api().respond(version.id, version.hash, decision), decision === 'confirm' ? 'confirmedMessage' : 'disputedMessage',
      )}
      correct={(version: Version, values: PaymentValues) => updatePayment(() => api().correct(payment.id, version.hash, values), 'correctionSaved')}
    />
  </> : <Notice error>{t.paymentUnavailable}</Notice>)

  const download = () => void run(async () => downloadDataExport(await api().exportData()))

  const openDeletion = () => leave(() => {
    setError(undefined)
    setDeletion('disclosure')
  })
  const deletionScreen = deletion && <DeleteAccount t={t} stage={deletion} busy={busy}
    cancel={() => { setError(undefined); setDeletion(undefined) }}
    send={() => void run(async () => { await api().sendDeletionCode(); setDeletion('code') })}
    submit={code => void run(async () => {
      const next = await book.exclusive(async() => {
        if (owner && (await book.owned(owner)).drafts.length) {
          setDeletion(undefined)
          box.setWarning(true)
          throw Error('out.warn')
        }
        const result = await api().deleteAccount(code)
        if (owner) await book.erase(owner)
        return result
      })
      forget()
      setRightsSignedIn(false)
      setDeletion(undefined)
      setReceipt(next)
    })} />
  const deletionError = error && <Notice error>{error === 'dataRights.failed'
    ? interpolate(t[error], { email: dataRightsContact.email }) : t[error]}</Notice>

  // Spec 011: signed-out visitors on `/` get the public landing; sign-in is its own page, `/sign-in`.
  // It also shows while the session check runs, so a paused backend never hides the product.
  const landing = !expired && !local && entry === 'home' && !profile && !receipt && !deletion && (screen === 'signIn' || screen === 'loading')
  const shell = (content: ReactNode) => landing
    ? <Landing t={t} locale={locale} />
    : <AppShell wide={inShell} t={t} locale={locale} name={profile?.name ?? ''} current={section} items={navItems}
      screen={screen} busy={busy} changeLocale={changeLocale} signOut={signOut}>
      <ProofSession key={profile?.user_id} user={profile?.user_id}>{content}</ProofSession>
    </AppShell>

  const outbox = owner && <Outbox box={box} t={t} locale={locale} links={links} busy={busy} offline={offline}
    onEdit={row => { box.edit(row); navigate('recordPayment') }} />

  return <>
    {landing && feedback === 'out.leaving' && <Notice>{t[feedback]}</Notice>}
    {landing && error === 'out.kept' && <Notice error>{t[error]}</Notice>}
    {local && <p className="offline-strip book-strip" role="status">{t['app.offline']}</p>}
    {!inShell && <header className={landing ? 'site-header core-header landing-header' : 'site-header core-header'}>
      {/* Spec 011 AC-17: on the landing the value proposition is the page's h1, so the wordmark is not a heading. */}
      {landing
        ? <p className="wordmark"><Link href="/">{t.brand}</Link></p>
        : <h1 className="wordmark"><Link href="/">{t.brand}</Link></h1>}
      {landing && <p className="site-tagline">{t['landing.eyebrow']}</p>}
      <span className="prefs">
        <ThemeSwitch locale={locale} />
        <LanguageSwitch locale={locale} onChange={changeLocale} />
      </span>
    </header>}
    {shell(expired ? <>
        <Notice error>{t['out.session']}</Notice>
        <a className="action" href="/sign-in">{t.signIn}</a>
      </> : receipt ? <>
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
        <p>{t.privacyDictation}</p>
        <p>{t.privacyRights}</p>
        <footer className="core-footer">
          <Link href={`/your-data?lang=${locale}`}>{t['dataRights.title']}</Link>
        </footer>
      </> : box.warning && owner ? <><Listen locale={locale} />{outbox}</> : entry === 'rights' ? <>
        {deletionError}
        <YourData t={t} busy={busy} download={rightsSignedIn ? download : undefined}
          erase={rightsSignedIn ? openDeletion : undefined} />
      </> : <>
        {profile && (['myPayments', 'paymentDetails', 'reviewMonth', 'issueCertificate', 'unavailable'].includes(screen)
          || (entry === 'home' && (box.rows.length > 0 || box.problem))) &&
          <Listen key={screen + locale + profile.user_id} locale={locale} />}
        {!local && offline && <p className="offline-strip" role="status">{t['app.offline']}</p>}
        {deletionError}
        {offline && profile && screen !== 'myPayments' && <p data-speech={t['out.connection']}>{t['out.connection']}</p>}
        {profile && entry === 'home' && outbox}
        {local && profile && screen === 'myPayments' && (links.length
          ? <Button onClick={() => navigate('recordPayment')}>{t.recordPayment}</Button> : <Notice>{t['out.empty']}</Notice>)}
        {screen === 'signIn' && methodsFailed && <>
          <Notice error>{t.sessionUnavailable}</Notice>
          <Button disabled={busy} onClick={() => {
            apiRef.current = null
            setMethodsFailed(false)
            setMethodAttempt(attempt => attempt + 1)
          }}>{t['verifier.retry']}</Button>
          <Link className="action secondary" href="/demo">{t['landing.demo']}</Link>
        </>}
        {stale && !offline && !error && profile && entry === 'home' && <div className="refresh-failed">
          <Notice>{t['app.refreshFailed']}</Notice>
          <Button secondary onClick={refresh}>{t.retry}</Button>
        </div>}
        {feedback && <Notice>{t[feedback]}</Notice>}
        {alsoWaiting > 0 && <p className="more-waiting">{plural(t, 'app.morePending', alsoWaiting)} <Link href="/">{t['app.seeAll']}</Link></p>}
        {!local && profile && entry === 'home' && !inShell && <nav aria-label={t.navigation} className="core-nav app-nav">
          {navItems.map(item => <button key={item.section} disabled={busy} aria-label={item.label}
            aria-current={section === item.section ? 'page' : undefined} onClick={item.go}>
            <Icon section={item.section} /><span>{item.short}</span>
          </button>)}
        </nav>}
        {screen === 'signIn' && <SignIn t={t} api={api} busy={busy} entry={entry}
          magicEnabled={signInMethods.magicLink} googleEnabled={signInMethods.google} run={run} afterSignIn={async () => {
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
          {!inShell && <PublicLinks locale={locale} />}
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
        {screen === 'accepted' && <>
          <p>{t['app.acceptedNext']}</p>
          <Link className="action" href="/">{t['app.acceptedGo']}</Link>
        </>}
        {profile && !inShell && entry === 'home' && screen === 'paymentDetails' && <Button secondary className="back" disabled={busy}
          onClick={backToMonth}>{interpolate(t['app.backToMonth'], {
            month: monthInText(payment && currentVersion(payment) ? monthOf(currentVersion(payment)!.payment_date) : monthOf(today), locale),
          })}</Button>}
        {!local && profile && screen === 'myPayments' && !known && !stale && <MonthSkeleton t={t} />}
        {profile && known && (screen === 'myPayments' || (inShell && screen === 'paymentDetails')) && <MonthPage t={t} locale={locale}
          profile={profile} links={links} payments={payments} paid={paid} side={side} month={month} chooseMonth={next => {
            setMonth(next)
            if (screen === 'paymentDetails') navigate('myPayments')
          }}
          chooseSide={next => { setSide(next); setMonth(undefined); if (screen === 'paymentDetails') navigate('myPayments') }}
          record={date => { box.edit(undefined); setRecordDate(date); navigate('recordPayment') }} invite={() => invite()} clients={showWitnesses}
          review={openReview} open={openPayment} selected={screen === 'paymentDetails' ? payment?.id : undefined}
          pane={inShell && screen === 'paymentDetails' && detail(true)} closePane={() => navigate('myPayments')}
          certificateIssued={!certificates || certificates.length > 0} issueCertificate={issue} returnTo={returnTo} />}
        {offline && profile && screen === 'myPayments' && <p data-speech={t['out.connection']}>{t['out.connection']}</p>}
        {profile && screen === 'reviewMonth' && <ReviewMonth key={reviewing} t={t} locale={locale} profile={profile} links={links} month={reviewing}
          entries={owed.filter(entry => monthOf(entry.version.payment_date) === reviewing && turnOf(entry, user) === 'mine')}
          run={run} busy={busy} respond={(version, decision) => api().respond(version.id, version.hash, decision)}
          reload={id => api().payment(id)} correct={(id, version, values) => api().correct(id, version.hash, values)}
          settled={refreshHome} back={showPayments} review={openReview}
          next={monthsOf(owed, monthOf(today), user).find(({ id, waiting }) => id !== reviewing && waiting > 0)} />}
        {profile && screen === 'myWitnesses' && <Witnesses t={t} locale={locale} links={links} id={profile.user_id}
          openInvite={invite} run={run} busy={busy} leave={async id => {
            await api().leave(id)
            setLinks(current => current.map(link => link.id === id ? { ...link, status: 'inactive' } : link))
          }} />}
        {profile && screen === 'myCertificates' && !certificates && !stale && <MonthSkeleton t={t} />}
        {profile && screen === 'myCertificates' && certificates && <CertificateList t={t} locale={locale} certificates={certificates}
          busy={busy} run={run} issue={issue} revoke={async id => {
            await api().revokeCertificate(id)
            setCertificates(await api().certificates())
            setFeedback('certificate.revoked')
          }} />}
        {profile && screen === 'issueCertificate' && <IssueCertificate t={t} locale={locale} links={links} id={profile.user_id}
          today={todayIn(profile.time_zone)} busy={busy} run={run}
          prepare={selection => api().prepareCertificate(selection)}
          issue={(selection, snapshot) => api().issueCertificate(selection, snapshot)}
          done={showCertificates} />}
        {screen === 'inviteWitness' && <InviteForm key={inviteName} initialName={inviteName} t={t} run={run} busy={busy} invite={name => api().invite(name)} />}
        {profile && screen === 'recordPayment' && <PaymentForm t={t} profile={profile} links={links} payments={payments}
          run={action => run(action, true)} busy={busy || box.sending} initialDate={recordDate} offline={offline}
          draft={box.editing} key={profile.user_id + ':' + (box.editing?.key ?? 'new')}
          cancel={() => { box.edit(undefined); navigate('myPayments') }} save={record} />}
        {profile && !inShell && screen === 'paymentDetails' && detail(false)}
        {(screen === 'loading' || screen === 'unavailable') && (!error
          ? profile && entry === 'home' ? <MonthSkeleton t={t} /> : <Notice>{t.loading}</Notice>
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
        {(profile || screen === 'setupProfile') && screen !== 'accepted' && !inShell
          && (entry !== 'home' || local || screen === 'profile' || screen === 'setupProfile') && <footer className="core-footer">
          <Button secondary disabled={busy} onClick={signOut}>{t.signOut}</Button>
        </footer>}
        {!profile && entry === 'home' && <Link href="/v" className="page-link">{t.verifierTitle}</Link>}
      </>)}
  </>
}
