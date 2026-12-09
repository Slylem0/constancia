import sharedTerms from '../verifier/forbidden-terms.json'
import forbidden from './forbidden-terms.json'
import numbers from './number-words.json'
import { placeholders } from './render'
import type { Prose } from './types'

export type Rule = 'schema' | 'digit' | 'number_word' | 'forbidden' | 'placeholder' | 'proper_name'
const normalize = (text: string) => text.normalize('NFKD').replace(/\p{M}|\p{Cf}/gu, '').toLowerCase()
const words = Object.values(numbers).flatMap(list => list.split(' '))
const terms = [...Object.values(forbidden).flat(), ...Object.values(sharedTerms).flat()]
const wordPattern = (items: string[]) => new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${items.map(item => normalize(item).replace(/\*/g, '[\\p{L}]*').replace(/ /g, '[^\\p{L}\\p{N}]+')).join('|')})(?![\\p{L}\\p{N}])`, 'u')
const numberPattern = wordPattern(words)
const forbiddenPattern = wordPattern(terms)
const months = wordPattern(('january february march april may june july august september october november december ' +
  'enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre').split(' '))
const roman = /^(?=[MDCLXVI]{2,}$)M*(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/i
const sentenceStarters = new Set(('a an after as attached below by for from here if in it my on please regarding ' +
  'thank the these this through to with your about we dear sincerely respect respectfully ' +
  'agradezco abajo adjunto agradecida atentamente a busco como comparto con de del desde durante el en es esta ' +
  'estas este estos gracias he la las le les lo los me mi mis para por puede se si sin solicito sobre su sus ' +
  'tenga un una usted yo saludos quedo reciba presento ' +
  // Ordinary sentence openers seen in live outputs (v3). Never add words that are also given names
  // (hope, grace, will, rosa, esperanza, constancia, ...): a sentence-initial name must stay flagged.
  'also additionally all any best both each every having i kindly kind many our sharing should ' +
  'thanks their they that there would you ademas ambas cada cordialmente espero esto estoy muchas ' +
  'quisiera quiero tambien todos').split(' '))

function hasUnexpectedCapital(prose: string) {
  return [...prose.matchAll(/[\p{L}\p{M}]+/gu)].some(({ 0: word, index }) => {
    if (word === 'I' || word === word.toLowerCase()) return false
    const previous = prose.slice(0, index).trimEnd()
    const startsSentence = !previous || /[.!?¡¿]$/.test(previous)
    const lower = word.toLowerCase()
    const titleCase = word === lower[0].toUpperCase() + lower.slice(1)
    return !startsSentence || !titleCase || !sentenceStarters.has(normalize(word))
  })
}

const bounded = (value: unknown, limit: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && Array.from(value).length <= limit

function schema(value: unknown): value is Prose {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 3) return false
  const { subject, paragraphs, closing } = value as Partial<Prose>
  return bounded(subject, 120) && bounded(closing, 200) && Array.isArray(paragraphs) &&
    paragraphs.length >= 2 && paragraphs.length <= 4 && paragraphs.every(entry => bounded(entry, 600))
}

export function validationRules(value: unknown): Rule[] {
  if (!schema(value)) return ['schema']
  const rules: Rule[] = []
  const used = new Set<string>()
  const passages = [value.subject, ...value.paragraphs, value.closing]
  if (passages.some(text => /\p{N}/u.test(normalize(text)) || /\p{N}/u.test(text))) rules.push('digit')
  const stripped = passages.map(text => text.replace(/\{\{([a-z_]+)\}\}/g, (match, marker: string) => {
    if (!(placeholders as readonly string[]).includes(marker)) return match
    used.add(marker)
    return ' '
  }))
  if (passages.some(text => text.includes('}}{{')) || stripped.some(text => /[{}]/.test(text)) ||
    !used.has('confirmed_payments') || !used.has('worker_name')) rules.push('placeholder')
  const prose = normalize(stripped.join(' '))
  const romanNumber = stripped.some(text => (text.normalize('NFKD').match(/[\p{L}\p{N}]+/gu) ?? [])
    .some(word => normalize(word) !== 'mi' ? roman.test(word) : word === 'MI'))
  if (numberPattern.test(prose) || romanNumber) rules.push('number_word')
  if (forbiddenPattern.test(prose) || months.test(prose) || /\p{Sc}/u.test(prose)) rules.push('forbidden')
  if (stripped.some(hasUnexpectedCapital)) rules.push('proper_name')
  return rules
}

export function validate(value: unknown): Rule | null {
  return validationRules(value)[0] ?? null
}

// Validates the raw model text, not only the parsed value: JSON escapes (\u00f3) or a duplicated key
// can hide a digit from the parsed strings while the raw output still has one (E2).
export function responseRules(text: string): Rule[] {
  let value: unknown
  try { value = JSON.parse(text) } catch { /* Invalid JSON fails schema validation. */ }
  const rules = validationRules(value)
  const rawDigit = /\p{N}/u.test(text) || /\p{N}/u.test(text.normalize('NFKD'))
  return rawDigit && !rules.includes('digit') ? ['digit', ...rules] : rules
}
