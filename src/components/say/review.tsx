import { useState, type ReactNode } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import type { EntryDraft } from '../app/slots'
import type { Payer, Reading } from '../../lib/say/read'
import { Button, ScreenTitle } from '../core-controls'
import type { Currency } from '../../lib/api'
import { amountMinor, methods, money, todayIn } from '../payment-values'
import styles from './say.module.css'

const keys = ['payer', 'amount', 'date', 'method'] as const
type Key = (typeof keys)[number]
type Props = {
  locale: Locale
  sentence: string
  reading: Reading
  payers: Payer[]
  reset: () => void
  timeZone?: string
  currency: Currency
  manualAmount?: boolean
  apply?: (draft: EntryDraft) => void
}

export function Review({ locale, sentence, reading, payers, reset, timeZone, manualAmount, currency, apply }: Props) {
  const t = catalogs[locale]
  const [values, setValues] = useState<Record<Key, string>>({
    payer: reading.payer?.value ?? '',
    amount: String(reading.amount?.value ?? ''),
    date: reading.date?.value ?? '',
    method: reading.method?.value ?? '',
  })
  const [editing, setEditing] = useState<Key>()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const labels = {
    payer: t['say.person'],
    amount: currency === 'USD' ? t['say.usd'] : t['say.cop'],
    date: t.date,
    method: t.method,
  }
  const method = methods.find((m) => m === values.method)
  const minor = amountMinor(values.amount, currency)
  const meanings = {
    amount: minor ? money(minor, currency, locale) : '',
    date: values.date
      ? new Intl.DateTimeFormat(locale, {
          timeZone: 'UTC',
          dateStyle: 'full',
        }).format(new Date(values.date + 'T00:00Z'))
      : '',
    method: method === 'wallet' || method === 'transfer' ? t[`say.${method}`] : method ? t[method] : '',
    payer: payers.find((p) => p.id === values.payer)?.name ?? '',
  }
  manualAmount ||= !!apply && reading.currencyMismatch
  const fields = keys.filter(key => !manualAmount || key !== 'amount')
  const complete = fields.every((k) => meanings[k])
  function close(key: Key) {
    setError('')
    setEditing(undefined)
    requestAnimationFrame(() => document.getElementById('say-' + key)?.focus())
  }
  function detail(key: Key, punctuation = '') {
    const source = reading[key]?.source
    const meaning = meanings[key]
    if (editing !== key)
      return (
        <button
          type="button"
          id={'say-' + key}
          key={key}
          className={meaning ? styles.mark : styles.blank}
          aria-describedby={'say-edit-' + key}
          onClick={() => {
            setEditing(key)
            setDraft(values[key])
            setError('')
          }}
        >
          <span>
            {source || meaning || t[`say.${key}`]}
            {punctuation}
          </span>
          {source && <small>{meaning}</small>}
          <i hidden id={'say-edit-' + key}>
            {[t['say.edit'], labels[key]].join(' ')}
          </i>
        </button>
      )
    const props = {
      autoFocus: true,
      value: draft,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setDraft(event.target.value)
        setError('')
      },
    }
    const today = todayIn(timeZone ?? 'America/Bogota')
    return (
      <form
        key={key}
        className={styles.editor}
        noValidate
        onKeyDown={(e) => {
          if (e.key === 'Escape') close(key)
        }}
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft) return setError(t[`say.${key}`])
          if (key === 'amount' && !amountMinor(draft, currency)) return setError(currency === 'USD' ? t['say.usdRange'] : t['say.range'])
          if (key === 'date' && (draft > today || draft.length !== 10)) return setError(timeZone ? t.invalidDate : t['say.limit'])
          setValues({ ...values, [key]: draft })
          close(key)
        }}
      >
        <label className="field">
          {labels[key]}
          {key === 'amount' ? (
            <input inputMode={currency === 'USD' ? 'decimal' : 'numeric'} {...props} />
          ) : key === 'date' ? (
            <input type="date" max={today} {...props} />
          ) : (
            <select {...props}>
              <option value="">{t[`say.${key}`]}</option>
              {key === 'payer'
                ? payers.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name}
                    </option>
                  ))
                : methods.map((m) => (
                    <option value={m} key={m}>
                      {t[m]}
                    </option>
                  ))}
            </select>
          )}
        </label>
        {error && <span role="alert">{error}</span>}
        <Button type="submit">{t['say.done']}</Button>
        <Button secondary onClick={() => close(key)}>
          {t['say.cancel']}
        </Button>
      </form>
    )
  }

  // Source spans remain anchored to the original sentence after a correction.
  const parts: ReactNode[] = []
  const spans = fields
    .flatMap((key) => {
      const source = reading[key]?.source
      return source ? [{ key, start: sentence.indexOf(source), length: source.length }] : []
    })
    .sort((a, b) => a.start - b.start)
  let cursor = 0
  const placed = new Set<Key>()
  for (const { key, start, length } of spans) {
    if (start < cursor) continue
    const punctuation = sentence.slice(start + length).match(/^[.,!?]+/)?.[0] ?? ''
    parts.push(sentence.slice(cursor, start), detail(key, punctuation))
    cursor = start + length + punctuation.length
    placed.add(key)
  }
  parts.push(sentence.slice(cursor))
  if (!reading.reason) for (const key of fields) if (!placed.has(key)) parts.push(' ', detail(key))

  return (
    <div className={styles.columns}>
      <section className={styles.stack}>
        <ScreenTitle>{t['say.review']}</ScreenTitle>
        {!reading.reason && <p>{t['say.guide']}</p>}
        <div className={styles.sentence}>{parts}</div>
        <p>{t['say.private']}</p>
        {reading.currencyMismatch ? <p>{t['say.currencyMismatch']}</p> : manualAmount && <p>{t['say.manualAmount']}</p>}
      </section>
      <div className={styles.stack}>
        <div aria-live="polite">
          {reading.reason ? (
            <div className={styles.note}>
              <strong>
                <span aria-hidden="true">ⓘ </span>
                {t[`say.${reading.reason}`]}
              </strong>
              <p>{t['say.againHint']}</p>
            </div>
          ) : complete ? (
            <article className="receipt featured">
              <span className="receipt-status">
                <span aria-hidden="true">✎</span>
                {t['say.draft']}
              </span>
              {minor && <strong className="amount">{meanings.amount}</strong>}
              <b>{meanings.payer}</b>
              <time dateTime={values.date}>{meanings.date}</time>
              <span>{meanings.method}</span>
            </article>
          ) : (
            <div className={styles.note}>
              <strong>
                <span aria-hidden="true">✎ </span>
                {t['say.pending']}
              </strong>
              <p>{t['say.hint']}</p>
            </div>
          )}
        </div>
        {apply && complete && method && !reading.reason && !editing && (
          <Button onClick={() => apply({
            link: values.payer, amount_minor: minor ?? undefined, date: values.date, method,
          })}>
            {t['say.apply']}
          </Button>
        )}
        <Button secondary onClick={reset}>
          {t['say.again']}
        </Button>
      </div>
    </div>
  )
}
