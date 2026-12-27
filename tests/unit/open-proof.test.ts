import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { expect, it, vi } from 'vitest'
import { openFile, encode, type Keys } from '../../src/lib/proof/check'
import { inspect, read, matchesFile } from '../../src/lib/proof/summary'
import { fingerprint } from '../../src/lib/verifier/integrity'
import { verify } from '../../tools/verify/verify.mjs'

const dir = 'tools/verify/vectors/'
const load = (name: string) => readFileSync(dir + name, 'utf8')
const pins: Keys = JSON.parse(load('pins.json'))
const sample = load('sample.json')
const qr = load('qr.txt').trim()

it('020 AC-1 documents the sample pin, digest and byte limits', async () => {
  const doc = readFileSync('docs/format/certificate-v1.md', 'utf8')
  for (const value of [pins.sample, await fingerprint(encode(JSON.parse(sample).content)), '65536', '682', '320', '86400000']) {
    expect(doc).toContain(value)
  }
})

it('020 AC-2 runs standalone with only local reads', () => {
  const flag = Number(process.versions.node.split('.')[0]) >= 23 ? '--permission' : '--experimental-permission'
  const run = (...args: string[]) => spawnSync(process.execPath,
    [flag, '--allow-fs-read=tools/verify', 'tools/verify/verify.mjs', ...args], { encoding: 'utf8' })
  for (const input of [dir + 'sample.json', qr]) {
    const result = run(input)
    expect(result.status, result.stderr).toBe(0)
    expect(result.stdout).toMatch(/sample/i)
    expect(result.stdout).toContain('Marisol')
    expect(result.stdout).toContain('no production key')
  }
  expect(run(qr + '=').status).toBe(1)
  expect(run(dir + 'missing').status).toBe(2)
  expect(run().status).toBe(2)
})

const vectors: { name: string; file?: string; repeat?: number; fragment?: string; now: number; expected: string }[] =
  JSON.parse(load('cases.json'))

it.each(vectors)('020 AC-3 agrees on $name', async ({ name, file, repeat = 1, fragment, now, expected }) => {
  const clock = vi.spyOn(Date, 'now')
  try {
    clock.mockReturnValue(now)
    const input = fragment ?? Buffer.concat(Array(repeat).fill(Buffer.from(file ?? '', 'base64url')))
    const result = await verify(input, pins, now)
    expect(result.status, name).toBe(expected)
    if (typeof input === 'string') {
      expect(await inspect(input, pins, now), name).toBe(expected)
      if (expected !== 'invalid') {
        const data = read(input)
        expect(result.digest).toBe(data.digest)
        expect(result.expiry).toBe(data.expiry)
        expect(result.details).toContain(data.name)
      }
    } else {
      const opened = await openFile(new Blob([input]), pins)
      expect(opened.result, name).toBe(expected)
      if (opened.file) {
        const digest = await fingerprint(encode(opened.file.content))
        expect(result.digest).toBe(digest)
        expect(result.expiry).toBe(Date.parse(opened.file.expiresAt))
        const scan = read(qr.split('#')[1])
        expect(result.digest === scan.digest && result.expiry === scan.expiry)
          .toBe(matchesFile(scan, digest, opened.file.expiresAt))
      }
    }
  } finally { clock.mockRestore() }
})
