import type { Certificate } from '../../src/lib/verifier/certificate'

/** Spec 013 "Certificate content": the AC-18 vector, three confirmed payments, two of them with a reference. */
export const referenceVector = '{"declared_count":"0","disputed_count":"0","expires_on":"2027-02-08","from_date":"2026-12-01","issued_on":"2027-01-09","months":[{"confirmed_count":"2","month":"2026-12","totals_minor":{"COP":"20000000"}},{"confirmed_count":"1","month":"2027-01","totals_minor":{"COP":"10000000"}}],"references":[{"amount_minor":"10000000","currency":"COP","paid_on":"2026-12-05","reference":"4821"},{"amount_minor":"10000000","currency":"COP","paid_on":"2027-01-09","reference":"M7K2"}],"to_date":"2027-01-09","witness_count":"1","witnesses":[{"display_name":"Margaret Collins","new_account":"false","signed_up_on":"2026-11-02"}],"worker_name":"Emily Carter"}'

export const withReferences = (): Certificate => JSON.parse(referenceVector)

/** The same certificate issued without the option. */
export function withoutReferences(): Certificate {
  const certificate = withReferences()
  delete certificate.references
  return certificate
}
