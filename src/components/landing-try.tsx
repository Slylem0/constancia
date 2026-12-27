import type { ReactNode } from 'react'
import type { Locale } from '../i18n/catalogs'
import { written } from './ask/dates'
import { interpolate, type Messages } from './core-controls'
import styles from './landing-try.module.css'
import { sampleMoney } from './payment-values'

// Spec 023: one payment, from the sentence to the certificate. The amounts are the two that `/live` offers.
const before = 4500000
const now = 5000000
const period = { from: '2026-06-01', to: '2026-11-30' }
// The totals of the signed sample on `/check` and of the same paper after someone edits it.
const signed = 30000000
const edited = 90000000

function Step({ title, body, href, link, children }: {
  title: string; body: string; href: string; link: string; children?: ReactNode
}) {
  return <div className={styles.text}>
    <h3>{title}</h3>
    <p>{body}</p>
    {children}
    <a className="page-link" href={href}>{link}</a>
  </div>
}

export function LandingTry({ t, locale }: { t: Messages; locale: Locale }) {
  const amount = (minor: number) => sampleMoney(minor, locale)
  const values = { before: amount(before), now: amount(now) }
  return <section className={styles.try} aria-labelledby="one-title">
    <h2 id="one-title">{t['one.title']}</h2>
    <p className={styles.trial}>{t['one.trial']}</p>

    <div className={styles.say}>
      <p className={styles.said}>{t['one.said'].split('|').map((part, i) =>
        i % 2 ? <span key={i}>{part}</span> : part)}</p>
      <Step title={t['one.say']} body={t['one.sayBody']} href="/say" link={t['one.sayLink']} />
    </div>

    <div className={styles.live}>
      <div className={styles.text}>
        <h3>{t['one.live']}</h3>
        <p>{interpolate(t['one.liveBody'], values)}</p>
        <a className="action" href="/live">{t['one.liveLink']}</a>
        <p className={styles.fine}>{t['one.liveSolo']}</p>
      </div>
      <div className={styles.phones}>
        <div className={styles.phone}>
          <span>{t['one.left']}</span>
          <div className={styles.torn}>
            <span>{t['one.old']}</span>
            <del>{values.before}</del>
            <strong><span aria-hidden="true">× </span>{interpolate(t['live.seal'], { amount: values.before })}</strong>
          </div>
        </div>
        <div className={styles.phone}>
          <span>{t['one.right']}</span>
          <div className={styles.fresh}>
            <span>{t['one.new']}</span>
            <strong>{values.now}</strong>
            <span>{t['one.waits']}</span>
          </div>
        </div>
      </div>
    </div>

    <div className={styles.row}>
      <div className={styles.note}>
        <strong>{interpolate(t['ask.question'], { dates: written(period, locale) })}</strong>
        <span>{t['one.askTime']}</span>
      </div>
      <Step title={t['one.ask']} body={t['one.askBody']} href="/ask" link={t['one.askLink']} />
    </div>

    <div className={styles.row}>
      <dl className={styles.strip}>
        <div>
          <dt>{t['one.issued']}</dt>
          <dd><strong>{amount(signed)}</strong><span className={styles.match}><span aria-hidden="true">✓ </span>{t['one.match']}</span></dd>
        </div>
        <div>
          <dt>{t['one.altered']}</dt>
          <dd><strong>{amount(edited)}</strong><span className={styles.broken}><span aria-hidden="true">× </span>{t['one.noMatch']}</span></dd>
        </div>
      </dl>
      <Step title={t['one.check']} body={t['one.checkBody']} href="/check" link={t['one.checkLink']}>
        <p className={styles.fine}>{t['one.checkLimit']}</p>
      </Step>
    </div>
  </section>
}
