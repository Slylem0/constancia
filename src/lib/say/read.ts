import { readAmount } from './amount'
import { todayIn } from '../../components/payment-values'
import type { Currency, Method } from '../api'

export type Payer = { id: string; name: string }
type Hint<T> = { value: T; source: string }
export type Reading = {
  currencyMismatch?: boolean
  reason?: 'debt' | 'promise' | 'offer' | 'loan' | 'outgoing' | 'denied'
  payer?: Hint<string>
  date?: Hint<string>
  amount?: Hint<number>
  method?: Hint<Method>
}

// Keep offsets into the original sentence, including punctuation and accents.
function fold(text: string) {
  return text.replace(/[A-ZÁÉÍÓÚÜÑáéíóúüñ]/g, (c) => c.toLowerCase().normalize('NFD')[0])
}

const months = [
  'enero january',
  'febrero february',
  'marzo march',
  'abril april',
  'mayo may',
  'junio june',
  'julio july',
  'agosto august',
  'septiembre september',
  'octubre october',
  'noviembre november',
  'diciembre december',
]
const weekdays = [
  'domingo sunday',
  'lunes monday',
  'martes tuesday',
  'miercoles wednesday',
  'jueves thursday',
  'viernes friday',
  'sabado saturday',
]
const alternatives = (pairs: string[]) => pairs.join(' ').replaceAll(' ', '|')
const month = '(' + alternatives(months) + ')'
const calendar = new RegExp(
  String.raw`\b(?:(\d{1,2}) (?:de )?${month}|${month} (\d{1,2}))(?:(?: de |,? )(\d{4})(?!\d))?\b`,
  'g',
)
const relative = new RegExp(
  String.raw`\b(hace (?:dos|2) dias|(?:two|2) days ago|anoche|antier|anteayer|last night|hoy|today|ayer|yesterday|manana|tomorrow|(?:el )?(?:${alternatives(weekdays)}))\b`,
  'g',
)

function dateValue(match: RegExpExecArray, today: string) {
  const date = new Date(today + 'T00:00Z')
  if (match.length === 2) {
    const word = match[0].replace(/^el /, '')
    if (/tomorrow|manana/.test(word)) return
    const weekday = weekdays.findIndex((pair) => pair.split(' ').includes(word))
    const days =
      weekday >= 0
        ? (date.getUTCDay() - weekday + 7) % 7
        : /antier|anteayer|dias|days/.test(word)
          ? 2
          : Number(/ayer|yesterday|anoche|last night/.test(word))
    date.setUTCDate(date.getUTCDate() - days)
  } else {
    const [, day, es, en, number, year] = match
    const index = months.findIndex((pair) => pair.split(' ').includes(es || en))
    date.setUTCFullYear(Number(year || today.slice(0, 4)), index, Number(day || number))
    if (date.getUTCMonth() !== index || date.getUTCFullYear() < 1) return
  }
  const value = date.toISOString().slice(0, 10)
  if (value <= today) return value
}

function rejection(text: string): Reading['reason'] {
  if (/\b(prest[oae]|prestamos?|prestaron|loaned|loans?|lent|borrowed)\b/.test(text)) return 'loan'
  if (
    /\b(pague|pague yo|le di|le envie|le transferi|i (?:paid|gave|sent|transferred)|paid by me)\b/.test(text)
  )
    return 'outgoing'
  if (/\b(deben?|debia|debiendo|deuda|pendiente|por cobrar|owes?|owed|unpaid|needs? to pay)\b/.test(text))
    return 'debt'
  if (/\b(ofrecio|ofrecieron|oferta|offers?|offered)\b/.test(text)) return 'offer'
  if (
    /\b(prometio|prometieron|va a pagar|iba a pagar|van a pagar|pagara|pagaria|quedo en|will pay|going to pay|promised|promises)\b/.test(
      text,
    )
  )
    return 'promise'
  if (
    /\b(no (?:me |ha |han |he )*(?:pago|pagaron|pagado|recibi|dio)|nunca|never|not paid|(?:did|has|have|had|was)n['’]t (?:pay|paid|received)|did not pay|sin pagar)\b/.test(
      text,
    )
  )
    return 'denied'
}

function payerHint(text: string, sentence: string, payers: Payer[]) {
  const matches = payers.flatMap(({ name, id }) => {
    const full = fold(name.trim())
    if (!full) return []
    const names = [full, ...full.replace(/^(dona|don|senora|senor) /, '').split(/\s+/)]
    for (const candidate of names) {
      const literal = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const hit = new RegExp('(?<![\\p{L}\\d])' + literal + '(?![\\p{L}\\d])', 'u').exec(text)
      if (hit)
        return [
          {
            value: id,
            source: sentence.slice(hit.index, hit.index + hit[0].length),
          },
        ]
    }
    return []
  })
  if (matches.length !== 1) return
  const [{ value, source }] = matches
  return { value, source }
}

// A dollar sign alone is used for both pesos and dollars. Only explicit units can override that ambiguity.
function differentCurrency(text: string, currency: Currency) {
  if (/[€£¥]|\b(?:eur|euros?|gbp|pounds?|cad|aud|yen|libras?|canadian|australian)\b/.test(text)) return true
  const codes = text.match(/\b(?:usd|cop|mxn|clp|pen|ars)\b/g) ?? []
  if (codes.some(code => code.toUpperCase() !== currency)) return true
  if (currency !== 'USD' && /\b(?:dollars?|dolar(?:es)?|cents?)\b/.test(text)) return true
  if (currency !== 'PEN' && /\bsoles?\b/.test(text)) return true
  if (currency !== 'COP' && /\b(?:lucas?|palos?|colombianos?|colombian)\b/.test(text)) return true
  if (currency !== 'MXN' && /\b(?:mexican|mexicanos?)\b/.test(text)) return true
  if (currency !== 'CLP' && /\b(?:chilenos?|chilean)\b/.test(text)) return true
  if (currency !== 'ARS' && /\b(?:argentinos?|argentine)\b/.test(text)) return true
  return (currency === 'USD' || currency === 'PEN') && /\bpesos?\b/.test(text)
}

export function readPayment(sentence: string, payers: Payer[], now = new Date(), timeZone = 'America/Bogota', currency: Currency = 'COP'): Reading {
  if (sentence.length > 300) return {}
  const text = fold(sentence)
  const reason = rejection(text)
  if (reason) return { reason }
  const result: Reading = {}
  const payer = payerHint(text, sentence, payers)
  if (payer) result.payer = payer
  const source = (hit: RegExpExecArray) => sentence.slice(hit.index, hit.index + hit[0].length)
  const methods = [...text.matchAll(/\b(efectivo|cash|nequi|daviplata|transferencia|transfer)\b/g)]
  if (methods.length === 1) {
    const [hit] = methods
    const value = /cash|efectivo/.test(hit[0]) ? 'cash' : /transfer/.test(hit[0]) ? 'transfer' : 'wallet'
    result.method = { value, source: source(hit) }
  }
  const dates = [...text.matchAll(calendar), ...text.matchAll(relative)]
  if (
    dates.length === 1 &&
    !/\b(next|proximo|proxima|que viene|antes de ayer|before yesterday|last (?!night)|pasado)\b/.test(text)
  ) {
    // "for Monday" or "el aseo del martes" names the day worked, not the day paid.
    const worked = /\b(?:for|del|(?:lo|aseo|trabajo|turno|limpieza|dia) de)\s*$/.test(
      text.slice(0, dates[0].index),
    )
    const value = worked ? undefined : dateValue(dates[0], todayIn(timeZone, now))
    if (value) result.date = { value, source: source(dates[0]) }
  }
  const masked = text
    .replace(calendar, (s) => ' '.repeat(s.length))
    .replace(relative, (s) => ' '.repeat(s.length))
  if (differentCurrency(text, currency)) {
    result.currencyMismatch = true
    return result
  }
  if (currency !== 'USD' && currency !== 'COP') return result
  const amount = readAmount(masked, sentence, text, currency)
  if (amount) result.amount = amount
  return result
}
