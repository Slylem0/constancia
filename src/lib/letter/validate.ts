import sharedTerms from '../verifier/forbidden-terms.json'
import forbidden from './forbidden-terms.json'
import numbers from './number-words.json'
import { placeholders } from './render'
import type { Prose } from './types'

export type Rule = 'schema' | 'digit' | 'number_word' | 'forbidden' | 'placeholder'
const normalize = (text: string) => text.normalize('NFKD').replace(/\p{M}|\p{Cf}/gu, '').toLowerCase()
const words = Object.values(numbers).flatMap(list => list.split(' '))
const terms = [...Object.values(forbidden).flat(), ...Object.values(sharedTerms).flat()]
const wordPattern = (items: string[]) => new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${items.map(item => normalize(item).replace(/\*/g, '[\\p{L}]*').replace(/ /g, '[^\\p{L}\\p{N}]+')).join('|')})(?![\\p{L}\\p{N}])`, 'u')
const numberPattern = wordPattern(words)
const forbiddenPattern = wordPattern(terms)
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
  if (passages.some(text => /\p{Nd}/u.test(text))) rules.push('digit')
  const stripped = passages.map(text => text.replace(/\{\{([a-z_]+)\}\}/g, (match, marker: string) => {
    if (!(placeholders as readonly string[]).includes(marker)) return match
    used.add(marker)
    return ' '
  }))
  if (passages.some(text => text.includes('}}{{')) || stripped.some(text => /[{}]/.test(text)) ||
    !used.has('confirmed_payments') || !used.has('worker_name')) rules.push('placeholder')
  const prose = normalize(stripped.join(' '))
  if (numberPattern.test(prose)) rules.push('number_word')
  if (forbiddenPattern.test(prose)) rules.push('forbidden')
  return rules
}

export function validate(value: unknown): Rule | null {
  return validationRules(value)[0] ?? null
}
