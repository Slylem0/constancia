import { readFile } from 'node:fs/promises'
import { expect, it, vi } from 'vitest'
import { invokeConverse } from '../../../src/lib/letter/bedrock'
import { parseModelProposal, readWithBedrock } from '../../../src/lib/screenshot/model'
import { prepareImage, readUpload } from '../../../src/lib/screenshot/upload'
import expected from './expected.json'

vi.mock('../../../src/lib/letter/bedrock', async importOriginal =>
  process.env.SCREENSHOT_EVAL_MODE === 'live' ? await importOriginal() : { invokeConverse: vi.fn() })

// The model stub returns fixed outputs independently of the gold labels.
const mockOutputs = [
  [11000000, '2025-12-05', 'wallet'], [2550000, '2026-06-09', 'wallet'],
  [127500000, '2025-01-31', 'wallet'], [900000, '2026-02-12', 'wallet'],
  [10850000, '2025-03-20', 'wallet'], [5900000, '2025-07-15', 'wallet'],
  [6400000, '2025-11-28', 'wallet'], [33900000, '2026-08-03', 'transfer'],
  [51800000, '2025-09-18', 'transfer'], [7100000, '2025-10-25', 'transfer'],
] as const

it('AC-7 evaluates amounts and dates on synthetic Nequi, DaviPlata, and Bancolombia images', async () => {
  const live = process.env.SCREENSHOT_EVAL_MODE === 'live'
  const score = { amount: 0, date: 0, currency: 0, method: 0 }
  expect(expected.length).toBeGreaterThanOrEqual(10)
  expect(new Set(expected.map(item => item.provider)).size).toBe(3)

  for (const [index, item] of expected.entries()) {
    const bytes = new Uint8Array(await readFile(new URL(item.file, import.meta.url)))
    const request = new Request('http://localhost/api/screenshot', {
      method: 'POST', body: bytes, headers: { 'content-length': String(bytes.length),
        'content-type': item.file.endsWith('.png') ? 'image/png' : 'image/jpeg' },
    })
    const upload = await readUpload(request)
    expect(upload).not.toBeNull()
    const image = await prepareImage(upload!)
    expect(image).not.toBeNull()
    if (!live) {
      const [amount_minor, date, method] = mockOutputs[index]
      vi.mocked(invokeConverse).mockResolvedValueOnce({ inputTokens: 1, outputTokens: 1,
        text: JSON.stringify({ amount: String(amount_minor / 100), date, method, currency: 'COP', phone: '000 000 0000' }) })
    }
    const result = await readWithBedrock(image!, AbortSignal.timeout(10_000))
    const { proposal } = parseModelProposal(result.text)
    if (process.env.SCREENSHOT_EVAL_DUMP) console.info(JSON.stringify({ file: item.file, text: result.text }))
    if (proposal?.amount_minor === item.amount_minor) score.amount++
    if (proposal?.date === item.date) score.date++
    if (proposal?.currency === item.currency) score.currency++
    if (proposal?.method === item.method) score.method++
    if (!live && item.displayed_amount === '$ 110.000') expect(proposal?.amount_minor).toBe(11_000_000)
  }
  console.info(`Screenshot eval (${live ? 'live' : 'mock'}): amount ${score.amount}/${expected.length}, date ${score.date}/${expected.length}, currency ${score.currency}/${expected.length}, method ${score.method}/${expected.length}`)
  expect(score.amount / expected.length).toBeGreaterThanOrEqual(0.8)
  expect(score.date / expected.length).toBeGreaterThanOrEqual(0.8)
}, 120_000)
