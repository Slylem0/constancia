import { expect, test } from 'vitest'
import { parseRequest, completeMonths, sampleSheet, validRange, bogotaDay } from '../../src/lib/ask/request'

test('AC-2 exact grammar and time bounds', () => {
  const hash = '#v2.20260601.20261130.3.1800000000'
  const period = {from:'2026-06-01',to:'2026-11-30'}
  expect(parseRequest(hash, 1800000000000)).toMatchObject(period)
  for (const bad of ['', hash+'?next=/', hash+'.yes', hash+'x'.repeat(100), hash+'\n',
    hash.replace('0601','0631'), hash.replace('0601','1201'),hash.replace('.3.', '.8.'),
    hash.replace('v2','v3'),hash.replace('6','%36'), '#v1.6.3.1800000000'])
    expect(parseRequest(bad, 1800000000000)).toBeNull()
  expect(parseRequest(hash, 1799999700000)).toMatchObject(period)
  expect(parseRequest(hash, 1799999699999)).toBeNull()
  expect(parseRequest(hash, 1800259200000)).toBeNull()
})

test('AC-1/2 month ends, leap years and Bogotá midnight',()=>{
  const today = bogotaDay(Date.parse('2026-03-01T04:59:00Z'))
  expect(today).toBe('2026-02-28')
  expect(completeMonths(today,6)).toEqual({from:'2025-08-01',to:'2026-01-31'})
  expect(completeMonths('2024-03-31',3)).toEqual({from:'2023-12-01',to:'2024-02-29'})
  for (const [from,to,ok] of [
    ['2023-02-29','2023-03-01',false],['2024-02-29','2024-02-29',true],
    ['2025-02-28','2026-01-31',true],['2025-02-28','2026-02-01',false],
    ['2026-02-28','2026-03-01',false],['0000-01-01','0000-02-01',false],
  ] as const) expect(validRange({from,to},today)).toBe(ok)
})

test('AC-2 same question across months',()=>{
  const start = Date.parse('2026-12-31T23:00Z')
  const hash = '#v2.20260217.20261230.3.'+start/1000
  const first = parseRequest(hash,start)
  expect(first).toMatchObject({from:'2026-02-17',to:'2026-12-30'})
  expect(parseRequest(hash,start+86400000)).toEqual(first)
})

test('AC-4 both endpoints included, outside payments and people excluded',()=>{
  const range = {from:'2026-06-15',to:'2026-07-04'}
  const sheet = sampleSheet(range,['alba','luz'])
  expect(sheet.months.map(m=>m.totals_minor.USD)).toEqual(['20000','10000'])
  expect(sampleSheet(range,['luz']).months.map(m=>m.confirmed_count)).toEqual(['1','1'])
  expect(sampleSheet({...range,to:range.from},['alba','luz']).witness_count).toBe('1')
})
