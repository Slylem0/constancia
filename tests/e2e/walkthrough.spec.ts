import { mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { devices, expect, test, type Browser, type Page } from '@playwright/test'
import { canonicalize } from '../../src/lib/verifier/integrity'

// First-user walkthrough (docs/product/research/walkthrough-2026-12-10.md).
// One stateful mock backend shared by three browser contexts: Marisol (worker), Doña Luz (payer, the
// witness) and a landlord who only opens the certificate link. Every step is captured at 360 px in es-CO.

const marisol = { id: 'worker', email: 'marisol@example.test', emailVerified: true }
const luz = { id: 'witness', email: 'luz@example.test', emailVerified: true }
const users = [marisol, luz]
const inviteToken = 'qjFgYUqaKHLOUqw-IKOdP7K7llCJa99Q'
const certificateToken = 'qjFgYUqaKHLOUqw-IKOdP7K7llCJa99QxYz012345_A'
const shots = 'test-results/walkthrough'
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date())

type Row = Record<string, unknown>

function backend() {
  const profiles = new Map<string, Row>()
  const writes: { name: string; body: Row }[] = []
  let link: Row | undefined
  let payment: { id: string; versions: Row[] } | undefined
  let certificate: { content: string; digest: string } | undefined

  const linkRow = () => link && { ...link, worker: { name: profiles.get('worker')?.name } }
  const paymentRow = () => payment && { id: payment.id, link: linkRow(), payment_version: payment.versions }

  async function attach(page: Page) {
    let user: typeof marisol | undefined
    await page.route(/\/(auth|rest)\//, async route => {
      const request = route.request()
      const name = new URL(request.url()).pathname.split('/').at(-1)!
      const url = new URL(request.url())
      const body = request.postDataJSON() as Row | null
      const origin = request.headers().origin
      const cors = origin ? {
        'access-control-allow-origin': origin,
        'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? '*',
        'access-control-allow-methods': 'GET, POST, OPTIONS',
      } : undefined
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
      const reply = (json: unknown, status = 200) =>
        route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(json) })
      const session = () => user ? {
        user, session: { id: 'session', userId: user.id, token: 'mock', expiresAt: '2099-01-01T00:00:00Z' },
      } : null
      switch (name) {
        case 'methods': return reply({ magicLink: false, emailOtp: true, social: [] })
        case 'get-session': return reply(session())
        case 'token': {
          if (!user) return reply(null, 401)
          const claims = Buffer.from(JSON.stringify({ sub: user.id, email: user.email, exp: 4102444800 })).toString('base64url')
          return reply({ token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` })
        }
        case 'send-verification-otp': return reply({ success: true })
        case 'email-otp':
          if (body?.otp !== '123456') return reply({ code: 'INVALID_OTP', message: 'Invalid OTP' }, 400)
          user = users.find(entry => entry.email === body.email) ?? marisol
          return reply(session())
        case 'sign-out': user = undefined; return reply({ success: true })
        case 'my_profile': return reply(user && profiles.has(user.id) ? [profiles.get(user.id)] : [])
        case 'link': return reply(link && (link.worker_id === user?.id || link.witness_id === user?.id) ? [linkRow()] : [])
        case 'payment':
          if (!payment) return reply(url.searchParams.has('id') ? null : [])
          return reply(url.searchParams.has('id') ? paymentRow() : [paymentRow()])
        case 'preview_invitation':
          return reply([{ worker_name: profiles.get('worker')?.name, display_name: link?.display_name, expires_at: '2099-01-01T00:00:00Z' }])
        case 'list_certificates':
          return reply(certificate ? [{
            id: 'certificate', status: 'active', short_code: certificate.digest.slice(0, 16).toUpperCase().match(/.{4}/g)!.join('-'),
            from_date: today.slice(0, 7) + '-01', to_date: today, witnesses: JSON.parse(certificate.content).witnesses,
            expires_at: new Date(Date.now() + 30 * 864e5).toISOString(), witness_withdrawal: false,
          }] : [])
        case 'verify_certificate':
          return reply(certificate ? { status: 'active', ...certificate, chain_intact: true } : { status: 'not_found' })
      }
      if (body) writes.push({ name, body })
      const iso = new Date().toISOString()
      switch (name) {
        case 'create_profile':
          profiles.set(user!.id, { user_id: user!.id, name: body?.name, locale: body?.locale, time_zone: body?.time_zone })
          return reply(null)
        case 'update_profile':
          profiles.set(user!.id, { ...profiles.get(user!.id), ...body })
          return reply(null)
        case 'invite_witness':
          link = { id: 'link', worker_id: user!.id, witness_id: null, display_name: body?.display_name, status: 'invited', created_at: iso, accepted_at: null }
          return reply(inviteToken)
        case 'accept_invitation':
          link = { ...link, witness_id: user!.id, status: 'active', accepted_at: iso }
          return reply(null)
        case 'record_payment':
          payment = { id: 'payment', versions: [{
            id: 'v1', version_number: 1, amount_minor: body?.amount_minor, currency: body?.currency, payment_date: body?.paid_on,
            method: body?.method, author_id: user!.id, created_at: iso, hash: 'hash-v1',
            confirmation: [{ signer_id: user!.id, role: 'worker', decision: 'confirm', created_at: iso }],
          }] }
          return reply('payment')
        case 'respond_to_version':
          (payment!.versions[0].confirmation as Row[]).push({ signer_id: user!.id, role: 'witness', decision: body?.decision, created_at: iso })
          return reply(null)
        case 'prepare_certificate': {
          const version = payment!.versions[0]
          return reply({
            worker_name: profiles.get('worker')?.name, from_date: body?.from_date, to_date: body?.to_date, issued_on: today,
            expires_on: new Date(Date.now() + Number(body?.validity_days) * 864e5).toISOString().slice(0, 10),
            declared_count: '0', disputed_count: '0', witness_count: '1',
            witnesses: [{ display_name: link?.display_name, signed_up_on: today, new_account: 'true' }],
            months: [{ month: String(version.payment_date).slice(0, 7), confirmed_count: '1',
              totals_minor: { [String(version.currency)]: String(Number(version.amount_minor)) } }],
          })
        }
        case 'issue_certificate':
          certificate = { content: String(body?.content), digest: String(body?.digest) }
          return reply({ id: 'certificate', token: certificateToken, expires_at: new Date(Date.now() + 30 * 864e5).toISOString() })
        default: return reply(null)
      }
    })
  }
  return { attach, writes }
}

async function visitor(browser: Browser, baseURL: string, extra: Parameters<Browser['newContext']>[0] = {}) {
  const context = await browser.newContext({
    ...devices['Pixel 5'], viewport: { width: 360, height: 800 }, locale: 'es-CO', timezoneId: 'America/Bogota', baseURL, ...extra,
  })
  return { context, page: await context.newPage() }
}

let step = 0
async function shot(page: Page, name: string) {
  mkdirSync(shots, { recursive: true })
  await page.screenshot({ path: `${shots}/${String(++step).padStart(2, '0')}-${name}.png`, fullPage: true })
  // Nothing may scroll sideways at 360 px.
  expect(await page.evaluate(() => document.documentElement.scrollWidth), `${name} overflows 360 px`).toBeLessThanOrEqual(360)
}

test('walkthrough: Marisol, Doña Luz and a landlord at 360 px in es-CO', async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== 'mobile', 'The walkthrough is a 360 px phone journey')
  test.setTimeout(120_000)
  const mock = backend()
  const worker = await visitor(browser, baseURL!)
  const payer = await visitor(browser, baseURL!)
  const landlord = await visitor(browser, baseURL!)
  await Promise.all([mock.attach(worker.page), mock.attach(payer.page), mock.attach(landlord.page)])
  const { page } = worker

  // 1. Landing and sign-in (Marisol).
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO')
  await shot(page, 'landing')
  await page.getByRole('link', { name: 'Inicia sesión o crea tu cuenta' }).click()
  await page.getByLabel('Correo electrónico').fill(marisol.email)
  await shot(page, 'sign-in-email')
  await page.getByRole('button', { name: 'Enviar código', exact: true }).click()
  await expect(page.getByLabel('Código de 6 dígitos')).toBeVisible()
  await shot(page, 'email-code')
  await page.getByLabel('Código de 6 dígitos').fill('123456')
  await page.getByRole('button', { name: 'Inicia sesión', exact: true }).click()

  // 2. Profile setup.
  await expect(page.getByRole('heading', { name: 'Completa tu perfil' })).toBeVisible()
  await shot(page, 'profile-setup-empty')
  await page.getByLabel('Tu nombre').fill('Marisol')
  await expect(page.getByLabel('País')).toHaveValue('America/Bogota')
  await page.getByRole('button', { name: 'Guardar perfil' }).click()
  await shot(page, 'profile-setup-consent-error')
  await page.getByRole('checkbox').first().check()
  await page.getByRole('checkbox').last().check()
  await page.getByRole('button', { name: 'Guardar perfil' }).click()

  // 3. Home without a witness, then invite one.
  await expect(page.getByRole('heading', { name: 'Mis pagos' })).toBeVisible()
  await shot(page, 'home-empty')
  await page.getByRole('button', { name: 'Invitar testigo' }).click()
  await shot(page, 'invite-form')
  await page.getByLabel('Nombre visible del testigo').fill('Doña Luz')
  await page.getByRole('button', { name: 'Crear invitación' }).click()
  await expect(page.getByRole('heading', { name: 'Invitación lista' })).toBeVisible()
  await shot(page, 'invite-ready')
  const whatsapp = await page.getByRole('link', { name: 'Compartir por WhatsApp' }).getAttribute('href')
  const invitation = new URL(decodeURIComponent(new URL(whatsapp!).searchParams.get('text')!).match(/https?:\/\/\S+/)![0])

  // 4. Doña Luz opens the invitation link from WhatsApp.
  await payer.page.goto(invitation.pathname + invitation.hash)
  await shot(payer.page, 'witness-opens-invitation')
  await payer.page.getByLabel('Correo electrónico').fill(luz.email)
  await payer.page.getByRole('button', { name: 'Enviar código', exact: true }).click()
  await payer.page.getByLabel('Código de 6 dígitos').fill('123456')
  await payer.page.getByRole('button', { name: 'Inicia sesión', exact: true }).click()
  await expect(payer.page.getByRole('heading', { name: 'Completa tu perfil' })).toBeVisible()
  await payer.page.getByLabel('Tu nombre').fill('Luz')
  await payer.page.getByRole('checkbox').first().check()
  await payer.page.getByRole('checkbox').last().check()
  await shot(payer.page, 'witness-profile-setup')
  await payer.page.getByRole('button', { name: 'Guardar perfil' }).click()
  await expect(payer.page.getByRole('button', { name: 'Aceptar y continuar' })).toBeVisible()
  await shot(payer.page, 'witness-invitation')
  await payer.page.getByRole('button', { name: 'Aceptar y continuar' }).click()
  await expect(payer.page.getByText('Aceptaste la invitación.')).toBeVisible()
  await shot(payer.page, 'witness-accepted')
  await payer.page.getByRole('link', { name: 'Volver a Constancia' }).click()
  await expect(payer.page.getByRole('heading', { name: 'Mis pagos' })).toBeVisible()
  await shot(payer.page, 'witness-home')

  // 5. Marisol records a payment.
  await page.getByRole('button', { name: 'Mis pagos', exact: true }).click()
  await page.getByRole('button', { name: 'Registrar pago' }).click()
  await shot(page, 'record-payment-empty')
  // Colombians write 450.000. The form wants digits only, so the first try fails.
  await page.getByLabel('Valor').fill('450.000')
  await page.getByRole('button', { name: 'Guardar pago' }).click()
  await expect(page.getByText('Escribe un valor válido para esta moneda.')).toBeVisible()
  await shot(page, 'record-payment-dotted-amount')
  await page.getByLabel('Valor').fill('450000')
  await shot(page, 'record-payment-filled')
  await page.getByRole('button', { name: 'Guardar pago' }).click()
  await expect(page.getByText('Pago registrado.')).toBeVisible()
  await shot(page, 'payment-saved-share')
  const ask = await page.getByRole('link', { name: 'Pedir confirmación' }).getAttribute('href')
  const confirmation = new URL(decodeURIComponent(new URL(ask!).searchParams.get('text')!).match(/https?:\/\/\S+/)![0])

  // 6. Doña Luz confirms from the link.
  await payer.page.goto(confirmation.pathname + confirmation.hash)
  await expect(payer.page.getByRole('heading', { name: 'Revisa el pago' })).toBeVisible()
  await shot(payer.page, 'witness-review-payment')
  await payer.page.getByRole('button', { name: 'Confirmar pago' }).click()
  await expect(payer.page.getByText('Pago confirmado.', { exact: true })).toBeVisible()
  await shot(payer.page, 'witness-confirmed')

  // 7. Marisol sees it confirmed, then issues a certificate.
  await page.getByRole('button', { name: 'Mis pagos', exact: true }).click()
  await expect(page.getByText('Confirmado por las dos partes')).toBeVisible()
  await shot(page, 'payments-confirmed')
  await page.getByRole('button', { name: 'Mis constancias' }).click()
  await shot(page, 'certificates-empty')
  await page.getByRole('button', { name: 'Emitir una constancia' }).click()
  await shot(page, 'certificate-form')
  await page.getByRole('button', { name: 'Ver la constancia' }).click()
  await expect(page.getByRole('heading', { name: 'Revisa antes de emitir' })).toBeVisible()
  await shot(page, 'certificate-preview')
  await page.getByRole('button', { name: 'Emitir constancia' }).click()
  await expect(page.getByRole('heading', { name: 'Constancia emitida' })).toBeVisible()
  await shot(page, 'certificate-issued-share')
  const share = await page.getByRole('link', { name: 'Compartir por WhatsApp' }).getAttribute('href')
  const verification = new URL(decodeURIComponent(new URL(share!).searchParams.get('text')!).match(/https?:\/\/\S+/)![0])
  await page.getByRole('button', { name: 'Ir a mis constancias' }).click()
  await shot(page, 'certificates-list')

  // 8. A landlord opens the link, with no account.
  await landlord.page.goto(verification.pathname + verification.hash)
  await expect(landlord.page.getByText('$ 450.000').first()).toBeVisible()
  await shot(landlord.page, 'verifier')
  const content = canonicalize(JSON.parse(mock.writes.find(({ name }) => name === 'issue_certificate')!.body.content as string))
  expect(createHash('sha256').update(content).digest('hex')).toBe(mock.writes.find(({ name }) => name === 'issue_certificate')!.body.digest)

  await Promise.all([worker.context.close(), payer.context.close(), landlord.context.close()])
})
