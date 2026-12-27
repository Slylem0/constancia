'use client'

import { words } from '../lib/speech/words'
import { useEffect, useEffectEvent, useState } from 'react'
import type { Locale } from '../i18n/catalogs'
import type { Api, WitnessLink } from '../lib/api'
import { current, discard, send, watchBook, type Draft } from '../lib/offline/book'
import { Button, interpolate, Notice, type Messages, type MessageKey } from './core-controls'
import { money, paymentDate } from './payment-values'
import './outbox.css'

export function useOutbox(owner: string, api: () => Api, refresh: () => void, expired: () => void) {
  const [snapshot, setSnapshot] = useState<{ owner: string; drafts: Draft[] }>()
  const rows = snapshot?.owner === owner ? snapshot.drafts : []
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<MessageKey>()
  const [warning, setWarning] = useState(false)
  const [editing, edit] = useState<Draft>()
  const [sent, setSent] = useState(false)

  const paused = Boolean(editing && !rows.some(row => row.key === editing.key && row.issue === 'out.unknown'))

  function fail(error: unknown) {
    if (error instanceof Error && error.message === 'out.session') expired()
    else setProblem('out.storage')
  }

  async function drain(manual = true) {
    if (!owner || !navigator.onLine || sending || paused) return
    setSending(true)
    try {
      const result = await send(owner, api(), manual)
      if (result.size) {
        setSent(true)
        refresh()
      }
    } catch (error) {
      fail(error)
    } finally {
      setSending(false)
    }
  }
  const automatic = useEffectEvent(() => void drain(false))
  const lost = useEffectEvent(expired)
  useEffect(() => {
    if (!owner) return
    let live = true
    async function read() {
      const book = await current()
      if (!live) return
      if (book?.owner !== owner) {
        lost()
        return
      }
      setSnapshot({ owner, drafts: book.drafts })
      if (!book.drafts.length) {
        setWarning(false)
        edit(undefined)
      } else setSent(false)
    }
    const changed = () => void read().catch(() => setProblem('out.storage'))
    const stop = watchBook(changed)
    changed()
    const online = () => {
      if (navigator.onLine) automatic()
    }
    const start = setTimeout(online)
    const timer = setInterval(online, 60000)
    window.addEventListener('online', online)
    return () => {
      live = false
      stop()
      clearTimeout(start)
      clearInterval(timer)
      window.removeEventListener('online', online)
    }
  }, [owner])

  function remove(key?: string) {
    void discard(owner, key)
      .then(() => edit(undefined))
      .catch(fail)
  }
  return { rows, sending, problem, warning, setWarning, editing, edit, paused, sent, drain, remove }
}

export function Outbox({
  box,
  t,
  locale,
  links,
  busy,
  offline,
  onEdit,
}: {
  box: ReturnType<typeof useOutbox>
  t: Messages
  locale: Locale
  links: WitnessLink[]
  busy: boolean
  offline: boolean
  onEdit: (draft: Draft) => void
}) {
  const disabled = busy || box.sending
  if (box.problem) return <Notice error>{t[box.problem]}</Notice>
  if (!box.rows.length) return box.sent ? <Notice>{t['out.sent']}</Notice> : null
  return (
    <section className="outbox form-screen no-print" aria-label={t['out.queue']}>
      {box.warning && <Notice error>{t['out.warn']}</Notice>}
      {box.rows.map((row) => (
        <article data-speech={interpolate(t['listen.draft'], {
          payer: links.find(link => link.id === row.link)?.display_name ?? t.inactiveLink,
          amount: words(locale).amount(row.values.amount_minor, row.values.currency),
          date: words(locale).date(row.values.date),
        })} className="total declared" key={row.key}>
          <Notice error={Boolean(row.issue)}>{t[row.issue ?? 'out.wait']}</Notice>
          {row.issue && row.issue !== 'out.unknown' && row.issue !== 'out.mismatch' && <p>{t['out.wait']}</p>}
          <strong>{links.find((link) => link.id === row.link)?.display_name ?? t.inactiveLink}</strong>
          <p>
            {money(row.values.amount_minor, row.values.currency, locale)} · {paymentDate(row.values.date, locale)}
          </p>
          <p>
            {t[row.values.method]} {row.values.reference}
          </p>
          {!box.warning && (
            <div className="core-footer">
              <Button secondary disabled={disabled} onClick={() => onEdit(row)}>
                {t['out.edit']}
              </Button>
              <Button secondary disabled={disabled} onClick={() => box.remove(row.key)}>
                {t['out.discard']}
              </Button>
            </div>
          )}
        </article>
      ))}
      <p data-speech={disabled || offline || box.paused ? t['out.auto'] : t['listen.send']}>{t['out.auto']}</p>
      <div className="core-footer">
        <Button disabled={disabled || offline || box.paused} onClick={() => void box.drain()}>
          {box.sending ? t.working : t['out.send']}
        </Button>
        {box.warning && (
          <>
            <Button secondary disabled={disabled} onClick={() => box.remove()}>
              {t['out.all']}
            </Button>
            <Button secondary onClick={() => box.setWarning(false)}>
              {t['out.stay']}
            </Button>
          </>
        )}
      </div>
    </section>
  )
}
