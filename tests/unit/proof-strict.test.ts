import { expect, it } from 'vitest'
import { encode, openFile, type Keys } from '../../src/lib/proof/check'
import { inspect } from '../../src/lib/proof/summary'

const base64url = (data: ArrayBuffer | Uint8Array) => Buffer.from(data as ArrayBuffer).toString('base64url')

async function signer() {
  const pair = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']) as CryptoKeyPair
  const key = base64url(await crypto.subtle.exportKey('raw', pair.publicKey))
  return { key, sign: (data: Uint8Array<ArrayBuffer>) => crypto.subtle.sign('Ed25519', pair.privateKey, data) }
}

it('015 AC-13 a sample signature never passes as a real certificate through an unusual key ID', async () => {
  const { key, sign } = await signer()
  const keys: Keys = { sample: key }
  const content = { worker_name: 'Emily Carter', issued_on: '2026-12-01', months: [] }
  const check = async (kid: unknown, demo?: string) => {
    const body = { version: 'constancia-1', kid, content: demo ? { ...content, demo } : content, expiresAt: '2099-01-01T00:00:00Z' }
    const signature = base64url(await sign(new TextEncoder().encode(encode(body as never))))
    return (await openFile(new Blob([encode({ ...body, signature } as never)]), keys)).result
  }
  expect(await check('sample', 'true')).toBe('sample')
  for (const kid of ['sample', ['sample'], [['sample']], null, 0]) expect(await check(kid)).toBe('invalid')
})

it('015 AC-12 a signed QR date after the year 9999 is invalid', async () => {
  const { key, sign } = await signer()
  const make = async (issued: number) => {
    const body = Buffer.alloc(75)
    body[0] = 1
    body.writeInt32BE(20000, 34)
    body.writeInt32BE(20030, 38)
    body.writeBigUInt64BE(BigInt(Date.parse('2099-01-01T00:00:00Z')), 46)
    body[54] = 1
    body.writeInt32BE(issued, 55)
    body.write('COP', 59, 'latin1')
    body.writeUInt16BE(3, 70)
    body.write('Ana', 72)
    return inspect(base64url(Buffer.concat([body, Buffer.from(await sign(new Uint8Array(body)))])), { sample: key })
  }
  expect(await make(20440)).toBe('sample')
  expect(await make(2932897)).toBe('invalid')
})
