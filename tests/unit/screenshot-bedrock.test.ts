import { afterEach, expect, it, vi } from 'vitest'
import { readWithBedrock } from '../../src/lib/screenshot/model'

vi.mock('@aws-sdk/credential-providers', () => ({
  fromNodeProviderChain: () => async () => ({ accessKeyId: 'unit-test', secretAccessKey: 'unit-test' }),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('AC-8 calls Converse using the shared Nova Lite pin and rejects another model before any call', async () => {
  const fetch = vi.fn(async () => Response.json({
    output: { message: { content: [{ text: '{}' }] } }, usage: { inputTokens: 4, outputTokens: 2 },
  }))
  vi.stubGlobal('fetch', fetch)
  vi.stubEnv('BEDROCK_REGION', 'us-east-1')
  vi.stubEnv('BEDROCK_MODEL_ID', 'amazon.nova-lite-v1:0')
  const image = { format: 'jpeg' as const, bytes: Buffer.from([1, 2, 3]) }
  const signal = AbortSignal.timeout(1_000)
  await expect(readWithBedrock(image, signal)).resolves.toEqual({ text: '{}', inputTokens: 4, outputTokens: 2 })
  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    'https://bedrock-runtime.us-east-1.amazonaws.com/model/amazon.nova-lite-v1%3A0/converse',
    expect.objectContaining({ method: 'POST', cache: 'no-store', redirect: 'error', signal }),
  )
  vi.stubEnv('BEDROCK_MODEL_ID', 'amazon.nova-pro-v1:0')
  await expect(readWithBedrock(image, signal)).rejects.toThrow('bedrock_config')
  expect(fetch).toHaveBeenCalledTimes(1)
})
