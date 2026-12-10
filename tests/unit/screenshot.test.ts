import { randomBytes } from 'node:crypto'
import sharp from 'sharp'
import { expect, it } from 'vitest'
import { proposalSchema } from '../../src/lib/screenshot/proposal'
import { prepareImage, readUpload } from '../../src/lib/screenshot/upload'
import { screenshotBody } from '../../src/lib/screenshot/model'
import { withinDeadline } from '../../src/lib/screenshot/deadline'

const valid = { amount_minor: 11000000, currency: 'COP', date: '2025-12-05', method: 'wallet' }

it('AC-5/9/10 validates canonical payment fields and strips all other keys', () => {
  expect(proposalSchema.parse({ ...valid, name: 'Private', phone: 'Private', account: 'Private' })).toEqual(valid)
  for (const invalid of [{ date: '2025-02-29' }, { amount_minor: 55 }, { currency: 'XYZ' }, { method: 'Nequi' }]) {
    expect(proposalSchema.safeParse({ ...valid, ...invalid }).success).toBe(false)
  }
})

it('AC-3 rejects oversize or unframed bodies before reading and checks the actual length and signature', async () => {
  for (const length of ['5000001', '', '4', '5']) {
    const request = new Request('http://localhost', {
      method: 'POST', headers: { 'content-length': length, 'content-type': 'image/png' },
      body: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]),
    })
    await expect(readUpload(request)).resolves.toBeNull()
    if (length === '5000001' || !length) expect(request.bodyUsed).toBe(false)
  }
})

it('AC-1/3 accepts an upload over the Bedrock image limit and re-encodes it in memory', async () => {
  const width = 1250
  const height = 1250
  const pixels = randomBytes(width * height * 3)
  const png = await sharp(pixels, { raw: { width, height, channels: 3 } }).png().toBuffer()
  expect(png.length).toBeGreaterThan(3_750_000)
  expect(png.length).toBeLessThanOrEqual(5_000_000)
  const request = new Request('http://localhost', {
    method: 'POST', headers: { 'content-length': String(png.length), 'content-type': 'image/png' },
    body: new Uint8Array(png),
  })
  const uploaded = await readUpload(request)
  expect(uploaded).toEqual(png)
  const normalized = await prepareImage(uploaded!)
  expect(normalized?.format).toBe('jpeg')
  expect(normalized?.bytes.length).toBeLessThanOrEqual(3_750_000)
})

it('AC-8 builds an image-only user message with the versioned prompt and an explicit token cap', () => {
  const body = screenshotBody({ format: 'jpeg', bytes: Buffer.from([1, 2, 3]) })
  expect(body.inferenceConfig.maxTokens).toBe(128)
  expect(body.messages).toEqual([{ role: 'user', content: [{ image: { format: 'jpeg', source: { bytes: 'AQID' } } }] }])
  expect(body.system[0].text).toContain('amount_minor, currency, date and method')
})

it('AC-5 ends the wait even when the model ignores cancellation', async () => {
  const signal = AbortSignal.timeout(10)
  await expect(withinDeadline(new Promise(() => {}), signal)).rejects.toMatchObject({ name: 'TimeoutError' })
})
