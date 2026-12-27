import { useState } from 'react'
import { catalogs, type Locale } from '../../i18n/catalogs'
import type { Currency } from '../../lib/api'
import type { Payer, Reading } from '../../lib/say/read'
import type { EntryDraft } from '../app/slots'
import { Button, ScreenTitle } from '../core-controls'
import { SentenceInput } from './input'
import { Review } from './review'
import styles from './say.module.css'

// Keep the transcript in this screen only. Returning to the form unmounts it.
export function SentenceEntry({ locale, timeZone, payers, currency, apply, cancel }: {
  locale: Locale
  timeZone: string
  payers: Payer[]
  currency: Currency
  apply: (draft: EntryDraft) => void
  cancel: () => void
}) {
  const t = catalogs[locale]
  const manualAmount = currency !== 'COP' && currency !== 'USD'
  const [review, setReview] = useState<{ reading: Reading; sentence: string }>()
  return (
    <div className={styles.entry}>
      {review ? (
        <Review {...review} currency={currency} locale={locale} timeZone={timeZone} payers={payers}
          manualAmount={manualAmount} apply={apply} reset={() => setReview(undefined)} />
      ) : (
        <div className="form-screen">
          <ScreenTitle>{t['say.sentence']}</ScreenTitle>
          <SentenceInput currency={currency} locale={locale} timeZone={timeZone} payers={payers}
            onRead={(reading, sentence) => setReview({ reading, sentence })} />
        </div>
      )}
      <Button secondary onClick={cancel}>{t['say.cancel']}</Button>
    </div>
  )
}
