'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { catalogs, type Locale } from '../i18n/catalogs'
import { letterClient } from '../lib/api/letter'
import { encode, type Proof } from '../lib/proof/check'
import { expiryLabel, QrCode } from '../lib/proof/qr'
import { displayAmount, displayDate } from '../lib/verifier/certificate'
import { CertificateDetails } from '../lib/verifier/certificate-details'
import { fingerprint, shortCode } from '../lib/verifier/integrity'
import { verifierMessages } from '../lib/verifier/messages'
import { confirmedTotals } from '../lib/verifier/totals'
import { Button, interpolate, Notice, type MessageKey } from './core-controls'

type SignedPaper = { file: Proof; fragment: string; code: string }

type ExportState = { session?: string; paper?: SignedPaper; refusal?: MessageKey }
const Session = createContext<{
  user?: string; copies: Record<string, ExportState>; create: (id: string) => void
  valid: (session: string) => Promise<boolean>
} | null>(null)

// Amplify's getSession can reuse a JWT and getUser drops the session ID, so ask the server through
// the client's own transport: a cookie on the same host, a header when the backend is on another.
// Only the non-secret ID survives this read. undefined means no reliable answer.
async function identity(user?: string): Promise<string | null | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const body = await Promise.race([
      letterClient().auth.$fetch('/get-session?disableCookieCache=true'),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), 5000) }),
    ]) as { user?: { id?: string }; session?: { id?: string } } | null
    return body?.user?.id === user && typeof body?.session?.id === 'string' ? body.session.id : null
  } catch (error) {
    const status = (error as { status?: number }).status
    return status === 401 || status === 403 ? null : undefined
  } finally { clearTimeout(timer) }
}

export function ProofSession({ user, children }: { user?: string; children: ReactNode }) {
  const [copies, setCopies] = useState<Record<string, ExportState>>({})
  const active = useRef<string | null>(null)

  const valid = useCallback(async (session: string) => {
    const current = await identity(user)
    if (active.current !== session) return false
    if (current === undefined || current === session) return true
    active.current = null
    setCopies({})
    return false
  }, [user])

  useEffect(() => {
    function check() {
      if (active.current && !document.hidden) void valid(active.current)
    }
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [valid])

  async function create(id: string) {
    if (!user) return
    const pending = {}
    setCopies(all => ({ ...all, [id]: pending }))
    const session = await identity(user)
    if (session !== undefined && active.current && active.current !== session) {
      setCopies({ [id]: pending })
    }
    if (session !== undefined) active.current = session
    const answer = session ? await sign(id, user) : 'proof.failed'
    const current = session && await identity(user)
    const changed = current !== undefined && current !== session
    if (changed && active.current === session) active.current = null
    const result: ExportState = !current || changed ? { refusal: 'proof.failed' }
      : typeof answer === 'string' ? { refusal: answer } : { session: current, paper: answer }
    setCopies(all => all[id] !== pending ? all : { ...changed ? {} : all, [id]: result })
  }
  return <Session.Provider value={{ user, copies, create, valid }}>{children}</Session.Provider>
}

let asked: Promise<boolean> | undefined
/** One question per page load. No key on the server, or no answer, means the feature is not shown. */
function available() {
  asked ??= fetch('/api/proof', { cache: 'no-store' }).then(async response =>
    response.ok && (await response.json()).enabled === true).catch(() => {
    asked = undefined
    return false
  })
  return asked
}

const refusals: Record<number, MessageKey> = {
  404: 'proof.inactive', 409: 'proof.inactive', 422: 'proof.unsupported', 429: 'proof.limit',
}

async function sign(id: string, user: string): Promise<SignedPaper | MessageKey> {
  try {
    const { data } = await letterClient().auth.getSession()
    if (data?.session?.user.id !== user) return 'proof.failed'
    const response = await fetch('/api/proof', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(20_000),
      headers: { authorization: `Bearer ${data?.session?.access_token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ certificate_id: id, consent: true }),
    })
    if (!response.ok) return refusals[response.status] ?? 'proof.failed'
    const paper = await response.json() as Omit<SignedPaper, 'code'>
    const code = shortCode(await fingerprint(encode(paper.file.content)))
    return { ...paper, code }
  } catch {
    return 'proof.failed'
  }
}

// The printed page is its own document, so nothing else on the screen can end up on the paper.
const printStyle = `body{font:10pt/1.4 sans-serif;color:#000;background:#fff;overflow-wrap:anywhere}
h1{font-size:16pt}h2,h3,caption{font-size:11pt;font-weight:700;text-align:start}
dl{display:grid;grid-template-columns:repeat(2,1fr);gap:2mm}dd{margin:0;font-weight:700}
table{width:100%;border-collapse:collapse}th,td{border-top:1px solid #999;padding:1mm;text-align:start}
.verifier-owner{font-size:14pt;font-weight:700}.proof-stamp{break-inside:avoid;border-top:2px solid #000}
.proof-stamp svg{width:var(--qr-print);height:var(--qr-print)}code{font-weight:700}`

function printPaper(sheet: HTMLElement, language: Locale, title: string) {
  const frame = document.createElement('iframe')
  frame.title = title
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0'
  document.body.append(frame)
  const page = frame.contentDocument
  const target = frame.contentWindow
  if (!page || !target) { frame.remove(); return }
  page.title = title
  page.documentElement.lang = language
  const style = page.createElement('style')
  style.textContent = printStyle
  page.head.append(style)
  page.body.append(page.importNode(sheet, true))
  target.addEventListener('afterprint', () => frame.remove(), { once: true })
  target.print()
}

function save(file: Proof) {
  const url = URL.createObjectURL(new Blob([encode(file)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'constancia.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ProofExport({ id, locale, expires }: { id: string; locale: Locale; expires: string }) {
  const [enabled, setEnabled] = useState(false)
  const session = useContext(Session)
  const last = session?.copies[id]
  const { paper, refusal } = last ?? {}
  const busy = Boolean(last && !paper && !refusal)
  const [opened, setOpened] = useState(Boolean(paper || busy))
  const [agreed, setAgreed] = useState(busy)
  const restored = useRef(paper)
  const sheet = useRef<HTMLElement>(null)
  const t = catalogs[locale]
  // Consent covers one export. When its paper is withdrawn, ask again.
  const [shown, setShown] = useState(paper)
  if (paper !== shown) {
    setShown(paper)
    if (!paper) setAgreed(false)
  }

  useEffect(() => {
    let active = true
    void available().then(yes => { if (active) setEnabled(yes) })
    return () => { active = false }
  }, [])
  useEffect(() => { if (paper && paper !== restored.current) sheet.current?.focus() }, [paper])

  if (!enabled || !session?.user) return null
  if (!opened) return <Button secondary className="no-print" onClick={() => setOpened(true)}>{t['proof.open']}</Button>

  function close() {
    setOpened(false)
    setAgreed(false)
  }

  return <section className="certificate-sheet no-print" aria-label={t['proof.title']}>
    <h3>{t['proof.title']}</h3>
    {!paper ? <form onSubmit={event => { event.preventDefault(); if (agreed && !busy) session.create(id) }}>
      <p>{t['proof.about']}</p>
      <p><strong>{interpolate(t['proof.warning'], { date: displayDate(expires, locale) })}</strong></p>
      <label className="check">
        <input type="checkbox" checked={agreed} disabled={busy} onChange={event => setAgreed(event.target.checked)} />
        <span>{t['proof.agree']}</span>
      </label>
      {refusal && <Notice error>{t[refusal]}</Notice>}
      <div className="certificate-actions">
        <Button type="submit" disabled={!agreed || busy}>{busy ? t.working : t['proof.create']}</Button>
        <Button secondary disabled={busy} onClick={close}>{t.cancel}</Button>
      </div>
    </form> : <>
      <div className="certificate-actions">
        <Button onClick={async () => { if (last?.session && await session.valid(last.session) && sheet.current) printPaper(sheet.current, locale, t['proof.title']) }}>{t['proof.print']}</Button>
        <Button secondary onClick={async () => { if (last?.session && await session.valid(last.session) && sheet.current) save(paper.file) }}>{t['proof.save']}</Button>
      </div>
      <p>{t['proof.saveHint']}</p>
      <SignedSheet paper={paper} locale={locale} sheet={sheet} />
    </>}
  </section>
}

function SignedSheet({ paper: { file, fragment, code }, locale, sheet }: {
  paper: SignedPaper; locale: Locale; sheet: React.RefObject<HTMLElement | null>
}) {
  const t = catalogs[locale]
  const message = verifierMessages(locale)
  const { amounts, count } = confirmedTotals(file.content.months)
  const address = `${window.location.origin}/check`
  return <article ref={sheet} tabIndex={-1} lang={locale}>
    <h1>{message('title')}</h1>
    <CertificateDetails certificate={file.content} locale={locale} />
    <div className="proof-stamp">
      <dl>
        <div><dt>{t['check.confirmed']}</dt><dd>{new Intl.NumberFormat(locale).format(count)}</dd></div>
        <div><dt>{message('totals')}</dt>{[...amounts].map(([currency, value]) =>
          <dd key={currency}>{displayAmount(value.toString(), currency, locale)}</dd>)}</div>
        <div><dt>{t['check.expires']}</dt><dd>{expiryLabel(Date.parse(file.expiresAt), locale)}</dd></div>
        <div><dt>{t['check.codeLabel']}</dt><dd><code>{code}</code></dd></div>
      </dl>
      <div style={{ maxWidth: '18rem' }}><QrCode url={`${address}#${fragment}`} label={t['proof.qr']} /></div>
      <p>{interpolate(t['proof.scan'], { address })}</p>
      <p>{t['check.limits']}</p>
    </div>
  </article>
}
