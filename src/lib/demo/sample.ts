import { confirm, correct, record, type ClientId, type Method, type Payment } from './ledger'

// The shared sample of spec 012 (AC-5, AC-6). The database seed uses exactly these figures, so do not
// change them here without changing the seed. Everything is synthetic.
//
// Worker Marisol; clients Alba and Doña Luz. Period June 1 to November 30, 2026: 20 confirmed payments of
// COP 100,000 each (10,000,000 minor units), COP 2,000,000 in all. The clients alternate in date order,
// starting with Alba. Payment 2 (June 15, Doña Luz) was corrected: Marisol recorded COP 110,000, Doña Luz
// said it did not match and corrected it to COP 100,000 (version 2), and Marisol confirmed version 2.

export const periodFrom = '2026-06-01'
export const periodTo = '2026-11-30'
export const amountMinor = 10000000
export const sampleDates = [
  '2026-06-05', '2026-06-15', '2026-06-25',
  '2026-07-04', '2026-07-11', '2026-07-18', '2026-07-25',
  '2026-08-05', '2026-08-15', '2026-08-25',
  '2026-09-05', '2026-09-15', '2026-09-25',
  '2026-10-04', '2026-10-11', '2026-10-18', '2026-10-25',
  '2026-11-05', '2026-11-15', '2026-11-25',
] as const

export const sampleSummary = { count: sampleDates.length, total_minor: sampleDates.length * amountMinor, months: 6, clients: 2 }
export const correctedId = 'sample-02'
export const exerciseId = 'tour'
export const method: Method = 'cash'

/** The payment the judge records. A separate payment, dated after the period, so it never changes the sample. */
export const exercise = { id: exerciseId, client: 'luz' as ClientId, amount_minor: amountMinor, date: '2026-12-05', method }
// The simulated clock of the exercise (America/Bogota, 10:00 and 10:05 on the payment date).
export const exerciseTimes = { recorded: '2026-12-05T15:00:00Z', confirmed: '2026-12-05T15:05:00Z' }

const at = (date: string, time: string) => `${date}T${time}Z`

/** The 20 confirmed payments, built by replaying real 003 transitions. A fresh copy on every call. */
export function samplePayments(): Payment[] {
  let payments: Payment[] = []
  const apply = (outcome: { ok: boolean; payments: Payment[]; reason?: string }) => {
    if (!outcome.ok) throw new Error(`The demo sample broke spec 003: ${outcome.reason}`)
    payments = outcome.payments
  }
  sampleDates.forEach((date, index) => {
    const id = `sample-${String(index + 1).padStart(2, '0')}`
    const client: ClientId = index % 2 === 0 ? 'alba' : 'luz'
    if (id === correctedId) {
      apply(record(payments, { id, client, amount_minor: 11000000, date, method, actor: 'marisol', at: at(date, '20:10:00') }))
      apply(correct(payments, { id, version: 1, actor: client, amount_minor: amountMinor, at: at(date, '23:30:00') }))
      apply(confirm(payments, { id, version: 2, actor: 'marisol', at: '2026-06-16T14:05:00Z' }))
      return
    }
    apply(record(payments, { id, client, amount_minor: amountMinor, date, method, actor: 'marisol', at: at(date, '20:00:00') }))
    apply(confirm(payments, { id, version: 1, actor: client, at: at(date, '22:00:00') }))
  })
  return payments
}
