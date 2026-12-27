import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { devices, expect, test, type BrowserContext, type Page } from '@playwright/test'

const workerName = 'Mariana Torres'
const payerName = 'Laura Restrepo'
const displayName = 'Laura Restrepo'
const formerClient = /^(Former (?:witness|client)|(?:Testigo anterior|Cliente anterior)) \((?:account deleted|cuenta eliminada)\)$/i
const paperCode = /\b[A-F0-9]{4}(?:-[A-F0-9]{4}){3}\b/
const mailpit = process.env.REAL_E2E_MAILPIT_URL ?? 'http://localhost:8425'

type MailListing = { messages?: { ID: string; To: { Address: string }[] }[] }

async function readCode(email: string, seen: Set<string>) {
  let code: string | undefined
  await expect.poll(async () => {
    const search = new URL('/api/v1/search', mailpit)
    search.searchParams.set('query', `to:${email}`)
    const inbox = await fetch(search, { signal: AbortSignal.timeout(5_000) })
    if (!inbox.ok) throw new Error(`Mailpit search returned ${inbox.status}`)
    const { messages } = await inbox.json() as MailListing
    const latest = messages?.find(message =>
      !seen.has(message.ID) && message.To.some(recipient => recipient.Address === email))
    if (!latest) return false
    const response = await fetch(new URL(`/api/v1/message/${latest.ID}`, mailpit), {
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) throw new Error(`Mailpit message returned ${response.status}`)
    const message = await response.json() as { Text?: string; Subject?: string; HTML?: string }
    code = /\b\d{6}\b/.exec(message.Text ?? '')?.[0]
      ?? /\b\d{6}\b/.exec(message.Subject ?? '')?.[0]
      ?? /\b\d{6}\b/.exec(message.HTML ?? '')?.[0]
    if (!code) return false
    seen.add(latest.ID)
    return true
  }, { message: `A fresh email code arrives in Mailpit for ${email}` }).toBe(true)
  return code!
}

async function signUp(page: Page, email: string, name: string, locale: 'es-CO' | 'en', seen: Set<string>) {
  const es = locale === 'es-CO'
  await page.getByLabel(es ? 'Correo electrónico' : 'Email address').fill(email)
  await page.getByRole('button', { name: es ? 'Enviar código' : 'Send code', exact: true }).click()
  await page.getByLabel(es ? 'Código de 6 dígitos' : '6-digit code', { exact: true }).fill(await readCode(email, seen))
  await page.getByRole('button', { name: es ? 'Inicia sesión' : 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { name: es ? 'Completa tu perfil' : 'Set up your profile' })).toBeVisible()
  await page.getByLabel(es ? 'Tu nombre' : 'Your name').fill(name)
  const country = page.getByLabel(es ? 'País' : 'Country')
  await country.selectOption('America/Bogota')
  await expect(country).toHaveValue('America/Bogota')
  const consents = page.getByRole('checkbox')
  await expect(consents).toHaveCount(2)
  for (const consent of await consents.all()) {
    await expect(consent).not.toBeChecked()
    await consent.check()
  }
  const saved = page.waitForResponse(response => new URL(response.url()).pathname === '/rest/rpc/create_profile')
  await page.getByRole('button', { name: es ? 'Guardar perfil' : 'Save profile' }).click()
  const response = await saved
  expect(response.ok(), response.ok() ? undefined : await response.text()).toBe(true)
}

async function sharedURL(page: Page, name: string, pathname: string, fragment: RegExp) {
  const link = page.getByRole('link', { name, exact: true })
  await expect(link).toHaveAttribute('href', /^https:\/\/wa\.me\//)
  const message = new URL((await link.getAttribute('href'))!).searchParams.get('text')!
  const url = new URL(message.match(/https?:\/\/\S+/)![0])
  expect(url.origin).toBe(new URL(page.url()).origin)
  expect(url.pathname).toBe(pathname)
  expect(url.hash).toMatch(fragment)
  return url.href
}

async function record(page: Page, amount: string, screenshot = false) {
  await page.getByRole('button', { name: 'Registrar pago', exact: true }).click()
  if (screenshot) {
    const config = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/screenshot' && response.request().method() === 'GET')
    await page.getByRole('button', { name: 'Usar captura de pantalla' }).click()
    expect(await (await config).json()).toEqual({ enabled: false })
    await expect(page.getByText('No pudimos leer la captura. Completa el formulario a mano.')).toBeVisible()
  }
  await page.getByLabel('Valor', { exact: true }).fill(amount)
  await page.getByRole('button', { name: 'Guardar pago', exact: true }).click()
  await expect(page.getByText('Pago registrado.', { exact: true })).toBeVisible()
  return sharedURL(page, 'Pedir confirmación', '/confirm', /^#p=[\da-f-]{36}$/)
}

async function issueCertificate(page: Page) {
  await page.getByRole('button', { name: 'Mis constancias', exact: true }).click()
  await page.getByRole('button', { name: 'Emitir una constancia' }).click()
  await page.getByRole('button', { name: 'Ver la constancia' }).click()
  await expect(page.getByRole('heading', { name: 'Revisa antes de emitir' })).toBeVisible()
  await expect(page.getByText('$ 450.000', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Emitir constancia', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Constancia emitida' })).toBeVisible()
  return sharedURL(page, 'Compartir por WhatsApp', '/v', /^#t=[\w-]{43}$/)
}

function watch(context: BrowserContext, failures: string[]) {
  const location = (url: string) => {
    const { origin, pathname } = new URL(url)
    return origin + pathname
  }
  context.on('response', response => {
    if (response.status() >= 400) {
      failures.push(`${response.request().method()} ${response.status()} ${location(response.url())}`)
    }
  })
  context.on('requestfailed', request => {
    const failure = request.failure()?.errorText
    if (failure === 'net::ERR_ABORTED' && request.isNavigationRequest()) return
    failures.push(`${request.method()} ${location(request.url())}: ${failure}`)
  })
  context.on('page', page => {
    page.on('pageerror', error => failures.push(error.message))
    page.on('console', message => {
      if (message.type() === 'error') failures.push(`Console: ${message.text()}`)
    })
  })
}

test('real Amplify journey from signup to an anonymous certificate after payer deletion', async ({ browser, baseURL }) => {
  const worker = await browser.newContext({
    ...devices['Pixel 5'], viewport: { width: 360, height: 800 }, baseURL,
    locale: 'es-CO', timezoneId: 'America/Bogota',
  })
  const payer = await browser.newContext({ baseURL, locale: 'en-US', timezoneId: 'America/Bogota' })
  const verifier = await browser.newContext({ baseURL, locale: 'en-US' })
  const failures: string[] = []
  const contexts = [worker, payer, verifier]
  for (const context of contexts) watch(context, failures)

  try {
    const [work, pay, verify] = await Promise.all(contexts.map(context => context.newPage()))
    const run = randomUUID()
    const workerEmail = `worker-${run}@example.test`
    const payerEmail = `payer-${run}@example.test`
    const seen = new Set<string>()

    await test.step('001 AC-1/3/4/5/8/14 and 011 AC-1: sign up and accept the invitation in two languages', async () => {
      await work.goto('/')
      await expect(work.locator('html')).toHaveAttribute('lang', 'es-CO')
      expect((await new AxeBuilder({ page: work }).analyze()).violations).toEqual([])
      await work.getByRole('link', { name: 'Inicia sesión o crea tu cuenta' }).click()
      await signUp(work, workerEmail, workerName, 'es-CO', seen)
      await expect(work.getByRole('heading', { name: 'Mis pagos' })).toBeVisible()
      await work.getByRole('button', { name: /Invitar (?:a un )?(?:testigo|cliente)/i }).click()
      await work.getByLabel(/Nombre visible d[eo]l? (?:testigo|cliente)/i).fill(displayName)
      await work.getByRole('button', { name: 'Crear invitación' }).click()
      await expect(work.getByRole('heading', { name: 'Invitación lista' })).toBeVisible()
      await pay.goto(await sharedURL(work, 'Compartir por WhatsApp', '/join', /^#i=[\w-]+$/))
      await expect(pay.locator('html')).toHaveAttribute('lang', 'en')
      await expect(pay.getByLabel('Email address')).toBeVisible()
      expect((await new AxeBuilder({ page: pay }).analyze()).violations).toEqual([])
      await signUp(pay, payerEmail, payerName, 'en', seen)
      await expect(pay.getByRole('heading', { name: new RegExp(workerName) })).toBeVisible()
      await expect(pay.getByText(displayName, { exact: true })).toBeVisible()
      await pay.getByRole('button', { name: 'Accept and continue' }).click()
      await expect(pay.getByText(/Invitation accepted/)).toBeVisible()
    })

    await test.step('002 AC-1/8/10/14 and 003 AC-1/2/6/8/10: confirm, dispute and correct payments', async () => {
      await work.getByRole('button', { name: 'Mis pagos', exact: true }).click()
      const confirm = await record(work, '450.000')
      await pay.goto(confirm)
      await expect(pay.getByRole('heading', { name: 'Review payment' })).toBeVisible()
      await expect(pay.getByText('COP 450,000', { exact: true })).toBeVisible()
      expect((await new AxeBuilder({ page: pay }).analyze()).violations).toEqual([])
      await pay.getByRole('button', { name: 'Confirm payment', exact: true }).click()
      await expect(pay.getByText('Payment confirmed.', { exact: true })).toBeVisible()

      await work.getByRole('button', { name: 'Mis pagos', exact: true }).click()
      await expect(work.getByText('Confirmado por las dos partes', { exact: true })).toBeVisible()
      const dispute = await record(work, '120000')
      await pay.goto(dispute)
      await expect(pay.getByText('COP 120,000', { exact: true })).toBeVisible()
      await pay.getByRole('button', { name: /I don.t recogni[sz]e this payment/i }).click()
      await pay.getByRole('button', { name: 'Report this payment' }).click()
      await expect(pay.getByText('Disputed', { exact: true })).toBeVisible()

      await work.getByRole('button', { name: 'Mis pagos', exact: true }).click()
      await expect(work.getByText('En desacuerdo', { exact: true })).toBeVisible()
      await work.getByRole('button', { name: /120\.000/ }).click()
      await work.getByRole('button', { name: 'Pedir una corrección' }).click()
      await work.getByLabel('Valor', { exact: true }).fill('125000')
      await work.getByRole('button', { name: 'Guardar corrección' }).click()
      await expect(work.locator('article').getByText('Versión 2', { exact: true })).toBeVisible()
      await expect(work.locator('article').getByText('$ 125.000', { exact: true })).toBeVisible()
      await expect(work.locator('article').getByText('Declarado', { exact: true })).toBeVisible()
      await work.getByText('Historial de versiones', { exact: true }).click()
      await expect(work.getByText('Versión 1', { exact: true })).toBeVisible()
      await expect(work.getByText(/^\$\s+120\.000\s+·/)).toBeVisible()
      await expect(work.getByText('Reemplazada', { exact: true })).toBeVisible()
      await expect(work.getByText(/Laura Restrepo · No reconoció el pago/)).toBeVisible()
    })

    const original = await test.step('004 AC-5, 005 AC-1/3/5/6 and 006 AC-1/3/4: share, verify and print', async () => {
      const url = await issueCertificate(work)
      const sheet = work.locator('.print-area')
      const code = (await sheet.innerText()).match(paperCode)?.[0]
      expect(code).toBeDefined()
      await work.emulateMedia({ media: 'print' })
      await expect(sheet.getByRole('heading', { name: 'Constancia de pagos confirmados por ambas partes' })).toBeVisible()
      await expect(sheet.getByText(code!, { exact: true })).toBeVisible()
      await expect(work.getByRole('button', { name: 'Imprimir o guardar en PDF' })).toBeHidden()
      await work.emulateMedia({ media: 'screen' })

      await verify.goto(url)
      await expect(verify.getByText(`The content matches code ${code}`, { exact: false })).toBeVisible()
      await expect(verify.getByText(workerName, { exact: true })).toBeVisible()
      await expect(verify.getByText(displayName, { exact: true })).toBeVisible()
      await expect(verify.getByText('COP 450,000', { exact: true }).first()).toBeVisible()
      await expect(verify.getByText('COP 125,000', { exact: true })).toHaveCount(0)
      const field = verify.getByLabel('Code on the paper')
      await field.fill(code!.replaceAll('-', ''))
      await expect(verify.getByText('Matches the paper', { exact: true })).toBeVisible()
      await field.fill((code![0] === 'A' ? 'B' : 'A') + code!.slice(1))
      await expect(verify.getByText('Does not match the paper', { exact: true })).toBeVisible()
      expect((await new AxeBuilder({ page: verify }).analyze()).violations).toEqual([])
      return url
    })

    await test.step('008 AC-1/13/15/22: generate a template letter with AI disabled', async () => {
      await work.getByRole('button', { name: 'Escribir una carta', exact: true }).click()
      const generated = work.waitForResponse(response =>
        new URL(response.url()).pathname === '/api/letter' && response.request().method() === 'POST')
      await work.getByRole('button', { name: 'Escribir una carta', exact: true }).click()
      await expect(work.getByText('Texto estándar · La IA está desactivada.')).toBeVisible()
      expect(await (await generated).json()).toMatchObject({ origin: 'template' })
      await expect(work.getByText(/A quien corresponda:/)).toContainText(workerName)
      await expect(work.getByRole('button', { name: 'Copiar carta' })).toBeDisabled()
      await work.getByRole('button', { name: 'La leí y está bien' }).click()
      await expect(work.getByRole('button', { name: 'Copiar carta' })).toBeEnabled()
    })

    await test.step('007 AC-5: record a payment manually with screenshot reading disabled', async () => {
      await work.getByRole('button', { name: 'Mis pagos', exact: true }).click()
      await record(work, '90000', true)
      await work.getByRole('button', { name: 'Mis pagos', exact: true }).click()
      await expect(work.getByText('$ 90.000', { exact: true })).toBeVisible()
    })

    await test.step('009 AC-1/2/3/4/16/17/19/20/21: export, erase and reissue', async () => {
      await work.getByRole('button', { name: 'Perfil', exact: true }).click()
      const downloading = work.waitForEvent('download')
      await work.getByRole('button', { name: 'Descargar mis datos' }).click()
      const download = await downloading
      expect(download.suggestedFilename()).toMatch(/^constancia-my-data-\d{4}-\d{2}-\d{2}\.json$/)
      const exported = await readFile(await download.path(), 'utf8')
      expect(JSON.parse(exported)).toMatchObject({
        profile: { email: workerEmail, name: workerName, language: 'es-CO', time_zone: 'America/Bogota' },
        links: [expect.objectContaining({
          payments: expect.arrayContaining([
            expect.objectContaining({
              status: 'confirmed',
              versions: [expect.objectContaining({ amount_minor: '45000000', currency: 'COP' })],
            }),
            expect.objectContaining({
              status: 'declared',
              versions: [
                expect.objectContaining({ version_number: 1, amount_minor: '12000000' }),
                expect.objectContaining({ version_number: 2, amount_minor: '12500000' }),
              ],
            }),
          ]),
        })],
      })
      expect(exported).not.toContain(payerEmail)

      await pay.goto('/')
      await pay.getByRole('button', { name: 'Profile', exact: true }).click()
      const deleteAccount = pay.getByRole('button', { name: 'Delete my account', exact: true })
      await deleteAccount.click()
      await expect(pay.getByRole('heading', { name: 'Delete your account?' })).toBeVisible()
      await expect(pay.getByLabel('6-digit email code')).toHaveCount(0)
      await deleteAccount.click()
      await expect(pay.getByText('We sent a new code to the email for this account.')).toBeVisible()
      await pay.getByLabel('6-digit email code').fill(await readCode(payerEmail, seen))
      await pay.getByRole('button', { name: 'Confirm deletion', exact: true }).click()
      await expect(pay.getByText(/Your account was deleted on .*Reference:/)).toBeVisible()
      await expect(pay.getByRole('button', { name: 'Profile', exact: true })).toHaveCount(0)

      await verify.reload()
      await expect(verify.getByText(/This certificate is no longer available/)).toBeVisible()
      await expect(verify.getByText(displayName, { exact: true })).toHaveCount(0)
      await work.reload()
      const reissued = await issueCertificate(work)
      expect(reissued).not.toBe(original)
      await verify.goto(reissued)
      await expect(verify.getByText(formerClient)).toBeVisible()
      await expect(verify.getByText('COP 450,000', { exact: true }).first()).toBeVisible()
      await expect(verify.getByText(displayName, { exact: true })).toHaveCount(0)
    })
  } finally {
    try {
      expect.soft(failures, 'Unexpected browser errors and failed requests across all contexts').toEqual([])
    } finally {
      await Promise.all(contexts.map(context => context.close()))
    }
  }
})
