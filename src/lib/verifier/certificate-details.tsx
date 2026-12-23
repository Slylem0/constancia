import { useId } from 'react'
import type { Locale } from '../../i18n/catalogs'
import { certificateWitnessLabel, displayAmount, displayDate, type Certificate, type CertificateWitness } from './certificate'
import { verifierMessages } from './messages'
import { referenceSummary } from './references'

export function displayWitnessLabel(witness: CertificateWitness, locale: Locale) {
  // Older signed snapshots distinguish a dated closure from account deletion.
  if ('closed_on' in witness) {
    return verifierMessages(locale)('formerWitness', { date: displayDate(witness.closed_on, locale) })
  }
  return certificateWitnessLabel(witness, locale)
}

export function CertificateDetails({ certificate, locale }: { certificate: Certificate; locale: Locale }) {
  const t = verifierMessages(locale)
  const referencesHeading = useId()
  const references = referenceSummary(certificate)
  const date = (value: string) => displayDate(value, locale)
  const count = (value: string) => new Intl.NumberFormat(locale).format(BigInt(value))
  // Disputed and declared-only payments never enter the totals; say so next to their counts.
  const notCounted = (value: string, one: 'disputedOne' | 'declaredOne', many: 'disputedMany' | 'declaredMany') =>
    BigInt(value) === 0n ? null : BigInt(value) === 1n ? t(one) : t(many, { count: count(value) })
  const notes = [
    notCounted(certificate.disputed_count, 'disputedOne', 'disputedMany'),
    notCounted(certificate.declared_count, 'declaredOne', 'declaredMany'),
  ].filter(note => note !== null)

  return (
    <>
      <p className="verifier-owner">{certificate.worker_name}</p>
      <dl className="verifier-facts">
        <div><dt>{t('period')}</dt><dd>{t('dateRange', { from: date(certificate.from_date), to: date(certificate.to_date) })}</dd></div>
        <div><dt>{t('issued')}</dt><dd>{date(certificate.issued_on)}</dd></div>
        <div><dt>{t('expires')}</dt><dd>{date(certificate.expires_on)}</dd></div>
        <div><dt>{t('declared')}</dt><dd>{count(certificate.declared_count)}</dd></div>
        <div><dt>{t('disputed')}</dt><dd>{count(certificate.disputed_count)}</dd></div>
      </dl>
      {notes.length > 0 && (
        <ul className="verifier-count-notes">
          {notes.map(note => <li key={note}>{note}</li>)}
        </ul>
      )}
      <section className="verifier-explanation">
        <h2>{t('meansTitle')}</h2>
        <p>{t('means', { worker: certificate.worker_name })}</p>
        <h2>{t('limitsTitle')}</h2>
        <p>{t('limits')}</p>
      </section>
      <table className="verifier-months">
        <caption>{t('months')}</caption>
        <thead><tr><th scope="col">{t('month')}</th><th scope="col">{t('confirmed')}</th><th scope="col">{t('totals')}</th></tr></thead>
        <tbody>
          {certificate.months.map(month => (
            <tr key={month.month}>
              <th scope="row">{displayDate(month.month, locale, true)}</th>
              <td>{count(month.confirmed_count)}</td>
              <td>{Object.keys(month.totals_minor).length === 0 ? t('noTotal') : Object.entries(month.totals_minor).map(([currency, amount]) =>
                <div key={currency}>{displayAmount(amount, currency, locale)}</div>,
              )}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <section className="verifier-witnesses">
        <h2>{t('witnesses', { count: count(certificate.witness_count) })}</h2>
        <ul>
          {certificate.witnesses.map((witness, index) => (
            <li key={index}>
              <strong>{displayWitnessLabel(witness, locale)}</strong>
              {'signed_up_on' in witness && <>
                <div>{t('signedUp', { date: date(witness.signed_up_on) })}</div>
                {witness.new_account === 'true' && <div>{t('newAccount')}</div>}
              </>}
              {'former_witness' in witness && witness.new_account === 'true' && <div>{t('newAccount')}</div>}
            </li>
          ))}
        </ul>
      </section>
      {/* Spec 013: last, so the verifier, the issue preview and the printable stay identical above it. */}
      {references.entries.length > 0 && (
        <section className="verifier-references">
          <h2 id={referencesHeading}>{t('references')}</h2>
          <p>{t('referencesCount', { count: count(String(references.count)), total: count(String(references.total)) })}</p>
          <p>{t('referencesSource', { worker: certificate.worker_name })}</p>
          <p>{t('referencesCheck', { worker: certificate.worker_name })}</p>
          {references.repeated.length > 0 && <p>{t('referencesRepeated', {
            endings: new Intl.ListFormat(locale, { type: 'conjunction' }).format(references.repeated),
          })}</p>}
          <table aria-labelledby={referencesHeading}>
            <thead><tr>
              <th scope="col">{t('referenceDate')}</th><th scope="col">{t('referenceAmount')}</th><th scope="col">{t('referenceEnding')}</th>
            </tr></thead>
            <tbody>
              {references.entries.map((entry, index) => (
                <tr key={index}>
                  <th scope="row">{date(entry.paid_on)}</th>
                  <td>{displayAmount(entry.amount_minor, entry.currency, locale)}</td>
                  <td className="reference-ending">{entry.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}
