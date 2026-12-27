import { sampleAmount } from './currency.mjs'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { letterFacts, letterText, template } from '../letter/render'
import type { Origin, Prose } from '../letter/types'
import { validate } from '../letter/validate'
import { displayDate, type Certificate } from '../verifier/certificate'
import { shortCode } from '../verifier/integrity'
import { amountMinor, periodFrom, periodTo, sampleDates, sampleSummary } from './sample'

// The tour's sample letter (spec 012 AC-8, AC-9; spec 008).
//
// No reviewed AI letter exists for this sample yet, and the sample has no document fingerprint yet. So the
// tour renders the validated standard template (008 AC-15) from the sample's figures, labelled as the
// standard text. It has no AI attribution, no short code and no digest, and says it belongs to the
// simulation. Nothing here calls a model.
//
// The slot for later: when the seeded snapshot exists, set `frozenSample` to its digest and frozen content.
// When a reviewed AI letter exists for a locale, add it to `reviewedLetters`. A reviewed letter is used only
// if its locale and digest match the frozen sample and its prose passes the 008 validator; anything else
// falls back to the template from the same snapshot. A real letter is never substituted.

export type FrozenSample = { digest: string; certificate: Certificate }
export type ReviewedLetter = {
  locale: Locale; digest: string; prose: Prose
  model_id: string; prompt_version: string; reviewed_on: string
}
export type LetterSource = { frozen: FrozenSample | null; reviewed: readonly ReviewedLetter[] }
export type SampleLetter = { origin: Origin; text: string; code: string | null }

/** Set when the seeded sample has a digest (spec 012 AC-5). Until then the tour shows no digest or code. */
export const frozenSample: FrozenSample | null = null
/** Reviewed AI letters, one per locale and digest (spec 012 AC-9). Empty until two have passed review. */
export const reviewedLetters: readonly ReviewedLetter[] = []

const fillIn = (text: string, values: Record<string, string>) =>
  text.replace(/(?<!\{)\{(\w+)\}(?!\})/g, (match, field: string) => values[field] ?? match)

/** The sample as certificate content. The two dates the template never prints are the end of the period. */
function sampleCertificate(worker: string, locale: Locale): Certificate {
  const amount = sampleAmount(amountMinor, locale)
  const perMonth = new Map<string, number>()
  for (const date of sampleDates) perMonth.set(date.slice(0, 7), (perMonth.get(date.slice(0, 7)) ?? 0) + 1)
  return {
    demo: 'true', worker_name: worker, from_date: periodFrom, to_date: periodTo,
    issued_on: periodTo, expires_on: periodTo,
    declared_count: '0', disputed_count: '0', witness_count: String(sampleSummary.clients),
    // The sample has no account sign-up dates until the seed exists, so no client is listed here.
    witnesses: [],
    months: [...perMonth].map(([month, count]) => ({ month, confirmed_count: String(count),
      totals_minor: { [amount.currency]: String(count * amount.amount_minor) } })),
  }
}

function standardText(locale: Locale) {
  const t = catalogs[locale]
  const worker = t['demo.name.marisol']
  const clientNames = [t['demo.name.alba'], t['demo.name.luz']]
  const certificate = sampleCertificate(worker, locale)
  const facts = letterFacts(certificate, '', locale)
  const count = new Intl.NumberFormat(locale).format(sampleSummary.count)
  const proseFacts = { ...facts, confirmed_payments: fillIn(t['letter.confirmedPaymentMany'], { value: count }) }
  const prose = template(locale)
  const fill = (value: string) => value.replace(/\{\{([a-z_]+)\}\}/g,
    (_, key: keyof typeof proseFacts) => proseFacts[key])
  const range = fillIn(t['verifier.dateRange'], { from: displayDate(periodFrom, locale), to: displayDate(periodTo, locale) })
  const none = fillIn(t['letter.paymentMany'], { value: new Intl.NumberFormat(locale).format(0) })
  const names = new Intl.ListFormat(locale).format(clientNames)
  return [
    fill(prose.subject), t['letter.greeting'], ...prose.paragraphs.map(fill), fill(prose.closing),
    [t['demo.letter.facts'], fillIn(t['letter.period'], { value: range }),
      fillIn(t['letter.months'], { value: facts.months_with_payments }),
      fillIn(t['letter.confirmed'], { value: facts.confirmed_payments }),
      fillIn(t['letter.witnesses'], { value: facts.witness_count }), names,
      fillIn(t['letter.declared'], { value: none }), fillIn(t['letter.disputed'], { value: none }),
    ].join('\n'),
    [t['verifier.meansTitle'], fillIn(t['verifier.means'], { worker }), t['verifier.limitsTitle'], t['verifier.limits']].join('\n'),
    [t['demo.banner'], t['demo.letter.provenance']].join('\n'),
  ].join('\n\n')
}

export function sampleLetter(locale: Locale, source: LetterSource = { frozen: frozenSample, reviewed: reviewedLetters }): SampleLetter {
  const { frozen, reviewed } = source
  if (!frozen) return { origin: 'template', text: standardText(locale), code: null }
  const artifact = reviewed.find(entry => entry.locale === locale && entry.digest === frozen.digest && validate(entry.prose) === null)
  const origin: Origin = artifact ? 'ai' : 'template'
  return {
    origin,
    text: letterText(frozen.certificate, frozen.digest, locale, artifact?.prose ?? template(locale), origin),
    code: shortCode(frozen.digest),
  }
}
