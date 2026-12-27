import type { Locale } from '../../i18n/catalogs'
import type { Currency, Payment, Version, WitnessLink } from '../../lib/api'
import { currentVersion, paymentStatus, todayIn } from '../payment-values'

// Spec 017: what the month page says about payments. No React here, so every rule has a direct test.

export type Role = 'worker' | 'witness'
export type Turn = 'mine' | 'theirs' | 'stuck' | 'done'
export type Entry = { payment: Payment; version: Version; status: 'confirmed' | 'declared' | 'disputed' }

/** Current versions, newest payment first. */
export function ledger(payments: Payment[]): Entry[] {
  return payments.flatMap<Entry>(payment => {
    const version = currentVersion(payment)
    return version ? [{ payment, version, status: paymentStatus(version) }] : []
  }).sort((a, b) => b.version.payment_date.localeCompare(a.version.payment_date)
    || b.version.created_at.localeCompare(a.version.created_at))
}

export function authorRole({ payment, version }: Pick<Entry, 'payment' | 'version'>): Role {
  return version.author_id === 'worker' || version.author_id === payment.link.worker_id ? 'worker' : 'witness'
}

/** Who has to act for this payment to become confirmed. */
export function turnOf(entry: Entry, user: string): Turn {
  const { payment: { link }, status } = entry
  if (status === 'confirmed') return 'done'
  if (link.status !== 'active') return 'stuck'
  const role: Role = link.worker_id === user ? 'worker' : 'witness'
  if (status === 'disputed') return role === 'worker' ? 'mine' : 'theirs'
  return authorRole(entry) === role ? 'theirs' : 'mine'
}

export type Sum = { currency: Currency; amount: number }

export function sums(versions: Pick<Version, 'currency' | 'amount_minor'>[]): Sum[] {
  const byCurrency = new Map<Currency, number>()
  for (const { currency, amount_minor } of versions) byCurrency.set(currency, (byCurrency.get(currency) ?? 0) + amount_minor)
  return [...byCurrency].map(([currency, amount]) => ({ currency, amount }))
}

/** Confirmed and declared are counted apart and disputed is in neither. Nothing returns their sum. */
export function totals(entries: Entry[]) {
  const group = (status: Entry['status']) => {
    const versions = entries.filter(entry => entry.status === status).map(entry => entry.version)
    return { count: versions.length, sums: sums(versions) }
  }
  return { confirmed: group('confirmed'), declared: group('declared'), disputed: group('disputed').count }
}

/** A saved zone that no longer resolves must not take the page down; fall back to UTC. */
export function safeToday(zone: string, now = new Date()) {
  try { return todayIn(zone, now) } catch { return now.toISOString().slice(0, 10) }
}

export const monthOf = (date: string) => date.slice(0, 7)

/** Months with payments plus the current one, newest first, with how many payments wait for the user in each. */
export function monthsOf(entries: Entry[], current: string, user: string) {
  const waiting = new Map([[current, 0]])
  for (const entry of entries) {
    const id = monthOf(entry.version.payment_date)
    waiting.set(id, (waiting.get(id) ?? 0) + (turnOf(entry, user) === 'mine' ? 1 : 0))
  }
  return [...waiting].map(([id, count]) => ({ id, waiting: count })).sort((a, b) => b.id.localeCompare(a.id))
}

export type Day = { day: number; date: string; future: boolean }

/** Weeks of seven cells. Weeks start on Sunday in English and on Monday in Spanish. */
export function calendar(month: string, locale: Locale, today: string): (Day | null)[][] {
  const [year, number] = month.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, number - 1, 1)).getUTCDay()
  const cells: (Day | null)[] = Array(locale === 'en' ? weekday : (weekday + 6) % 7).fill(null)
  for (let day = 1; day <= new Date(Date.UTC(year, number, 0)).getUTCDate(); day++) {
    const date = `${month}-${String(day).padStart(2, '0')}`
    cells.push({ day, date, future: date > today })
  }
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}

const dayMs = 86_400_000

export function silentDays(since: string, now: Date) {
  return Math.max(0, Math.floor((now.getTime() - new Date(since).getTime()) / dayMs))
}

/** The server gives an invitation seven days (`invite_witness`). The link row doesn't carry the date. */
export const invitationDays = 7

export function invitation(link: WitnessLink, links: WitnessLink[], now: Date) {
  if (link.status !== 'invited') return undefined
  const until = new Date(new Date(link.created_at).getTime() + invitationDays * dayMs)
  if (until > now) return { state: 'open' as const, until }
  const replaced = links.some(other => other.id !== link.id && other.worker_id === link.worker_id
    && other.display_name === link.display_name && other.created_at > link.created_at)
  return { state: replaced ? 'replaced' as const : 'expired' as const, until }
}

/** The month inside a sentence: English capitalises it, Spanish doesn't. */
export function monthInText(month: string, locale: Locale, style: 'long' | 'short' = 'long') {
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: style, ...(style === 'long' ? { year: 'numeric' as const } : {}) })
    .format(new Date(`${month}-01T00:00:00Z`)).replace('.', '')
}

/** The month as a title or a tab. */
export function monthName(month: string, locale: Locale, style: 'long' | 'short' = 'long') {
  const name = monthInText(month, locale, style)
  return name[0].toUpperCase() + name.slice(1)
}
