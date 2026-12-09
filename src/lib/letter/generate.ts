import type { Model } from './bedrock'
import { modelId, modelTimeout, promptVersion } from './model-config'
import { letterText, template } from './render'
import { modelContext, type Draft, type LetterAction, type LetterInput, type Prose, type Reason } from './types'
import { validate, type Rule } from './validate'
import type { Certificate } from '../verifier/certificate'

type Log = Pick<Draft, 'constancia_id' | 'origin' | 'model_id' | 'prompt_version' | 'input_tokens' | 'output_tokens'> &
  { latency_ms: number; rejection_rules: Rule[] }
type Dependencies = { model: Model; enabled: boolean; quota: () => Promise<boolean>; log: (event: Log) => void }

async function withTimeout(model: Model, context: Parameters<Model>[0]) {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new DOMException('model_timeout', 'TimeoutError'))
          controller.abort()
        }, modelTimeout)
      }),
      model(context, controller.signal),
    ])
  } finally {
    clearTimeout(timer)
  }
}

export async function generateLetter(input: LetterInput, certificate: Certificate, digest: string, action: LetterAction,
  { model, enabled, quota, log }: Dependencies): Promise<Draft> {
  const start = performance.now()
  const rejects: Rule[] = []
  let prose: Prose | undefined
  let inputTokens = 0
  let outputTokens = 0
  let attempted = false
  let reason: Reason | null = 'rejected'
  if (action === 'standard') reason = 'standard'
  else if (!enabled) reason = 'disabled'
  else if (!await quota()) reason = 'quota'
  else {
    attempted = true
    const context = modelContext(input, certificate)
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const output = await withTimeout(model, context)
        inputTokens += output.inputTokens
        outputTokens += output.outputTokens
        let candidate: unknown
        try { candidate = JSON.parse(output.text) } catch { /* Invalid JSON fails schema validation. */ }
        const rule = validate(candidate)
        if (rule) {
          rejects.push(rule)
          continue
        }
        prose = candidate as Prose
        reason = null
        break
      } catch (error) {
        reason = error instanceof DOMException && error.name === 'TimeoutError' ? 'timeout' : 'unavailable'
        break
      }
    }
  }
  const origin = prose ? 'ai' : 'template'
  const usage = { input_tokens: inputTokens, output_tokens: outputTokens }
  log({ constancia_id: input.constancia_id, origin, model_id: attempted ? modelId : null,
    prompt_version: attempted ? promptVersion : null, ...usage,
    latency_ms: Math.round(performance.now() - start), rejection_rules: rejects })
  return { ...input, constancia_digest: digest, origin, model_id: prose ? modelId : null,
    prompt_version: prose ? promptVersion : null, ...usage, notice: reason,
    final_text: letterText(certificate, digest, input.language, prose ?? template(input.language), origin) }
}
