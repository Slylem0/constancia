import { currentVersion, statusOf, type Payment } from './ledger'

export type Month = {
  /** `YYYY-MM`. */
  month: string
  /** Newest first. */
  payments: Payment[]
  confirmed: number
  confirmed_minor: number
}

/** Groups the list by month, newest first, with the confirmed subtotal of each (DESIGN section 6). */
export function groupByMonth(payments: Payment[]): Month[] {
  const sorted = [...payments].sort((a, b) =>
    currentVersion(b)!.date.localeCompare(currentVersion(a)!.date) || b.id.localeCompare(a.id))
  const months: Month[] = []
  for (const payment of sorted) {
    const version = currentVersion(payment)!
    const key = version.date.slice(0, 7)
    let group = months.at(-1)
    if (group?.month !== key) {
      group = { month: key, payments: [], confirmed: 0, confirmed_minor: 0 }
      months.push(group)
    }
    group.payments.push(payment)
    if (statusOf(payment) === 'confirmed') {
      group.confirmed += 1
      group.confirmed_minor += version.amount_minor
    }
  }
  return months
}
