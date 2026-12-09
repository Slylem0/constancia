import { readFileSync } from 'node:fs'
import { Sha256 } from '@aws-crypto/sha256-js'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { SignatureV4 } from '@smithy/signature-v4'
import { maxOutputTokens, modelId, temperature } from './model-config'
import type { modelContext } from './types'

const prompt = readFileSync(new URL('./prompt.v1.md', import.meta.url), 'utf8')
export type Context = ReturnType<typeof modelContext>
export type Model = (context: Context, signal: AbortSignal) =>
  Promise<{ text: string; inputTokens: number; outputTokens: number }>

export function converseBody(context: Context) {
  return {
    system: [{ text: prompt }],
    messages: [{ role: 'user', content: [{ text: JSON.stringify(context) }] }],
    inferenceConfig: { maxTokens: maxOutputTokens, temperature },
  }
}

export const callBedrock: Model = async (context, signal) => {
  const region = process.env.BEDROCK_REGION
  const configuredId = process.env.BEDROCK_MODEL_ID
  if (!region || !/^[a-z]{2}-[a-z]+-\d$/.test(region) || configuredId !== modelId) {
    throw new Error('bedrock_config')
  }
  const hostname = `bedrock-runtime.${region}.amazonaws.com`
  const path = `/model/${encodeURIComponent(configuredId)}/converse`
  const signer = new SignatureV4({ region, service: 'bedrock', credentials: fromNodeProviderChain(),
    sha256: Sha256 })
  const body = JSON.stringify(converseBody(context))
  const request = await signer.sign({ protocol: 'https:', hostname, path, method: 'POST', body,
    headers: { host: hostname, 'content-type': 'application/json' } })
  const response = await fetch(`https://${hostname}${path}`, { method: request.method, headers: request.headers,
    body, cache: 'no-store', redirect: 'error', signal })
  if (!response.ok) throw new Error('bedrock_unavailable')
  const result = await response.json()
  return { text: result.output?.message?.content?.[0]?.text ?? '',
    inputTokens: result.usage?.inputTokens ?? 0, outputTokens: result.usage?.outputTokens ?? 0 }
}
