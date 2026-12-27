'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Button, Field, interpolate, Notice } from '../../components/core-controls'
import { useDemoLocale } from '../../components/demo/use-locale'
import { Paper, Replies } from '../../components/live/paper'
import { Onward } from '../../components/onward'
import { sampleAmount } from '../../lib/demo/currency.mjs'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { LanguageSwitch } from '../../i18n/language-switch'
import { ThemeSwitch } from '../../theme/theme-switch'
import { createSeat } from '../../lib/live/seat'
import { encode } from '../../lib/verifier/vendor/uqr.mjs'
import './live.css'

function Invitation({ url }: { url: string }) {
  const { data, size } = encode(url, { border: 4, ecc: 'M' })
  const path = data.flatMap((row, y) =>
    row.map((filled, x) => filled ? `M${x} ${y}h1v1h-1z` : '')).join('')
  return <svg aria-hidden="true" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
    <path d={path} />
  </svg>
}

function useSeat(key: string) {
  const [seat] = useState(() => createSeat(key))
  const state = useSyncExternalStore(seat.subscribe, seat.snapshot, seat.snapshot)
  return [seat, state] as const
}

export default function LivePage() {
  const [locale, choose] = useDemoLocale()
  const t = catalogs[locale]
  const [display, setDisplay] = useState<Locale | undefined>(() => {
    if (typeof window === 'undefined') return
    const invitation = new URLSearchParams(location.hash.slice(1))
    try {
      const unit = invitation.has('join') ? invitation.get('currency') : sessionStorage.getItem('live.currency')
      return unit === 'USD' ? 'en' : unit === 'COP' ? 'es-CO' : undefined
    } catch { return undefined }
  })
  const currency = sampleAmount(0, display ?? locale).currency
  useEffect(() => {
    try {
      if (display) sessionStorage.setItem('live.currency', currency)
      else sessionStorage.removeItem('live.currency')
    } catch { /* Keep the currency in memory. */ }
  }, [display, currency])
  const [first, a] = useSeat('live.first')
  const [second, b] = useSeat('live.second')
  const started = useRef(false)
  const solo = !!b.room
  const busy = a.busy || b.busy
  const issue = a.issue ?? b.issue
  const complete = a.room?.total && (!solo || b.room?.total)
  const partner = a.room?.worker ? t['live.witness'] : t['live.worker']
  const url = a.code ? `${location.origin}/live#join=${a.code}&currency=${currency}` : ''

  useEffect(() => {
    if (started.current) return
    started.current = true
    const invitation = new URLSearchParams(location.hash.slice(1))
    const code = invitation.get('join')
    if (code && /^[A-F0-9]{12}$/.test(code)) {
      history.replaceState(null, '', location.pathname)
      first.reset()
      second.reset()
      void first.send('join', undefined, code)
    } else {
      first.restore()
      second.restore()
    }
  }, [first, second])

  async function start(both = false, reverse = false) {
    first.reset()
    second.reset()
    setDisplay(locale)
    await first.send(reverse ? 'reverse' : 'create')
    const code = first.snapshot().code
    if (both && code) await second.send('join', undefined, code)
  }

  const seats = [{ seat: first, state: a }, { seat: second, state: b }]
  const proof = seats.find(({ state }) => state.room?.worker) ?? seats[0]
  const lobby = !a.room && !b.room
  return <>
    <header className="site-header core-header live-header">
      <div className="wordmark"><Link href="/" prefetch={false}>{t.brand}</Link></div>
      <span className="prefs">
        <ThemeSwitch locale={locale} />
        <LanguageSwitch locale={locale} onChange={choose} />
      </span>
    </header>
    <main className="live">
      <div className="live-top">
        <span>{t['live.info']}</span>
        <details>
          <summary>{t['live.how']}</summary>
          <p>{t['live.rule']}</p>
        </details>
      </div>
      {issue && <Notice error>{`${issue === 'reconnecting' ? '↻' : '⚠'} ${t[`live.${issue}`]}`}</Notice>}
      {issue === 'offline' && <Button secondary onClick={a.issue ? first.retry : second.retry}>{t['live.retry']}</Button>}
      {busy && <Notice>{t['live.busy']}</Notice>}
      {lobby ? <div className="live-grid live-start">
        <section>
          <h1>{t['live.title']}</h1>
          <p>{t['live.intro']}</p>
          <div className="payment-actions">
            <Button disabled={busy} onClick={() => start()}>{t['live.create']}</Button>
            <Button disabled={busy} secondary onClick={() => start(true)}>{t['live.solo']}</Button>
          </div>
        </section>
        <form className="sheet" onSubmit={event => {
          event.preventDefault()
          const [code, unit] = String(new FormData(event.currentTarget).get('code')).toUpperCase().split('-')
          setDisplay(unit === 'USD' ? 'en' : unit === 'COP' ? 'es-CO' : locale)
          first.reset()
          second.reset()
          void first.send('join', undefined, code)
        }}>
          <Field label={t['live.code']} name="code" required autoComplete="off" maxLength={16} pattern="[A-Fa-f0-9]{12}(-[a-zA-Z]{3})?" />
          <Button type="submit" secondary disabled={busy}>{t['live.join']}</Button>
        </form>
      </div> : url && !solo ? <div className="live-grid live-pair">
        <section>
          <h1>{a.room?.worker ? t['live.worker'] : t['live.witness']}</h1>
          <p role="status">{interpolate(t['live.pending'], { name: partner })}</p>
          <p>{interpolate(t['live.scan'], { name: partner })}</p>
          <Button disabled={busy} secondary onClick={() => second.send('join', undefined, a.code)}>{t['live.solo']}</Button>
          <a className="page-link" href={url} target="_blank" rel="noreferrer">{t['live.tab']}</a>
        </section>
        <div className="sheet">
          <Invitation url={url} />
          <span>{t['live.pair']}</span>
          <strong className="amount">{a.code}-{currency}</strong>
        </div>
      </div> : <>
        <h1 className="live-title">{solo ? t['live.both'] : t['live.title']}</h1>
        <div className={`live-grid ${solo ? 'solo' : ''} ${complete ? 'complete' : ''}`}>
          {seats.map(({ seat, state }, i) => state.room?.joined &&
            <Paper display={display ?? locale} key={i} seat={seat} state={state} room={state.room} locale={locale} />)}
          {!!complete && <section className="live-end">
            <p role="status">{t['live.closed']}</p>
            <div>
              <Button onClick={() => start(solo, !a.room?.worker)}>{t['live.again']}</Button>
              <Button secondary onClick={() => start(solo, a.room?.worker)}>{t['live.switch']}</Button>
            </div>
            <a className="page-link" href="/demo">{t['live.tour']}</a>
          </section>}
          {proof.state.room && <Replies display={display ?? locale} room={proof.state.room} state={proof.state} locale={locale} />}
        </div>
      </>}
      {!complete && <a href="/demo" className="page-link">{t['live.demo']}</a>}
      <Onward t={t} href="/ask" label={t['one.askLink']}>{t['one.afterLive']}</Onward>
    </main>
  </>
}
