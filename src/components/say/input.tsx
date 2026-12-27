'use client'

import { useRef, useState } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import type { Currency } from '../../lib/api'
import { readPayment, type Payer, type Reading } from '../../lib/say/read'
import { Button, Notice } from '../core-controls'
import { Speech } from './speech'
import styles from './say.module.css'

export function SentenceInput({
  locale,
  payers,
  timeZone,
  currency,
  onRead,
}: {
  locale: Locale
  payers: Payer[]
  timeZone?: string
  currency: Currency
  onRead: (reading: Reading, sentence: string) => void
}) {
  const t = catalogs[locale]
  const input = useRef<HTMLTextAreaElement>(null)
  const [error, setError] = useState(false)
  function fill(text: string) {
    const field = input.current!
    field.value = text
    field.focus()
    setError(text.length > 300)
  }
  function review() {
    const field = input.current!
    if (!field.value.trim() || field.value.length > 300) {
      field.focus()
      setError(true)
      return
    }
    const sentence = field.value
    const result = readPayment(sentence, payers, new Date(), timeZone, currency)
    field.value = ''
    onRead(result, sentence)
  }
  return (
    <div className={styles.stack}>
      <Speech locale={locale} accept={fill} />
      <label className="field">
        {t['say.type']}
        <textarea
          ref={input}
          rows={3}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error}
          onChange={() => setError(false)}
        />
      </label>
      {error && <Notice error>{t['say.empty']}</Notice>}
      <Button onClick={review}>{t['say.read']}</Button>
    </div>
  )
}
