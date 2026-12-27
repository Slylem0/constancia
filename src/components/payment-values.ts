import { sampleAmount } from '../lib/demo/currency.mjs'
import type { Locale } from '../i18n/catalogs'
import type { Currency, Method, Payment, Version } from '../lib/api'

export const currencies = ['COP', 'PEN', 'MXN', 'CLP', 'ARS', 'USD'] as const
export const methods = ['cash', 'wallet', 'transfer', 'other'] as const
/** Spec 013 D3: only a wallet or bank movement has a reference to look up. */
export const referenceMethods = ['wallet', 'transfer'] as const

export function hasReference(method: Method) {
  return (referenceMethods as readonly Method[]).includes(method)
}

/** Spec 013 D2. ASCII letters and digits are kept before upper-casing, so "ß" never turns into "SS". */
export function referenceInput(value: string) {
  return value.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(-4)
}

/** Empty, or 4 characters with at least one digit: the digit keeps words and first names out. */
export function validReference(value: string) {
  return value === '' || (/^[0-9A-Z]{4}$/.test(value) && /[0-9]/.test(value))
}

/** Spec 013 AC-5: the most recent loaded payment whose current version already has this ending. */
export function repeatedReference(payments: Payment[], reference: string) {
  return payments.flatMap(payment => {
    const version = currentVersion(payment)
    return version?.reference === reference ? [{ payment, version }] : []
  }).sort((a, b) => b.version.payment_date.localeCompare(a.version.payment_date)
    || b.version.created_at.localeCompare(a.version.created_at))[0]
}

export function validWitness(name: string) {
  const value = name.trim()
  return value.length > 0 && Array.from(value).length <= 40 && !/[\p{Nd}@]/u.test(value)
}

function scale(currency: Currency) {
  return currency === 'CLP' ? 1 : 100
}

export function amountMinor(value: string, currency: Currency) {
  const wholeOnly = currency === 'COP' || currency === 'CLP'
  // COP and CLP have no cents, so "450.000", "$ 450.000" or "450,000" can only group thousands.
  if (wholeOnly) value = value.replace(/^\$\s*/, '').replace(/^(\d{1,3})((?:\.\d{3})+|(?:,\d{3})+)$/,
    (_, head: string, groups: string) => head + groups.replace(/[.,]/g, ''))
  if (!(wholeOnly ? /^\d+$/ : /^\d+([.,]\d{1,2})?$/).test(value)) return null
  const [whole, fraction = ''] = value.split(/[.,]/)
  const minor = Number(whole) * scale(currency) + Number(fraction.padEnd(2, '0'))
  const cap = ['COP', 'CLP', 'ARS'].includes(currency) ? 20_000_000 : 100_000
  return minor > 0 && minor <= cap * scale(currency) ? minor : null
}

export function majorAmount(minor: number, currency: Currency) {
  return minor / scale(currency)
}

export function money(minor: number, currency: Currency, locale: Locale) {
  const wholeOnly = currency === 'COP' || currency === 'CLP'
  return new Intl.NumberFormat(locale, {
    style: 'currency', currency, currencyDisplay: locale === 'es-CO' && currency === 'COP' ? 'symbol' : 'code',
    maximumFractionDigits: wholeOnly ? 0 : 2, minimumFractionDigits: wholeOnly ? 0 : 2,
  }).format(majorAmount(minor, currency))
}

export function sampleMoney(copMinor: number, locale: Locale) {
  const { amount_minor, currency } = sampleAmount(copMinor, locale)
  return money(amount_minor, currency, locale)
}

export function paymentDate(date: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  }).format(new Date(date + 'T00:00:00Z'))
}

export function todayIn(zone: string, now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function currentVersion(payment: Payment) {
  return payment.payment_version.reduce<Version | undefined>((latest, version) =>
    !latest || version.version_number > latest.version_number ? version : latest, undefined)
}

export function paymentStatus(version: Version) {
  if (version.confirmation.some(({ decision }) => decision === 'unrecognized')) return 'disputed'
  if (new Set(version.confirmation.filter(({ decision }) => decision === 'confirm').map(({ role }) => role)).size === 2) return 'confirmed'
  return 'declared'
}
