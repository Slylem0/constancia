export const modelId = 'amazon.nova-lite-v1:0'
export const promptVersion = 'v3'
export const temperature = 0.3
export const maxOutputTokens = 700
export const modelTimeout = 10_000
export const screenshotMaxOutputTokens = 128

export function isAiEnabled() {
  return process.env.AI_ENABLED === 'true'
}
