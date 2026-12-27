'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { useDemoLocale } from '../../components/demo/use-locale'
import { Onward } from '../../components/onward'
import { Arrival, Limits, Paper, Seal } from './paper'
import { LanguageSwitch } from '../../i18n/language-switch'
import { ThemeSwitch } from '../../theme/theme-switch'
import { encode, openFile, supported, type Keys, type Opened, type Proof } from '../../lib/proof/check'
import { inspect, matchesFile, read } from '../../lib/proof/summary'
import { expiryLabel } from '../../lib/proof/qr'
import { CertificateDetails } from '../../lib/verifier/certificate-details'
import { fingerprint, shortCode } from '../../lib/verifier/integrity'

type Checked = { result: Opened['result'] | 'busy'; file?: Proof; digest?: string }

async function prepare() {
  if (!navigator.onLine && navigator.serviceWorker.controller) {
    return Boolean(await caches.match('/check', { cacheName: 'check-v1' }))
  }
  await navigator.serviceWorker.register('/check-sw.js', { scope: '/check' })
  const registration = await navigator.serviceWorker.ready
  const channel = new MessageChannel()
  return new Promise<boolean>(resolve => {
    channel.port1.onmessage = event => resolve(event.data)
    registration.active?.postMessage('prepare', [channel.port2])
    setTimeout(() => resolve(false), 15000)
  })
}

function subscribe(update: () => void) {
  window.addEventListener('hashchange', update)
  return () => window.removeEventListener('hashchange', update)
}

export function Checker({ samples, keys }: { samples: Record<Locale, { file: Proof; fragment: string }>; keys: Keys }) {
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1), () => '')
  const [locale, setLocale] = useDemoLocale()
  const { file, fragment } = samples[locale]
  const [offline, setOffline] = useState<'waiting' | 'ready' | 'unavailable'>('waiting')
  const [available, setAvailable] = useState<boolean>()
  const t = catalogs[locale]

  useEffect(() => {
    document.documentElement.lang = locale
    document.title = t['check.title']
  }, [locale, t])

  useEffect(() => {
    void supported(keys.sample).then(setAvailable)
    void prepare().then(ok => setOffline(ok ? 'ready' : 'unavailable'), () => setOffline('unavailable'))
  }, [keys])

  return <>
    <header className="site-header core-header proof-header">
      <div className="wordmark"><Link href="/" prefetch={false}>{t.brand}</Link></div>
      <span className="prefs">
        <ThemeSwitch locale={locale} />
        <LanguageSwitch locale={locale} onChange={setLocale} />
      </span>
    </header>
    <Results key={hash} {...{ hash, locale, available, offline, file, fragment, keys }} />
  </>
}

// A new scan unmounts both results, including any file read still in flight.
function Results({ hash, locale, available, offline, file, fragment, keys }: {
  hash: string; locale: Locale; available?: boolean; offline: 'waiting' | 'ready' | 'unavailable'
  file: Proof; fragment: string; keys: Keys
}) {
  const t = catalogs[locale]
  const [checked, setChecked] = useState<Checked>()
  const request = useRef(0)
  const [scan, setScan] = useState<Checked['result']>('busy')
  useEffect(() => {
    if (!hash) return
    let active = true
    void inspect(hash, keys).then(result => { if (active) setScan(result) })
    return () => { active = false }
  }, [hash, keys])

  const qr = ['sample', 'issued', 'expired', 'clock'].includes(scan) ? read(hash) : undefined
  const paired = qr && checked?.file && checked.digest
    ? matchesFile(qr, checked.digest, checked.file.expiresAt) : undefined
  const problem = paired === false ? t['check.different']
    : hash && checked && scan !== 'busy' && checked.result !== 'busy' && !paired ? t['check.uncompared'] : undefined

  async function open(blob: Blob) {
    const id = ++request.current
    setChecked({ result: 'busy' })
    const opened = await openFile(blob, keys)
    const digest = opened.file && await fingerprint(encode(opened.file.content))
    if (request.current === id) setChecked({ ...opened, digest })
  }

  return (
    <main className="core proof-page">
      <h1>{t['check.title']}</h1>
      {available === false && <p role="alert" className="notice error">⚠ {t['check.unsupported']}</p>}
      {available && (hash
        ? <Arrival state={scan} data={scan === 'clock' ? undefined : qr} problem={problem} locale={locale} />
        : <Paper fragment={fragment} file={file} keys={keys} locale={locale} />)}
      <footer className="proof-bottom">
        <div>
          <p className="metadata" role="status">{offline === 'ready' ? '✓' : offline === 'waiting' ? '…' : '⚠'} {t[`check.${offline}`]}</p>
          <p>{t['check.onlineHint']}</p>
          <a className="page-link" href="/v">{t['check.online']}</a>
        </div>
        {available && <section>
          <h2>{t['check.full']}</h2>
          <p>{t['check.intro']}</p>
          <label className="action secondary" style={{ position: 'relative' }}>
            {t['check.file']}
            <input type="file" accept=".json" className="proof-file" onChange={event => {
              const blob = event.target.files?.[0]
              if (!blob) return
              event.target.value = ''
              void open(blob)
            }} />
          </label>
          {checked && <Seal state={problem ? 'invalid' : checked.result}>
            {problem && <strong>{problem}</strong>}
            {(!problem || !['sample', 'issued'].includes(checked.result)) && <strong>{checked.result === 'sample' ? t['check.fileMatch'] : t[`check.${checked.result}`]}</strong>}
            {paired && <p>{t['check.same']}</p>}
          </Seal>}
          {checked?.file && checked.result !== 'clock' && <section className="proof-content" aria-label={t['check.fileSays']}>
            <h3>{t['check.fileSays']}</h3>
            {checked.file.kid === 'sample' ? <p>{t['check.fiction']}</p> : <Limits locale={locale} />}
            <CertificateDetails certificate={checked.file.content} locale={locale} />
            <p>{t['check.expires']}: {expiryLabel(Date.parse(checked.file.expiresAt), locale)}</p>
            <p>{t['check.codeLabel']}: <code>{checked.digest && shortCode(checked.digest)}</code></p>
          </section>}
          <a className="page-link" download="constancia.json" href={'data:application/json;charset=utf-8,' + encodeURIComponent(encode(file))}>{t['check.download']}</a>
        </section>}
        <a className="page-link" href="/format">{t["format.link"]}</a>
      </footer>
      <Onward t={t} href="/demo" label={t['landing.demo']}>{t['one.afterCheck']}</Onward>
    </main>
  )
}
