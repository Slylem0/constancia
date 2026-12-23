import type { Certificate } from './certificate'
import { confirmedTotals } from './totals'

/**
 * Spec 013 AC-21 and AC-22, computed only from verified content, like the totals (spec 006 AC-18): the list,
 * its length, the confirmed payments of the period, and each ending that appears more than once, in order of
 * first appearance.
 */
export function referenceSummary(certificate: Certificate) {
  const entries = certificate.references ?? []
  const seen = new Map<string, number>()
  for (const { reference } of entries) seen.set(reference, (seen.get(reference) ?? 0) + 1)
  return {
    entries,
    count: BigInt(entries.length),
    total: confirmedTotals(certificate.months).count,
    repeated: Array.from(seen).filter(([, times]) => times > 1).map(([reference]) => reference),
  }
}
