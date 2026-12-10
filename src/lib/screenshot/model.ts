import { readFileSync } from 'node:fs'
import { invokeConverse } from '../letter/bedrock'
import { screenshotMaxOutputTokens } from '../letter/model-config'
import type { ModelImage } from './upload'
import { z } from 'zod'
import { amountMinor, currencies } from '../../components/payment-values'
import { proposalSchema } from './proposal'

const prompt = readFileSync(new URL('./prompt.v2.md', import.meta.url), 'utf8')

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

// Nova Lite wraps JSON in a Markdown fence despite the prompt (seen live): unwrap one whole fence only.
// What the model returns: the amount as shown, in major units.
const modelSchema = z.object({
  amount: z.union([z.string(), z.number()]).transform(String),
  currency: z.enum(currencies),
}).passthrough()

export function unfence(text: string) {
  return /^\s*```(?:json)?\s*\n([\s\S]*?)\n\s*```\s*$/i.exec(text)?.[1] ?? text
}

export function parseModelProposal(text: string) {
  try {
    const raw = modelSchema.safeParse(JSON.parse(unfence(text)))
    if (!raw.success) return { reason: 'schema' as const }
    // The model reads the amount as shown; code converts it to minor units (live, the model's own
    // conversion was off by 10x or 100x in 7 of 10 screenshots).
    const { amount, ...rest } = raw.data
    const result = proposalSchema.safeParse({ ...rest, amount_minor: amountMinor(amount, raw.data.currency) })
    return result.success ? { proposal: result.data } : { reason: 'schema' as const }
  } catch {
    return { reason: 'invalid_json' as const }
  }
}
