import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { readPayment } from '../../../src/lib/say/read'

for (const split of ['dev', 'holdout'])
  test('AC-6 ' + split, () => {
    const rows = readFileSync(new URL('./' + split + '.psv', import.meta.url), 'utf8')
      .trim()
      .split('\n')
    expect(rows.length).toBe(split === 'dev' ? 150 : 40)
    const stats = () => ({ exact: 0, wrong: 0, empty: 0 })
    const report = { amount: stats(), date: stats(), method: stats(), payer: stats() }
    const probeMisses: number[] = []
    for (const [index, row] of rows.entries()) {
      const columns = row.split('|')
      expect(columns, split + ' row ' + (index + 1)).toHaveLength(5)
      const [sentence, amount, day, method, payer] = columns
      expect(['', 'cash', 'wallet', 'transfer']).toContain(method)
      expect(['', 'a', 'l']).toContain(payer)
      expect(day).toMatch(/^(?:0[1-9]|1[0-9]|2[0-5])?$/)
      expect(amount).toMatch(/^(?:[1-9][0-9]*)?$/)
      const labels = { amount, date: day && '2026-12-' + day, method, payer }
      expect(sentence).toBeTruthy()
      const result = readPayment(
        sentence,
        [
          { id: 'a', name: 'Ana' },
          { id: 'l', name: 'Doña Luz' },
        ],
        new Date('2026-12-26T01:00Z'),
      )
      for (const field of Object.keys(report) as (keyof typeof report)[]) {
        const actual = String(result[field]?.value ?? '')
        const score = report[field]
        if (split === 'dev' && index >= 120 && actual !== labels[field]) probeMisses.push(index - 119)
        if (actual === labels[field]) {
          score.exact++
          if (!actual) score.empty++
        } else if (actual) {
          score.wrong++
          console.log(sentence, field, actual, labels[field])
        }
      }
    }
    console.log(split, report, probeMisses)
    if (process.env.SAY_REPORT_DIR)
      writeFileSync(
        process.env.SAY_REPORT_DIR + '/' + split + '.json',
        JSON.stringify({ report, probeMisses }),
      )
    expect(report.amount.wrong).toBe(0)
  })
