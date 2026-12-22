import type { Certificate } from './certificate'

export function confirmedTotals(months: Certificate['months']) {
  let count = 0n
  const amounts = new Map<string, bigint>()
  for (const month of months) {
    count += BigInt(month.confirmed_count)
    for (const [currency, minor] of Object.entries(month.totals_minor)) {
      amounts.set(currency, (amounts.get(currency) ?? 0n) + BigInt(minor))
    }
  }
  return { count, amounts }
}
