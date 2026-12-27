import { expect, test } from '@playwright/test'
import { snapshot } from '../unit/letter-fixture'

const id = '763612e1-ea34-4549-9105-e730ae45d786'
const worker = { id: 'letter-worker', email: 'letter@example.test', emailVerified: true }
const digest = 'c321'.repeat(16)
const final = 'Mi constancia de pagos\n\nA quien corresponda:\n\nMe llamo María José Gutiérrez-Ñáñez.'

for (const unavailable of [false, true]) {
  test(`AC-1/6/13/14/17/20/21 opens a ${unavailable ? 'device fallback' : 'stored letter'} and gates exports`, async ({ page }, info) => {
    let status = 'active'
    let reviewed = false
    let calls = 0
    const session = { user: worker, session: { id: 'session', userId: worker.id, token: 'mock', expiresAt: '2099-01-01T00:00:00Z' } }
    const row = () => ({ id, status, short_code: 'C321-C321-C321-C321', from_date: snapshot.from_date,
      to_date: snapshot.to_date, witnesses: snapshot.witnesses, expires_at: status === 'expired' ? '2026-12-08T00:00:00Z' : '2099-01-01T00:00:00Z',
      witness_withdrawal: false })
    const stored = () => ({ id, final_text: final, notice: 'disabled',
      reviewed_at: reviewed ? '2026-12-09T00:00:00Z' : null })
    await page.addInitScript(() => {
      const capture = { shared: '', printed: '' }
      Object.assign(window, { letterCapture: capture })
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (data: ShareData) => {
        capture.shared = data.text ?? ''
      } })
      const original = Element.prototype.append
      Element.prototype.append = function (...nodes: (Node | string)[]) {
        original.apply(this, nodes)
        for (const node of nodes) {
          if (node instanceof HTMLIFrameElement && node.contentWindow) {
            node.contentWindow.print = () => { capture.printed = node.contentDocument?.querySelector('main')?.textContent ?? '' }
          }
        }
      }
    })
    await page.route(/\/(auth|rest)\//, async route => {
      const name = new URL(route.request().url()).pathname.split('/').at(-1)
      const reply = (json: unknown) => route.fulfill({ json })
      switch (name) {
        case 'get-session': return reply(session)
        case 'token': {
          const claims = Buffer.from(JSON.stringify({ sub: worker.id, email: worker.email, exp: 4102444800 })).toString('base64url')
          return reply({ token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` })
        }
        case 'my_profile': return reply([{ user_id: worker.id, name: 'Emily Carter', locale: 'en', time_zone: 'America/Bogota' }])
        case 'list_certificates': return reply([row()])
        case 'link': return reply([])
        case 'payment': return reply([])
        case 'certificate': return reply([{ worker_id: worker.id, content: JSON.stringify(snapshot), digest,
          expires_at: row().expires_at, revoked_at: status === 'revoked' ? '2026-12-09T00:00:00Z' : null, withdrawn_at: null }])
        case 'find_letter': return reply(stored())
        case 'review_letter': {
          reviewed = true
          return reply('2026-12-09T00:00:00Z')
        }
        case 'revoke_certificate': { status = 'revoked'; return reply('2026-12-09T00:00:00Z') }
        default: return reply(null)
      }
    })
    await page.route('**/api/letter', async route => {
      calls++
      expect(route.request().postDataJSON()).toEqual({ constancia_id: id, language: 'es-CO', purpose: 'rent' })
      expect(route.request().headers().authorization).toMatch(/^Bearer ey/)
      if (status === 'expired') return route.fulfill({ status: 409 })
      if (unavailable) return route.fulfill({ status: 503 })
      return route.fulfill({ json: stored() })
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'My certificates' }).click()
    await page.getByRole('button', { name: 'Write a letter' }).click()
    await page.getByLabel('Letter language').selectOption('es-CO')
    await page.getByRole('button', { name: 'Escribir una carta' }).click()
    await expect(page.getByText('Borrador: revísala antes de compartirla')).toBeVisible()
    expect(calls).toBe(1)
    if (unavailable) await expect(page.getByText('Texto estándar · La carta se preparó en tu dispositivo.')).toBeVisible()
    const expected = unavailable ? await page.getByText(/A quien corresponda/).textContent() : final
    expect(expected).toContain('A quien corresponda:')
    const share = page.getByRole('button', { name: 'Compartir', exact: true })
    const print = page.getByRole('button', { name: 'Imprimir', exact: true })
    await expect(page.getByRole('button', { name: 'Copiar carta' })).toBeDisabled()
    await expect(share).toBeDisabled()
    await expect(print).toBeDisabled()
    const screenshots = process.env.CONSTANCIA_SCREENSHOTS
    if (screenshots) await page.screenshot({
      path: `${screenshots}/${info.project.name}-letter-${unavailable ? 'fallback' : 'draft'}.png`, fullPage: true,
    })
    await page.getByRole('button', { name: 'La leí y está bien' }).click()
    await expect(share).toBeEnabled()
    await share.click()
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'letterCapture').shared)).toBe(expected)
    await print.click()
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'letterCapture').printed)).toBe(expected)
    expect(reviewed).toBe(!unavailable)
    if (!unavailable) {
      await page.getByRole('button', { name: 'Escribir una carta' }).click()
      await expect(page.getByRole('button', { name: 'Escribir otra' })).toBeVisible()
      await expect(page.getByText(/límite de IA de hoy/)).toHaveCount(0)
      status = 'revoked'
      await share.click()
      await expect(page.getByText(/La constancia de esta carta se revocó el/)).toBeVisible()
      await expect(print).toBeDisabled()
      status = 'expired'
      await page.getByRole('button', { name: 'Escribir una carta' }).click()
      await expect(page.getByText(/La constancia de esta carta venció el/)).toBeVisible()
      await expect(share).toBeDisabled()
      await expect(print).toBeDisabled()
    }
  })
}

test('the daily letter row limit is localized and does not open the device fallback', async ({ page }) => {
  await page.route(/\/(auth|rest)\//, async route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1)
    const session = { user: worker, session: { id: 'session', userId: worker.id, token: 'mock',
      expiresAt: '2099-01-01T00:00:00Z' } }
    const claims = Buffer.from(JSON.stringify({ sub: worker.id, exp: 4102444800 })).toString('base64url')
    const replies = {
      'get-session': session, token: { token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` },
      my_profile: [{ user_id: worker.id, name: 'Emily Carter', locale: 'en', time_zone: 'America/Bogota' }],
      list_certificates: [{ id, status: 'active', short_code: 'C321-C321-C321-C321', from_date: snapshot.from_date,
        to_date: snapshot.to_date, witnesses: snapshot.witnesses, expires_at: '2099-01-01T00:00:00Z',
        witness_withdrawal: false }],
      link: [], payment: [],
    }
    if (name === 'certificate') throw new Error('A rate-limited request must not fetch a device fallback')
    await route.fulfill({ json: replies[name as keyof typeof replies] ?? null })
  })
  await page.route('**/api/letter', route => route.fulfill({ status: 429 }))
  await page.goto('/')
  await page.getByRole('button', { name: 'My certificates' }).click()
  await page.getByRole('button', { name: 'Write a letter' }).click()
  await page.getByRole('button', { name: 'Write a letter' }).click()
  await expect(page.getByText('You’ve reached today’s limit of 20 new letters. You can still open saved letters.')).toBeVisible()
  await page.getByLabel('Letter language').selectOption('es-CO')
  await page.getByRole('button', { name: 'Escribir una carta' }).click()
  await expect(page.getByText('Alcanzaste el límite de 20 cartas nuevas de hoy. Aún puedes abrir las cartas guardadas.')).toBeVisible()
})
