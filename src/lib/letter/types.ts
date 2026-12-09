import type { Locale } from '../../i18n/catalogs'
import type { Certificate } from '../verifier/certificate'

export const purposes = ['rent', 'loan', 'school', 'other'] as const
export type Purpose = typeof purposes[number]
export type LetterInput = { constancia_id: string; language: Locale; purpose: Purpose }
export type LetterAction = 'open' | 'regenerate' | 'standard'
export type Prose = { subject: string; paragraphs: string[]; closing: string }
export type Origin = 'ai' | 'template'
export type Reason = 'disabled' | 'quota' | 'unavailable' | 'timeout' | 'rejected' | 'standard'
export type Draft = LetterInput & {
  constancia_digest: string; origin: Origin; model_id: string | null; prompt_version: string | null
  input_tokens: number; output_tokens: number; final_text: string; notice: Reason | null
}
export type Letter = Draft & { id: string; reviewed_at: string | null }
export type LetterCertificate = {
  worker_id: string; content: string | null; digest: string
  expires_at: string; revoked_at: string | null; withdrawn_at: string | null
}

export function certificateStatus(row: LetterCertificate) {
  if (row.withdrawn_at) return 'withdrawn'
  if (row.revoked_at) return 'revoked'
  if (Date.parse(row.expires_at) <= Date.now()) return 'expired'
  return row.content ? 'active' : 'withdrawn'
}

export function modelContext({ language, purpose }: LetterInput, certificate: Certificate) {
  return { language, purpose, single_witness: certificate.witness_count === '1',
    has_unconfirmed_or_disputed: certificate.declared_count !== '0' || certificate.disputed_count !== '0' }
}
