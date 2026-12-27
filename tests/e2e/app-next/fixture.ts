import type { Page } from '@playwright/test'
import { createLedger, type PersonId } from './ledger'

export const now = new Date('2026-12-10T15:00:00Z')
type Call = { name: string; body: Record<string, unknown> }

/** Opens the app as one person over the in-memory backend. `calls` holds every request to the data API. */
export async function openAs(page: Page, who: PersonId, { path = '/', seed = true, locale = 'en' as 'en' | 'es-CO' } = {}) {
  const ledger = createLedger({ now: () => now, seed, locale })
  const calls: Call[] = []
  /** Set by a test to answer (or drop) a request itself. Return true when it did. */
  const hook: { before?: (call: Call) => Promise<'drop' | 'drop-after' | void> } = {}
  await page.clock.setFixedTime(now)
  await page.addInitScript(value => localStorage.setItem('constancia.locale', value), locale)
  await page.route(/\/(auth|rest)\//, async route => {
    const request = route.request()
    const url = new URL(request.url())
    const name = url.pathname.split('/').at(-1)!
    let body: Record<string, unknown> = {}
    try { body = request.postDataJSON() ?? {} } catch { /* Not JSON. */ }
    if (url.pathname.startsWith('/rest/')) calls.push({ name, body })
    const outcome = await hook.before?.({ name, body })
    if (outcome === 'drop') return route.abort('internetdisconnected')
    const reply = ledger.handle(who, name, url.searchParams, body)
    if (outcome === 'drop-after') return route.abort('internetdisconnected')
    await route.fulfill({ status: reply.status, json: reply.json })
  })
  await page.goto(path)
  return { ledger, calls, hook, sent: (name: string) => calls.filter(call => call.name === name) }
}

export const as = (ledger: ReturnType<typeof createLedger>, who: PersonId, name: string, body: Record<string, unknown>) =>
  ledger.handle(who, name, new URLSearchParams(), body)
