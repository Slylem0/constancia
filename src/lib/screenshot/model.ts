import { readFileSync } from 'node:fs'
import { invokeConverse } from '../letter/bedrock'
import { screenshotMaxOutputTokens } from '../letter/model-config'
import type { ModelImage } from './upload'
import { proposalSchema } from './proposal'

const prompt = readFileSync(new URL('./prompt.v1.md', import.meta.url), 'utf8')

export function screenshotBody(image: ModelImage) {
  return {
    system: [{ text: prompt }],
    messages: [{ role: 'user', content: [{ image: { format: image.format, source: { bytes: image.bytes.toString('base64') } } }] }],
    inferenceConfig: { maxTokens: screenshotMaxOutputTokens, temperature: 0 },
  }
}

export function readWithBedrock(image: ModelImage, signal: AbortSignal) {
  return invokeConverse(screenshotBody(image), signal, 'us-east-1')
}

export function parseModelProposal(text: string) {
  try {
    const result = proposalSchema.safeParse(JSON.parse(text))
    return result.success ? { proposal: result.data } : { reason: 'schema' as const }
  } catch {
    return { reason: 'invalid_json' as const }
  }
}
