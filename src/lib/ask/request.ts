import { todayIn } from '../../components/payment-values'
import { sampleAmount } from '../demo/currency.mjs'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { currentVersion } from '../demo/ledger'
import { groupByMonth } from '../demo/months'
import { samplePayments } from '../demo/sample'
import type { Certificate } from '../verifier/certificate'

export type Period = { from: string; to: string }
export const bogotaDay = (now = Date.now()) => todayIn('America/Bogota', new Date(now))
const iso = (date: Date) => date.toISOString().slice(0,10)
const unpack = (s: string) => s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6)
export const pack = ({from,to}: Period) => (from+'.'+to).replaceAll('-','')

function realDay(s: string) {
  return /^\d{4}-\d\d-\d\d$/.test(s) && !s.startsWith('0000') &&
    Number.isFinite(Date.parse(s)) && iso(new Date(s)) === s
}

function monthIndex(s: string) {
  return Number(s.slice(0,4))*12 + Number(s.slice(5,7))-1
}

// Mirrors private.certificate_snapshot_base, including partial months at both edges.
export function validRange({from,to}: Period, today: string) {
  return realDay(from) && realDay(to) && from <= to && to <= today && monthIndex(to)-monthIndex(from)<12
}

export function within(range: Period, request: Period) {
  return range.from >= request.from && validRange(range,request.to)
}

function shiftMonth(day: string, offset: number, date = 1) {
  const value = new Date(day)
  value.setUTCMonth(value.getUTCMonth()+offset,date)
  return iso(value)
}

export function completeMonths(today: string, count: number) {
  return {from:shiftMonth(today,-count),to:shiftMonth(today,0,0)}
}

export function months({from,to}: Period) {
  return Array.from({length:monthIndex(to)-monthIndex(from)+1},(_,i)=>shiftMonth(from,i).slice(0,7))
}

export function trim(range: Period, first: boolean) {
  return first ? {...range,from:shiftMonth(range.from,1)} : {...range,to:shiftMonth(range.to,0,0)}
}

export function parseRequest(hash: string, now = Date.now()) {
  if (hash.length !== 34) return null
  const match = /^#v2\.(\d{8})\.(\d{8})\.(1|3|7)\.(\d{10})$/.exec(hash)
  if (!match) return null
  const start = Number(match[4])*1000
  const expires = start + Number(match[3])*86400000
  const range = {from:unpack(match[1]),to:unpack(match[2])}
  if (start-300000 > now || now >= expires || !validRange(range,bogotaDay(now))) return null
  return {...range,expires}
}

export const samplePeople = ['alba','luz'] as const

export function parseSample(hash: string, locale: Locale = 'en') {
  if (hash.length > 36) return null
  const match = /^#sample2\.(\d{8})\.(\d{8})\.(alba|luz|alba-luz)$/.exec(hash)
  if (!match) return null
  const range = {from:unpack(match[1]),to:unpack(match[2])}
  if (!validRange(range,bogotaDay())) return null
  const sheet = sampleSheet(range,match[3].split('-'),locale)
  return sheet.witnesses.length ? sheet : null
}

export function sampleSheet({from,to}: Period, links: string[], locale: Locale = 'en'): Certificate {
  const payments = samplePayments().filter(p => {
    const date = currentVersion(p)!.date
    return links.includes(p.client) && date >= from && date <= to
  })
  const groups = groupByMonth(payments)
  const witnesses = samplePeople.filter(id => payments.some(p=>p.client===id)).map(id => ({
    display_name: catalogs[locale][`demo.name.${id}`], signed_up_on:'2026-06-01', new_account:'false' as const,
  }))
  return {
    demo:'true', worker_name: catalogs[locale]['demo.name.marisol'], from_date:from, to_date:to,
    issued_on:to, expires_on:iso(new Date(Date.parse(to)+7*86400000)), declared_count:'0', disputed_count:'0',
    witnesses, witness_count:String(witnesses.length),
    months:months({from,to}).map(month => {
      const group = groups.find(g => g.month === month)
      const totals_minor: Record<string,string> = {}
      if (group) {
        const { currency, amount_minor } = sampleAmount(group.confirmed_minor, locale)
        totals_minor[currency] = String(amount_minor)
      }
      return {month, confirmed_count:String(group?.confirmed ?? 0), totals_minor}
    }),
  }
}
