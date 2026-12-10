import { letterClient } from './letter'
import { maxUploadBytes } from '../screenshot/limits'
import type { ScreenshotProposal } from '../screenshot/proposal'

export async function screenshotEnabled(signal: AbortSignal) {
  const response = await fetch('/api/screenshot', { cache: 'no-store', signal })
  return response.ok && (await response.json()).enabled === true
}

export async function requestScreenshot(file: File, link: string, signal: AbortSignal) {
  if (file.size > maxUploadBytes || file.size === 0) throw new Error('screenshot.invalidFile')
  const { data } = await letterClient().auth.getSession()
  const token = data?.session?.access_token
  if (!token) throw new Error('screenshot.failed')
  const response = await fetch('/api/screenshot', {
    method: 'POST', cache: 'no-store', signal,
    headers: { authorization: `Bearer ${token}`, 'cache-control': 'no-store',
      'content-type': file.type, 'x-payment-link': link },
    body: file,
  })
  if (response.status === 429) throw new Error('screenshot.limit')
  if (response.status === 413 || response.status === 415) throw new Error('screenshot.invalidFile')
  if (!response.ok) throw new Error('screenshot.failed')
  return await response.json() as ScreenshotProposal
}
