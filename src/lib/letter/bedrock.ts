import { readFileSync } from 'node:fs'
import { Sha256 } from '@aws-crypto/sha256-js'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { SignatureV4 } from '@smithy/signature-v4'
import { maxOutputTokens, modelId, temperature } from './model-config'
import type { modelContext } from './types'

// A literal path so the bundler traces the file; the eval asserts it matches promptVersion.
const prompt = readFileSync(new URL('./prompt.v3.md', import.meta.url), 'utf8')
// Prefilled start of the assistant turn: forces a bare JSON object (no fences or preamble).
export const prefill = '{"subject":"'
// The prompt orders the keys subject, closing, paragraphs, so the first '"]' closes the last string
// of the object. Generation stops there and code adds the brackets: trailing tokens (a stray "]" or
// "}" seen live with v3 drafts) are never generated.
export const end = '"]'
export type Context = ReturnType<typeof modelContext>
export type Model = (context: Context, signal: AbortSignal) =>
  Promise<{ text: string; inputTokens: number; outputTokens: number }>

export function converseBody(context: Context) {
  return {
    system: [{ text: prompt }],
    messages: [{ role: 'user', content: [{ text: JSON.stringify(context) }] },
      { role: 'assistant', content: [{ text: prefill }] }],
    inferenceConfig: { maxTokens: maxOutputTokens, temperature, stopSequences: [end] },
  }
}

type ConverseResult = { output?: { message?: { content?: { text?: string }[] } }; stopReason?: string }

// Rebuilds the full model text: the prefill, the generated part and, when generation halted on the
// stop sequence, the final brace. Nova Lite echoes the token that matched the stop sequence (so the
// text ends in '"]' or, if that token was '"]}', is already complete) and may report 'end_turn';
// SDKs that strip the sequence report 'stop_sequence'. Nothing else is changed, and a draft with
// the wrong key order ('..."closing":"x"]') stays invalid JSON after the brace is added.
export function responseText(result: ConverseResult) {
  const text = prefill + (result.output?.message?.content?.[0]?.text ?? '')
  if (text.endsWith(end)) return text + '}'
  return result.stopReason === 'stop_sequence' ? text + end + '}' : text
}

export const callBedrock: Model = async (context, signal) => {
  const output = await invokeConverse(converseBody(context), signal)
  return { ...output, text: responseText({ output: { message: { content: [{ text: output.text }] } },
    stopReason: output.stopReason }) }
}

type ConverseBody = {
  system: { text: string }[]
  messages: { role: string; content: ({ text: string } |
    { image: { format: 'jpeg' | 'png'; source: { bytes: string } } })[] }[]
  inferenceConfig: { maxTokens: number; temperature: number; stopSequences?: string[] }
}

export type ConverseOutput = { text: string; stopReason?: string; inputTokens: number; outputTokens: number }

export async function invokeConverse(input: ConverseBody, signal: AbortSignal, requiredRegion?: string):
  Promise<ConverseOutput> {
  const region = process.env.BEDROCK_REGION
  const configuredId = process.env.BEDROCK_MODEL_ID
  if (!region || !/^[a-z]{2}-[a-z]+-\d$/.test(region) || configuredId !== modelId ||
    (requiredRegion && region !== requiredRegion)) {
    throw new Error('bedrock_config')
  }
  const hostname = `bedrock-runtime.${region}.amazonaws.com`
  const path = `/model/${encodeURIComponent(configuredId)}/converse`
  const signer = new SignatureV4({ region, service: 'bedrock', credentials: fromNodeProviderChain(),
    sha256: Sha256 })
  const body = JSON.stringify(input)
  const request = await signer.sign({ protocol: 'https:', hostname, path, method: 'POST', body,
    headers: { host: hostname, 'content-type': 'application/json' } })
  signal.throwIfAborted()
  const response = await fetch(`https://${hostname}${path}`, { method: request.method, headers: request.headers,
    body, cache: 'no-store', redirect: 'error', signal })
  if (!response.ok) throw new Error('bedrock_unavailable')
  const result = await response.json()
  const tokenCount = (value: unknown) =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
  const text = result.output?.message?.content?.[0]?.text
  const stopReason: unknown = result.stopReason
  return { text: typeof text === 'string' ? text : '', stopReason: typeof stopReason === 'string' ? stopReason : undefined,
    inputTokens: tokenCount(result.usage?.inputTokens), outputTokens: tokenCount(result.usage?.outputTokens) }
}
