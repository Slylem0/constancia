import type { Locale } from '../../i18n/catalogs'
import type { Payment, WitnessLink } from '../../lib/api'
import { interpolate, type MessageKey, type Messages } from '../core-controls'
import { formerWitnessLabel } from '../data-rights'
import { money } from '../payment-values'
import type { Sum } from './month'

type Counted<K> = K extends `${infer Base}.one` ? Base : never

/** Picks the ".one" or ".other" string and fills in {count}. */
export function plural(t: Messages, key: Counted<MessageKey>, count: number, values: Record<string, string | number> = {}) {
  return interpolate(t[`${key}.${count === 1 ? 'one' : 'other'}` as MessageKey], { count, ...values })
}

/** The person on the other side of a payment, as this user knows them. */
export function otherParty(t: Messages, payment: Payment, links: WitnessLink[], user: string) {
  return payment.link.worker_id === user ? formerWitnessLabel(t, payment.link, links) : payment.link.worker?.name ?? t.workerRole
}

export function listOf(items: string[], locale: Locale) {
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(items)
}

/** One amount per currency: they are listed, never added. */
export function sumText(sums: Sum[], locale: Locale) {
  return listOf(sums.map(({ amount, currency }) => money(amount, currency, locale)), locale)
}

/** The WhatsApp message carries only the link: no amount, date or name (spec 002 AC-8). */
export function askUrl(t: Messages, payment: string) {
  const url = new URL(`/confirm#p=${encodeURIComponent(payment)}`, window.location.origin).href
  return `https://wa.me/?text=${encodeURIComponent(interpolate(t.paymentShare, { url }))}`
}

export function dayMonth(date: Date | string, locale: Locale, zone = 'UTC') {
  return new Intl.DateTimeFormat(locale, { timeZone: zone, day: 'numeric', month: 'long' })
    .format(typeof date === 'string' ? new Date(`${date}T00:00:00Z`) : date)
}
