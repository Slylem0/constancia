'use client'

import { useState } from 'react'
import { catalogs, type Locale } from '../i18n/catalogs'
import { findLetter, letterClient, readLetterCertificate, requestLetter } from '../lib/api/letter'
import { letterText, template } from '../lib/letter/render'
import { certificateStatus, purposes, type Letter, type LetterAction, type LetterInput, type Purpose } from '../lib/letter/types'
import { displayDate } from '../lib/verifier/certificate'
import { Button, interpolate, Notice } from './core-controls'

type Preview = Pick<Letter, 'final_text' | 'reviewed_at' | 'notice'> & { id?: string }

function printLetter(text: string, language: Locale, title: string) {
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
  const letter = page.createElement('main')
  letter.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;font:12pt/1.5 serif'
  letter.textContent = text
  page.body.append(letter)
  target.addEventListener('afterprint', () => frame.remove(), { once: true })
  target.print()
}

export function LetterPanel({ id, locale, inactive = false }: { id: string; locale: Locale; inactive?: boolean }) {
  const [opened, setOpened] = useState(false)
  const [language, setLanguage] = useState<Locale>(locale)
  const [purpose, setPurpose] = useState<Purpose>('rent')
  const [preview, setPreview] = useState<Preview>()
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [notice, setNotice] = useState('')
  const t = catalogs[language]
  const ui = catalogs[locale]
  const input: LetterInput = { constancia_id: id, language, purpose }

  async function active(allowView = false) {
    const snapshot = await readLetterCertificate(letterClient(), id)
    if (!snapshot) {
      setBlocked(true)
      setNotice(t['letter.notFound'])
      return null
    }
    const status = certificateStatus(snapshot)
    if (status !== 'active' || !snapshot.content) {
      setBlocked(true)
      if ((status === 'expired' || status === 'revoked') && (allowView || preview)) {
        const stored = preview ?? await findLetter(letterClient(), input)
        if (stored) {
          setPreview(stored)
          const date = displayDate(status === 'expired' ? snapshot.expires_at : snapshot.revoked_at!, language)
          setNotice(interpolate(t[`letter.${status}`], { date }))
          return null
        }
      }
      setPreview(undefined)
      setNotice(t['letter.inactive'])
      return null
    }
    return snapshot
  }

  async function run(task: () => Promise<void>) {
    setBusy(true)
    setNotice('')
    try {
      await task()
    } catch (error) {
      const key = error instanceof Error ? error.message : ''
      if (key === 'letter.inactive' || key === 'letter.notFound') {
        setBlocked(true)
        setNotice(t[key])
      } else if (key === 'letter.rowLimit') {
        setNotice(t[key])
      } else {
        setNotice(t['requestFailed'])
      }
    } finally {
      setBusy(false)
    }
  }

  function generate(action: LetterAction) {
    void run(async () => {
      setPreview(undefined)
      if (inactive) { await active(true); return }
      const stored = await requestLetter(input, action).catch(async error => {
        if (error instanceof Error && error.message === 'letter.inactive' && action === 'open') {
          await active(true)
          return undefined
        }
        throw error
      })
      if (stored === undefined) return
      if (stored) {
        setPreview(stored)
        setBlocked(false)
        if (stored.notice) {
          const message = stored.notice === 'standard' ? 'letter.standardLabel' : `letter.${stored.notice}` as const
          setNotice(t[message])
        }
        return
      }
      const snapshot = await active()
      if (!snapshot?.content) return
      setPreview({ final_text: letterText(JSON.parse(snapshot.content), snapshot.digest, language, template(language), 'template'),
        reviewed_at: null, notice: null })
      setBlocked(false)
      setNotice(t['letter.local'])
    })
  }

  function review() {
    if (!preview) return
    void run(async () => {
      if (!await active()) return
      let reviewed_at: string
      if (preview.id) {
        const { data, error } = await letterClient().rpc('review_letter', { id: preview.id })
        if (error?.code === 'PT409') throw new Error('letter.inactive')
        if (error?.code === 'PT404') throw new Error('letter.notFound')
        if (error || typeof data !== 'string') throw new Error('requestFailed')
        reviewed_at = data
      } else {
        reviewed_at = new Date().toISOString()
      }
      setPreview({ ...preview, reviewed_at })
    })
  }

  function exportLetter(action: 'copy' | 'share' | 'print') {
    if (!preview?.reviewed_at || blocked) return
    void run(async () => {
      if (!await active()) return
      if (action === 'print') {
        printLetter(preview.final_text, language, t['letter.print'])
        return
      }
      if (action === 'share' && navigator.share) {
        try {
          await navigator.share({ text: preview.final_text })
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
        }
      }
      await navigator.clipboard.writeText(preview.final_text)
      setNotice(t.copied)
    })
  }

  function reset() {
    setPreview(undefined)
    setNotice('')
    setBlocked(false)
  }

  if (!opened) return <Button secondary onClick={() => setOpened(true)}>
    {ui[inactive ? 'letter.view' : 'letter.open']}
  </Button>

  const canExport = !!preview?.reviewed_at && !blocked && !busy
  return <section className="certificate-sheet no-print" lang={language} aria-label={t['letter.open']}>
    <form onSubmit={event => { event.preventDefault(); generate('open') }}>
      <label className="field">{t['letter.language']}
        <select value={language} disabled={busy} onChange={event => { setLanguage(event.target.value as Locale); reset() }}>
          {(Object.keys(catalogs) as Locale[]).map(option => <option key={option} value={option} lang={option}>
            {catalogs[option]['certificate.languageName']}
          </option>)}
        </select>
      </label>
      <label className="field">{t['letter.purpose']}
        <select value={purpose} disabled={busy} onChange={event => { setPurpose(event.target.value as Purpose); reset() }}>
          {purposes.map(option => <option key={option} value={option}>{t[`letter.${option}`]}</option>)}
        </select>
      </label>
      <div className="certificate-actions">
        <Button type="submit" disabled={busy}>{busy ? t.working : t[inactive ? 'letter.view' : 'letter.open']}</Button>
        <Button secondary disabled={busy} onClick={() => { setOpened(false); reset() }}>{t.cancel}</Button>
      </div>
    </form>
    {notice && <Notice>{notice}</Notice>}
    {preview && <>
      {!preview.reviewed_at && !blocked && <strong>{t['letter.draft']}</strong>}
      <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{preview.final_text}</div>
      <div className="certificate-actions">
        {!preview.reviewed_at && !blocked && <Button disabled={busy} onClick={review}>{t['letter.review']}</Button>}
        {(['copy', 'share', 'print'] as const).map(action => <Button key={action} secondary disabled={!canExport}
          onClick={() => exportLetter(action)}>{t[`letter.${action}`]}</Button>)}
        {!blocked && <>
          <Button secondary disabled={busy} onClick={() => generate('regenerate')}>{t['letter.again']}</Button>
          <Button secondary disabled={busy} onClick={() => generate('standard')}>{t['letter.standard']}</Button>
        </>}
      </div>
    </>}
  </section>
}
