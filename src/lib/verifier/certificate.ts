import { catalogs, type Locale } from '../../i18n/catalogs'
import { verifierMessages } from './messages'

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
}

export type CertificateWitness =
  | { display_name: string; signed_up_on: string; new_account: 'true' | 'false' }
  | { former_witness: 'true' }
  | { closed_on: string }

export function certificateWitnessLabel(witness: CertificateWitness, locale: Locale) {
  if ('former_witness' in witness) return catalogs[locale]['dataRights.formerWitness']
  if ('closed_on' in witness) return verifierMessages(locale)('formerWitness', { date: displayDate(witness.closed_on, locale) })
  return witness.display_name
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
