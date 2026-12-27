import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { type Keys, type Proof, type Result } from '../../lib/proof/check'
import { expiryLabel, QrCode } from '../../lib/proof/qr'
import { inspect, pack, read, summaryOf, visitorSign } from '../../lib/proof/summary'
import { displayAmount, displayDate } from '../../lib/verifier/certificate'
import { canonicalize, fingerprint, shortCode } from '../../lib/verifier/integrity'

type Props = { locale: Locale; keys: Keys; fragment: string }

export function Seal({ state, children }: { state: Result | 'busy'; children: ReactNode }) {
  const whole = state === 'sample' || state === 'issued'
  const pending = state === 'busy'
  return <div role="status" aria-atomic="true" className={'proof-seal ' + (whole ? 'whole' : pending ? 'pending' : 'broken')}>
    <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round">
      {whole ? <>
        <circle cx="32" cy="32" r="28" /><circle cx="32" cy="32" r="22" strokeDasharray="2 3" />
        <path d="M18 32l10 10 18-21" strokeWidth="5" />
      </> : pending ? <circle cx="32" cy="32" r="24" strokeDasharray="3 4" /> : <>
        <path d="M31 4A27 27 0 0 0 22 56L30 37 17 31 29 20 22 15Z" />
        <path d="M41 8A27 27 0 0 1 32 60L40 35 29 30 41 19 34 14Z" />
      </>}
    </svg>
    <div>{children}</div>
  </div>
}

function QR({ url, label }: { url: string; label: string }) {
  return <a className="paper-qr" href={url} aria-label={label}><QrCode url={url} /></a>
}

/** What no offline check can know, next to every real result. */
export function Limits({ locale }: { locale: Locale }) {
  const t = catalogs[locale]
  return <>
    <p>{t['check.limits']}</p>
    <a href="/v" className="page-link">{t['check.online']}</a>
  </>
}

export function Arrival({ locale, state, data, problem }: {
  locale: Locale; state: Result | 'busy'; data?: ReturnType<typeof read>; problem?: string
}) {
  const t = catalogs[locale]
  const message = state === 'invalid' ? 'badQR' : state === 'issued' ? 'matchQR' : state
  return <section className="proof-grid arrival">
    <div className="arrival-lead">
      <Seal state={problem ? 'invalid' : state}>
        {problem && <strong>{problem}</strong>}
        {(!problem || !['sample', 'issued'].includes(state)) && <strong>{t[`check.${message}`]}</strong>}
      </Seal>
      {data && <>
        <h2>{t['check.compare']}</h2>
        <p>{t['check.scope']}</p>
        {data.kid !== 0 && <>
          <p><strong>{t['check.names']}</strong></p>
          <Limits locale={locale} />
        </>}
      </>}
      <a href="/check" className="page-link">{t['check.againSample']}</a>
    </div>
    {data && <article className="cs-cert-sheet paper figures">
      <h3><bdi>{data.name}</bdi></h3>
      {data.kid === 0 && <b>{t['check.fiction']}</b>}
      {Object.entries(data.totals).map(([code, value]) =>
        <strong key={code}>{code === 'COP' && locale === 'es-CO' && 'COP '}{displayAmount(value, code, locale)}</strong>)}
      <div>{t['check.confirmed']} <b>{new Intl.NumberFormat(locale).format(data.count)}</b></div>
      <div>{t['check.period']}<b>{displayDate(data.from, locale)} – {displayDate(data.to, locale)}</b></div>
      <div>{t['check.expires']}<b>{expiryLabel(data.expiry, locale)}</b></div>
      <div>{t['check.code']}<code>{shortCode(data.digest)}</code></div>
    </article>}
  </section>
}

type Outcome = { state: Result | 'busy'; fragment?: string; own?: boolean; failure?: boolean }

export function Paper({ locale, file, fragment, keys }: Props & { file: Proof }) {
  const t = catalogs[locale]
  const signed = read(fragment)
  const [currency] = Object.keys(signed.totals)
  const original = { date: signed.from, count: String(signed.count), amount: String(BigInt(signed.totals[currency]) / 100n) }
  const [edits, setEdits] = useState<Partial<typeof original>>({})
  const fields = { ...original, ...edits }
  const [result, setResult] = useState<Outcome>({ state: 'busy', fragment })
  const sequence = useRef(0)
  const names = ['date', 'count', 'amount'] as const
  const changes = names.filter(name => fields[name] !== original[name])
  const format = (name: keyof typeof fields, value: string) =>
    name === 'amount' && value ? new Intl.NumberFormat(locale).format(Number(value)) : value

  async function check(next: typeof fields, own = false) {
    const id = ++sequence.current
    setEdits(Object.fromEntries(names.filter(name => next[name] !== original[name]).map(name => [name, next[name]])))
    setResult({ state: 'busy' })
    try {
      if (!next.amount || !next.count || !next.date || next.date > signed.to) throw Error()
      const copy = structuredClone(file)
      copy.content.from_date = next.date
      copy.content.months[0].confirmed_count = next.count
      copy.content.months[0].totals_minor[currency] = next.amount + '00'
      const digest = await fingerprint(canonicalize(copy.content))
      const summary = summaryOf(copy, digest, 0)
      const value = own ? (await visitorSign(summary)).fragment : pack(summary, signed.signature)
      const state = await inspect(value, keys)
      if (sequence.current === id) setResult({ state, fragment: value, own })
    } catch {
      if (sequence.current === id) setResult({ state: 'invalid', failure: own })
    }
  }

  // A language switch loads a different signed sample. Recheck any edits against that sample.
  const recheck = useEffectEvent(() => { void check(fields) })
  useEffect(() => {
    let active = true
    void inspect(fragment, keys).then(state => {
      if (!active) return
      if (state === 'sample') recheck()
      else setResult({ state, fragment })
    })
    return () => { active = false }
  }, [fragment, keys])

  const message = result.state !== 'invalid' ? result.state : result.failure ? 'failure'
    : !result.fragment ? 'incomplete' : result.own ? 'foreign' : 'mismatch'
  return <>
    <h2>{t['check.challenge']}</h2>
    <p className="proof-hint">{t['check.hint']}</p>
    <section className="proof-grid" aria-label={t['check.bench']}>
      <article className="cs-cert-sheet paper">
        <span className="cs-perf" />
        <div className="paper-head">
          <div>
            <span className="cs-brand">{t.brand}</span>
            <h3>{file.content.worker_name}</h3>
            <b>{t['check.fiction']}</b>
          </div>
          {result.fragment ? <QR url={location.origin + '/check#' + result.fragment} label={t['check.scan']} />
            : <span className="paper-qr" />}
        </div>
        {names.map(name => <div className={'cs-row line-' + name} key={name}>
          <label htmlFor={'edit-' + name}>{t[`check.${name}`]}</label>
          <div>
            <input id={'edit-' + name} type={name === 'date' ? 'date' : 'text'}
              className={fields[name].length > 7 ? 'long-value' : undefined}
              inputMode={name === 'date' ? undefined : 'numeric'} max={name === 'date' ? signed.to : undefined}
              value={format(name, fields[name])} aria-invalid={changes.includes(name)}
              aria-describedby={changes.includes(name) ? 'signed-' + name : undefined}
              onFocus={event => { if (name !== 'date') event.target.select() }}
              onChange={event => {
                const value = event.target.value
                const digits = value.replace(/[.,]/g, '')
                if (name !== 'date' && !/^[0-9]{0,12}$/.test(digits)) return
                void check({ ...fields, [name]: name === 'date' ? value : digits && String(Number(digits)) })
              }} />
            {changes.includes(name) && <small id={'signed-' + name}>{t['check.signed']} <del>{format(name, original[name])}</del></small>}
          </div>
        </div>)}
        <div className="cs-row end"><span>{t['check.end']}</span><b>{displayDate(signed.to, locale)}</b></div>
        <div className="cs-row expiry"><span>{t['check.expires']}</span><b>{expiryLabel(signed.expiry, locale)}</b></div>
        {result.fragment && <code>{shortCode(read(result.fragment).digest)}</code>}
      </article>
      <aside>
        <Seal state={result.state}>
          <strong>{t[`check.${message}`]}</strong>
          {changes.length > 0 && <div>{t['check.changed']} — {changes.map(name => t[`check.${name}`]).join(', ')}</div>}
        </Seal>
        <button className="action" onClick={() => void check(fields, true)}>{t['check.own']}</button>
        <div className="paper-actions">
          <button className="lang" onClick={() => void check(original)}>{changes.length || result.own ? t['check.reset'] : t['check.load']}</button>
          <button className="lang" onClick={() => void check(fields)}>{t['check.again']}</button>
        </div>
        <p>{t['check.scanHint']}</p>
        <button className="action secondary" onClick={() => window.print()}>{t['check.print']}</button>
      </aside>
    </section>
  </>
}
