import { catalogs, type Locale } from '../../i18n/catalogs'

export type Certificate = {
  demo?: 'true'
  worker_name: string
  from_date: string
  to_date: string
  issued_on: string
  expires_on: string
  declared_count: string
  disputed_count: string
  witness_count: string
  months: { month: string; confirmed_count: string; totals_minor: Record<string, string> }[]
  witnesses: CertificateWitness[]
  /** Spec 013: present only when the worker opted in and at least one confirmed payment has a reference. */
  references?: CertificateReference[]
}

/** One confirmed payment with a reference ending. Four strings, never a name or an id (spec 013 AC-16). */
export type CertificateReference = { amount_minor: string; currency: string; paid_on: string; reference: string }

export type CertificateWitness =
  | { display_name: string; signed_up_on: string; new_account: 'true' | 'false' }
  // Spec 009 AC-17 (rev. 7): `new_account` is present, and 'true', only when the deleted account was new.
  | { former_witness: 'true'; new_account?: 'true' }
  | { closed_on: string }

export function certificateWitnessLabel(witness: CertificateWitness, locale: Locale) {
  return 'display_name' in witness ? witness.display_name : catalogs[locale]['dataRights.formerWitness']
}

export function displayDate(value: string, locale: Locale, month = false) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    ...(month ? { month: 'long', year: 'numeric' } : { dateStyle: 'long' }),
  }).format(new Date(month ? value + '-01' : value))
}

export function displayAmount(value: string, currency: string, locale: Locale) {
  const amount = BigInt(value)
  const divisor = currency === 'CLP' ? 1n : 100n
  const integer = amount / divisor
  if (currency === 'COP') {
    return (locale === 'en' ? 'COP' : '$') + ' ' + new Intl.NumberFormat(locale).format(integer)
  }
  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency', currency, currencyDisplay: 'code',
  })
  return formatter.formatToParts(integer).map(part =>
    part.type === 'fraction' ? (amount % divisor).toString().padStart(2, '0') : part.value,
  ).join('')
}
