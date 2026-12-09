import { catalogs, type Locale } from '../../i18n/catalogs'
import { displayDate, type Certificate } from './certificate'
import { CertificateDetails } from './certificate-details'
import { shortCode, verificationPath } from './integrity'
import { verifierMessages } from './messages'
import { encode } from './vendor/uqr.mjs'
import styles from './printable.module.css'

export const defaultValidityDays = 30

export function verificationQr(origin: string, token: string) {
  const url = new URL(verificationPath(token), origin).href
  const { data: modules, size } = encode(url, { border: 4, ecc: 'M' })
  return { url, modules, size }
}

export function PrintableCertificate({ certificate, locale, token, origin, digest }: {
  certificate: Certificate
  locale: Locale
  token: string
  origin: string
  digest: string
}) {
  const t = verifierMessages(locale)
  const { url, modules, size } = verificationQr(origin, token)
  const qrPath = modules.flatMap((row, y) =>
    row.map((filled, x) => filled ? `M${x} ${y}h1v1h-1z` : ''),
  ).join('')

  return (
    <article lang={locale} className={styles.document}>
      {certificate.demo === 'true' && <p><strong>{catalogs[locale]['demo.banner']}</strong></p>}
      <h1>{t('title')}</h1>
      <CertificateDetails certificate={certificate} locale={locale} />
      <section className={styles.verification} aria-label={t('link')}>
        <svg role="img" aria-label={t('qr')} viewBox={`0 0 ${size} ${size}`}
          width="164" height="164" shapeRendering="crispEdges">
          <rect width={size} height={size} fill="white" />
          <path d={qrPath} fill="black" />
        </svg>
        <div>
          <p><a href={url} rel="noreferrer">{url}</a></p>
          <p>{t('fingerprint')} <code>{digest}</code> <strong><code>{shortCode(digest)}</code></strong></p>
          <p>{t('shareNotice', { date: displayDate(certificate.expires_on, locale) })}</p>
        </div>
      </section>
    </article>
  )
}
