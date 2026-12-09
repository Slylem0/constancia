import { catalogs, type Locale } from '../../i18n/catalogs'
import { displayDate, type Certificate } from '../verifier/certificate'
import { shortCode } from '../verifier/integrity'
import type { Origin, Prose } from './types'

type Key = keyof typeof catalogs.en
type Witness = Certificate['witnesses'][number] | { former_witness: 'true' }
type Snapshot = Omit<Certificate, 'witnesses'> & { witnesses: Witness[] }

function witnessLabel(witness: Witness, language: Locale, withSignUp = false) {
  const t = messages(language)
  if ('former_witness' in witness) return t('letter.formerWitness')
  if ('closed_on' in witness) return t('verifier.formerWitness', { date: displayDate(witness.closed_on, language) })
  if (!withSignUp) return witness.display_name
  return `${witness.display_name} · ${t('verifier.signedUp', { date: displayDate(witness.signed_up_on, language) })}`
}

function messages(language: Locale) {
  return (key: Key, values: Record<string, string> = {}) => catalogs[language][key]
    .replace(/(?<!\{)\{(\w+)\}(?!\})/g, (match, field: string) => values[field] ?? match)
}

export function template(language: Locale): Prose {
  const t = messages(language)
  return { subject: t('letter.templateSubject'), paragraphs: [t('letter.templateIntro'), t('letter.templateFacts')],
    closing: t('letter.templateClosing') }
}

function period(certificate: Snapshot, language: Locale) {
  const from = certificate.from_date.slice(0, 7)
  const to = certificate.to_date.slice(0, 7)
  if (from === to) return displayDate(to, language, true)
  const t = messages(language)
  const year = to.slice(0, 4)
  if (from.slice(0, 4) !== year) {
    return t('letter.monthRange', { from: displayDate(from, language, true), to: displayDate(to, language, true) })
  }
  const month = new Intl.DateTimeFormat(language, { timeZone: 'UTC', month: 'long' })
  return t('letter.monthRangeSameYear', {
    from: month.format(new Date(from + '-01')), to: month.format(new Date(to + '-01')), year,
  })
}

export const placeholders = [
  'worker_name', 'period', 'months_with_payments', 'confirmed_payments', 'witness_count',
  'witness_names', 'issued_on', 'expires_on', 'short_code',
] as const

function confirmedCount(certificate: Snapshot) {
  return certificate.months.reduce((total, month) => total + BigInt(month.confirmed_count), 0n)
}

export function letterFacts(certificate: Snapshot, digest: string, language: Locale) {
  const t = messages(language)
  const numeral = new Intl.NumberFormat(language)
  const noun = (kind: 'month' | 'payment' | 'witness', value: bigint) =>
    t(`letter.${kind}${value === 1n ? 'One' : 'Many'}`, { value: numeral.format(value) })
  const confirmedMonths = certificate.months.filter(month => BigInt(month.confirmed_count) > 0n)
  const names = certificate.witnesses.map(witness => witnessLabel(witness, language))
  return {
    worker_name: certificate.worker_name, period: period(certificate, language),
    months_with_payments: noun('month', BigInt(confirmedMonths.length)),
    confirmed_payments: noun('payment', confirmedCount(certificate)),
    witness_count: noun('witness', BigInt(certificate.witness_count)),
    witness_names: new Intl.ListFormat(language).format(names),
    issued_on: displayDate(certificate.issued_on, language), expires_on: displayDate(certificate.expires_on, language),
    short_code: shortCode(digest),
  } satisfies Record<typeof placeholders[number], string>
}

export function letterText(certificate: Snapshot, digest: string, language: Locale, prose: Prose, origin: Origin) {
  const t = messages(language)
  const facts = letterFacts(certificate, digest, language)
  const proseFacts = { ...facts }
  if (origin === 'template') {
    const count = confirmedCount(certificate)
    proseFacts.confirmed_payments = t(count === 1n ? 'letter.confirmedPaymentOne' : 'letter.confirmedPaymentMany',
      { value: new Intl.NumberFormat(language).format(count) })
  }
  const fill = (value: string) => value.replace(/\{\{([a-z_]+)\}\}/g,
    (_, key: keyof typeof facts) => proseFacts[key])
  const names = certificate.witnesses.map(witness => witnessLabel(witness, language, true))
  const range = t('verifier.dateRange', { from: displayDate(certificate.from_date, language),
    to: displayDate(certificate.to_date, language) })
  const numeral = new Intl.NumberFormat(language)
  return [
    fill(prose.subject), t('letter.greeting'), ...prose.paragraphs.map(fill), fill(prose.closing),
    [t('letter.facts'), t('letter.period', { value: range }),
      t('letter.months', { value: facts.months_with_payments }),
      t('letter.confirmed', { value: facts.confirmed_payments }),
      t('letter.witnesses', { value: facts.witness_count }), ...names,
      t('letter.declared', { value: nounCount(certificate.declared_count) }),
      t('letter.disputed', { value: nounCount(certificate.disputed_count) }),
      t('letter.issued', { value: facts.issued_on }), t('letter.expires', { value: facts.expires_on }),
    ].join('\n'),
    [t('verifier.meansTitle'), t('verifier.means', { worker: facts.worker_name }),
      t('verifier.limitsTitle'), t('verifier.limits')].join('\n'),
    [t('letter.check'), facts.short_code, digest].join('\n'),
    [certificate.demo === 'true' ? t('demo.banner') : '',
      t(origin === 'ai' ? 'letter.provenanceAI' : 'letter.provenanceTemplate', { code: facts.short_code })]
      .filter(Boolean).join('\n'),
  ].join('\n\n')

  function nounCount(value: string) {
    return t(BigInt(value) === 1n ? 'letter.paymentOne' : 'letter.paymentMany', { value: numeral.format(BigInt(value)) })
  }
}
