import { catalogs, type Locale } from '../../i18n/catalogs'
import { interpolate } from '../../components/core-controls'
import { totals, turnOf, type Entry } from '../../components/app/month'
import { otherParty } from '../../components/app/words'
import type { WitnessLink } from '../api'

const monthNames = {
  en: new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }),
  'es-CO': new Intl.DateTimeFormat('es-CO', { month: 'long', timeZone: 'UTC' }),
}

export function words(locale: Locale) {
  const t = catalogs[locale]
  const es = locale === 'es-CO'
  const small = t['listen.small'].split(' ')
  function number(n: number): string {
    if (!Number.isSafeInteger(n) || n < 0) return ""
    if (n < small.length) return small[n]
    if (n < 100) {
      const tens = t['listen.tens'].split(' ')[Math.floor(n / 10) - 2]
      return n % 10 ? [tens, es && t['listen.and'], small[n % 10]].filter(Boolean).join(' ') : tens
    }
    if (n === 100) return t['listen.hundred']
    const scale = n < 1000 ? 100 : n < 1e6 ? 1000 : es || n < 1e9 ? 1e6 : 1e9
    const count = Math.floor(n / scale)
    const unit = scale === 100 ? t['listen.hundreds'] : scale === 1000 ? t['listen.thousand']
      : scale === 1e9 ? t['listen.billion'] : count === 1 ? t['listen.million'] : t['listen.millions']
    const prefix = es && scale === 100 ? unit.split(' ')[count - 1]
      : es && scale === 1000 && count === 1 ? unit : number(count) + ' ' + unit
    return n % scale ? prefix + ' ' + number(n % scale) : prefix
  }

  function amount(minor: number, currency: string) {
    const scale = currency === 'CLP' ? 1 : 100
    const whole = Math.floor(minor / scale)
    const cents = minor % scale
    const unit = t[`listen.${currency}` as keyof typeof t]?.split('/')[whole === 1 ? 0 : 1] ?? currency
    return [number(whole), es && whole && whole % 1e6 === 0 && t['listen.of'], unit,
      cents && t['listen.and'], cents && number(cents), cents && t[cents === 1 ? 'listen.cent' : 'listen.cents']].filter(Boolean).join(' ')
  }

  function date(iso: string) {
    if (!/^\d{4}-\d\d(-\d\d)?$/.test(iso)) return ''
    const [year, month, day] = iso.split('-').map(Number)
    const name = monthNames[locale].format(Date.UTC(year, month - 1, 1))
    const ordinal = day && t['listen.day'].split(' ')[day - 1]?.replaceAll('-', ' ')
    const spokenYear = es ? number(year).replace(/ún$/, 'uno').replace(/\bun$/, 'uno') : number(year)
    return es ? [ordinal, name, spokenYear].filter(Boolean).join(' ' + t['listen.of'] + ' ')
      : [name, ordinal, spokenYear].filter(Boolean).join(' ')
  }

  function payment(entry: Entry, user: string, links: WitnessLink[], state = true) {
    const { payment, version, status } = entry
    const name = otherParty(t, payment, links, user)
    const worker = payment.link.worker_id === user
    const turn = turnOf(entry, user)
    return [interpolate(t[worker ? 'listen.paid' : 'listen.self'], {
      payer: name, worker: name,
      amount: amount(version.amount_minor, version.currency), date: date(version.payment_date),
    }), t[version.method] + '.', state && t[`listen.${status === 'disputed' ? status : turn}`]].filter(Boolean).join(' ')
  }

  function month(id: string, entries: Entry[], user: string, links: WitnessLink[]) {
    const groups = totals(entries)
    return [entries.length ? interpolate(t['listen.month'], { month: date(id) }) : t['listen.empty'],
      ...(['confirmed', 'declared'] as const).flatMap(status => groups[status].sums.map(sum =>
        interpolate(t[`listen.${status}`], { sum: amount(sum.amount, sum.currency) }))),
      ...entries.map(entry => payment(entry, user, links))].filter(Boolean).join(' ')
  }
  return { number, amount, date, payment, month }
}
