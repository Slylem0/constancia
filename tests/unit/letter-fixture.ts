import type { Certificate } from '../../src/lib/verifier/certificate'

export const snapshot: Certificate = {
  demo: 'true', worker_name: 'María José Gutiérrez-Ñáñez', from_date: '2026-01-01',
  to_date: '2026-12-31', issued_on: '2027-01-01', expires_on: '2027-01-31',
  declared_count: '2', disputed_count: '1', witness_count: '1',
  witnesses: [{ display_name: 'Ana', signed_up_on: '2025-01-02', new_account: 'false' }],
  months: [{ month: '2026-01', confirmed_count: '1', totals_minor: { COP: '999999', USD: '888888' } }],
}
