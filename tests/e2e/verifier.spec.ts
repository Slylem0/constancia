import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { referenceVector } from '../unit/reference-fixture'

const token = 'a'.repeat(42) + 'A'
const path = '/v#t=' + token
const rpc = '**/rest/rpc/verify_certificate'
const content = '{"declared_count":"2","disputed_count":"1","expires_on":"2027-01-31","from_date":"2027-01-01","issued_on":"2027-01-01","months":[{"confirmed_count":"7","month":"2027-01","totals_minor":{"COP":"77000000"}}],"to_date":"2027-01-31","witness_count":"2","witnesses":[{"display_name":"Karen Hughes","new_account":"true","signed_up_on":"2026-12-31"},{"closed_on":"2027-01-01"}],"worker_name":"Emily Carter"}'
const digest = createHash('sha256').update(content).digest('hex')
const active = { status: 'active', content, digest, chain_intact: true }

test('006 AC-7 and AC-11: static shell omits the fragment from the document request', async ({ page }) => {
  const prerender = JSON.parse(readFileSync('.next/prerender-manifest.json', 'utf8'))
  expect(prerender.routes['/v'].initialRevalidateSeconds).toBe(false)
  const response = await page.goto('/v#t=invalid%20token')
  expect(new URL(response!.request().url()).hash).toBe('')
  expect(await response!.text()).not.toContain('invalid%20token')
  expect(await response!.text()).toContain('Checking')
  await expect(page.getByText('Certificate not found')).toBeVisible()
  await page.goto('/v#t=')
  await expect(page.getByText('Certificate not found')).toBeVisible()
})

test('005 AC-19 and 006 AC-1/2/3/4/9/12/14/19: active view, paper comparison and locale switch', async ({ page }, info) => {
  let calls = 0
  await page.route(rpc, async route => {
    calls++
    expect(route.request().method()).toBe('POST')
    expect(route.request().postDataJSON()).toEqual({ token })
    await route.fulfill({ json: active })
  })
  await page.goto(path)
  await expect(page.getByRole('heading', { name: 'Constancia: payments confirmed by both parties' })).toBeVisible()
  await expect(page.getByRole('table').getByText('COP 770,000')).toBeVisible()
  const summary = page.locator('.verifier-seal[role="status"] + p')
  await expect(summary).toBeVisible()
  await expect(summary).toHaveText('The code matches this record. Identity and source of funds are not checked.')
  await expect(page.locator('.verifier-total')).toHaveText('7 confirmed payments · COP 770,000')
  await expect(page.getByText('Emily Carter', { exact: true })).toBeVisible()
  await expect(page.getByText("Every payment counted here was recorded by Emily Carter and confirmed, with the same amount and date, by their client's account.")).toBeVisible()
  await expect(page.getByText('New account: created less than 30 days before its first confirmation')).toBeVisible()
  await expect(page.getByText('Former client (account closed on January 1, 2027)')).toBeVisible()
  await expect(page.getByText('What it doesn’t mean', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  await expect(page.getByText('The content matches code', { exact: false })).toBeVisible()
  await expect(page.getByText('1 payment is disputed and is not counted.', { exact: true })).toBeVisible()
  await expect(page.getByText('2 payments are declared only: the clients have not confirmed them. They are not counted.', { exact: true })).toBeVisible()
  const hint = 'On the printed certificate, find “Document fingerprint” next to the QR code. Type the short bold code after it: 16 letters and numbers, like AB12-CD34-EF56-7890.'
  await expect(page.getByText(hint, { exact: true })).toBeVisible()
  await expect(page.getByLabel('Code on the paper')).toHaveAccessibleDescription(hint)
  await page.getByLabel('Code on the paper').fill(digest.slice(0, 16).toUpperCase())
  await expect(page.getByText('Matches the paper', { exact: true })).toBeVisible()
  if (process.env.VERIFIER_SCREENSHOTS) {
    await page.getByLabel('Code on the paper').blur()
    await page.screenshot({ path: `${process.env.VERIFIER_SCREENSHOTS}/verifier-${info.project.name}.png`, fullPage: true })
  }
  const paper = page.getByLabel('Code on the paper')
  await paper.fill('AABB-CCDD-0000-0000')
  await expect(page.getByText('Does not match the paper')).toBeVisible()
  await expect(page.getByText('Does not match the paper')).toHaveClass('verifier-mismatch')
  await paper.fill(digest.slice(0, 7))
  await expect(page.getByText('Does not match the paper')).toHaveCount(0)
  await paper.blur()
  await expect(page.getByText('Does not match the paper')).toBeVisible()
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(summary).toHaveText('El código coincide con este registro. No se verifican la identidad ni el origen del dinero.')
  await expect(page.getByRole('table').getByText('$ 770.000', { exact: true })).toBeVisible()
  await expect(page.getByText('El contenido coincide con el código', { exact: false })).toBeVisible()
  await expect(page.getByText('1 pago está en desacuerdo y no se cuenta.', { exact: true })).toBeVisible()
  await expect(page.getByText('2 pagos están solo declarados: los clientes aún no los han confirmado. No se cuentan.', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Código en el papel')).toHaveAccessibleDescription(/Huella del documento/)
  expect(calls).toBe(1)
})

test('006 AC-12: an unconfigured Spanish browser opens in es-CO', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'es-MX' })
  const page = await context.newPage()
  await page.goto('/v')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO')
  await context.close()
})

test('006 AC-3: altered content shows the mismatch and hides its figures', async ({ page }) => {
  await page.route(rpc, route => route.fulfill({ json: { ...active, content: content.replace('77000000', '99000000') } }))
  await page.goto(path)
  await expect(page.getByText('The content does NOT match')).toBeVisible()
  await expect(page.getByText('COP 990,000')).toHaveCount(0)
  await expect(page.locator('.verifier-total')).toHaveCount(0)
})

for (const [status, label] of [
  ['expired', 'This certificate expired on January 1, 2027'],
  ['revoked', 'This certificate was revoked by its holder on January 1, 2027'],
  ['withdrawn', 'This certificate is no longer available since January 1, 2027.'],
  ['not_found', 'Certificate not found'],
]) {
  test(`006 AC-5/6/7/13: ${status} exposes only its public status`, async ({ page }) => {
    await page.route(rpc, route => route.fulfill({ json: { status, date: '2027-01-01' } }))
    await page.goto(path)
    await expect(page.getByText(label, { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
    await expect(page.getByText(/Ask the sender/)).toBeVisible()
    if (status === 'withdrawn') await expect(page.locator('main')).not.toContainText(/revoked/i)
    await expect(page.getByLabel('Code on the paper')).toHaveCount(0)
    await expect(page.getByText('Emily Carter')).toHaveCount(0)
  })
}

test('006 AC-10: waiting and a 503 keep the static shell usable', async ({ page }) => {
  await page.route(rpc, async route => {
    await expect(page.getByText('Checking…')).toBeVisible()
    await route.fulfill({ status: 503, json: { message: 'Unavailable' } })
  })
  await page.goto(path)
  await expect(page.getByText('The service is paused; please try again in a few minutes')).toBeVisible()
})

test('006 AC-10: a hanging backend reaches the eight-second deadline', async ({ page }) => {
  await page.route(rpc, () => {})
  await page.goto(path)
  await expect(page.getByText('Checking…')).toBeVisible()
  await expect(page.getByText(/Check your connection/)).toBeVisible({ timeout: 10_000 })
})

test('judge-polish: a certificate with no declared or disputed payments shows no explanation line', async ({ page }) => {
  const clean = content.replace('"declared_count":"2"', '"declared_count":"0"').replace('"disputed_count":"1"', '"disputed_count":"0"')
  await page.route(rpc, route => route.fulfill({
    json: { ...active, content: clean, digest: createHash('sha256').update(clean).digest('hex') } }))
  await page.goto(path)
  await expect(page.getByRole('table').getByText('COP 770,000')).toBeVisible()
  await expect(page.getByText(/not counted/)).toHaveCount(0)
})

test('006 AC-16: bare verifier gives directions and a home link', async ({ page }) => {
  await page.goto('/v')
  await expect(page.getByText('Scan the QR code or open the full link from the sender.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.getByText('Escanea el código QR o abre el enlace completo que te enviaron.')).toBeVisible()
  await page.getByRole('link', { name: 'Volver al inicio' }).click()
  await expect(page).toHaveURL('/')
})

test('006 AC-17: certificate precedes keyboard comparison', async ({ page }) => {
  await page.route(rpc, route => route.fulfill({ json: active }))
  await page.goto(path)
  const compare = page.getByRole('heading', { name: 'Compare a printed copy' })
  await expect(compare).toBeVisible()
  for (const text of ['Emily Carter', 'Period', 'COP 770,000', '1 payment is disputed and is not counted.']) {
    const items = page.getByText(text, { exact: true })
    await expect(items).toHaveCount(text === 'COP 770,000' ? 2 : 1)
    for (const item of await items.all()) {
      await expect(item).toBeVisible()
      expect((await item.boundingBox())!.y).toBeLessThan((await compare.boundingBox())!.y)
    }
  }
  await page.getByRole('button', { name: 'Español' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Code on the paper')).toBeFocused()
  await page.keyboard.type(digest.slice(0, 16))
  await expect(page.getByText('Matches the paper', { exact: true })).toBeVisible()
})

test('006 AC-18: verified totals by currency precede the table in both languages', async ({ page }, info) => {
  const certificate = JSON.parse(content)
  certificate.to_date = '2027-02-28'
  certificate.issued_on = '2027-03-01'
  certificate.expires_on = '2027-03-31'
  certificate.months[0].totals_minor.USD = '101'
  certificate.months.push({ confirmed_count: '13', month: '2027-02', totals_minor: { COP: '123000000', USD: '99' } })
  const mixed = JSON.stringify(certificate)
  await page.route(rpc, route => route.fulfill({ json: {
    ...active, content: mixed, digest: createHash('sha256').update(mixed).digest('hex'),
  } }))
  await page.goto(path)
  const total = page.locator('.verifier-total')
  for (const locale of ['en', 'es-CO']) {
    if (locale === 'es-CO') await page.getByRole('button', { name: 'Español' }).click()
    await expect(total).toContainText(locale === 'en' ? '20 confirmed payments' : '20 pagos confirmados')
    await expect(total).toContainText(locale === 'en' ? 'COP 2,000,000' : '$ 2.000.000')
    await expect(total).toContainText(locale === 'en' ? 'USD 2.00' : 'USD 2,00')
    await expect(page.locator('.verifier-total ~ table')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
    if (process.env.VERIFIER_TOTAL_SCREENSHOTS) {
      const original = page.viewportSize()!
      const size = info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1280, height: 900 }
      await page.setViewportSize(size)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ scale: 'css', path: `test-results/verifier-total/${locale}-${size.width}.png` })
      await page.setViewportSize(original)
    }
  }
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('table')).toBeVisible()
  await expect(total).toBeVisible()
})

for (const failure of ['network', '503', 'paused']) {
  test(`006 AC-10: retry after ${failure} keeps the document`, async ({ page }) => {
    let calls = 0
    await page.route(rpc, route => {
      if (++calls > 1) return route.fulfill({ json: active })
      if (failure === 'network') return route.abort()
      return route.fulfill({ status: failure === '503' ? 503 : 200, json: { status: 'paused' } })
    })
    await page.goto(path)
    await expect(page.getByText(failure === 'network' ? /Check your connection/ : /service is paused/)).toBeVisible()
    await expect(page.locator('header a.wordmark')).toHaveAttribute('href', '/')
    await expect(page.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
    const document = await page.evaluateHandle(() => window.document)
    await page.getByRole('button', { name: 'Retry' }).click()
    await expect(page.locator('.verifier-total')).toBeVisible()
    expect(await document.evaluate(doc => doc === window.document)).toBe(true)
    expect(calls).toBe(2)
  })
}

for (const state of ['not-found', 'network-failure']) {
  test(`006 AC-7/10: bilingual ${state} recovery`, async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.route(rpc, route => route.abort())
    await page.goto(state === 'not-found' ? '/v#t=bad' : path)
    for (const locale of ['en', 'es-CO']) {
      const spanish = locale === 'es-CO'
      if (spanish) await page.getByRole('button', { name: 'Español' }).click()
      await expect(page.getByRole('link', { name: spanish ? 'Volver al inicio' : 'Back to home' })).toHaveAttribute('href', '/')
      if (state === 'network-failure') {
        await expect(page.getByRole('button', { name: spanish ? 'Reintentar' : 'Retry' })).toBeVisible()
      } else {
        await expect(page.getByText(spanish ? 'No encontramos la constancia' : 'Certificate not found')).toBeVisible()
      }
      if (info.project.name === 'mobile') {
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({ scale: 'css', path: `test-results/verifier-errors/${state}-${locale}.png` })
      }
    }
  })
}

test('006 AC-18: the currency stays with the amount at 390 px', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const single = content.replace('77000000', '200000000').replace('"7"', '"20"')
  await page.route(rpc, route => route.fulfill({ json: {
    ...active, content: single, digest: createHash('sha256').update(single).digest('hex'),
  } }))
  await page.goto(path)
  const amount = page.locator('.verifier-total strong')
  for (const locale of ['en', 'es-CO']) {
    if (locale === 'es-CO') await page.getByRole('button', { name: 'Español' }).click()
    await expect(amount).toContainText(locale === 'en' ? 'COP 2,000,000' : '$ 2.000.000')
    await page.evaluate(() => document.fonts.ready)
    expect(await amount.evaluate(element => element.getClientRects().length)).toBe(1)
    await expect(amount).toHaveCSS('white-space', 'nowrap')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    if (info.project.name === 'mobile') {
      await page.screenshot({ scale: 'css', path: `test-results/verifier-errors/total-${locale}.png` })
    }
  }
})

// Spec 013. The catalogues are read from disk: the e2e runner cannot import JSON modules.
const catalogs = Object.fromEntries((['en', 'es-CO'] as const).map(locale =>
  [locale, JSON.parse(readFileSync(`src/i18n/${locale}.json`, 'utf8')) as Record<string, string>])) as Record<'en' | 'es-CO', Record<string, string>>
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')
const listed = { status: 'active', content: referenceVector, digest: sha256(referenceVector), chain_intact: true }

test('013 AC-20: a certificate without references shows no reference heading or text in either language', async ({ page }) => {
  await page.route(rpc, route => route.fulfill({ json: active }))
  await page.goto(path)
  await expect(page.getByRole('table').getByText('COP 770,000')).toBeVisible()
  await expect(page.locator('section.verifier-references')).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText(/referen/i)
  await page.getByRole('button', { name: 'Español' }).click()
  await expect(page.getByRole('table').getByText('$ 770.000', { exact: true })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/referen/i)
})

const expected = {
  en: { count: 'Confirmed payments with a reference: 2 of 3', rows: [/^December 5, 2026\s*COP 100,000\s*4821$/, /^January 9, 2027\s*COP 100,000\s*M7K2$/] },
  'es-CO': { count: 'Pagos confirmados con referencia: 2 de 3', rows: [/^5 de diciembre de 2026\s*\$ 100\.000\s*4821$/, /^9 de enero de 2027\s*\$ 100\.000\s*M7K2$/] },
} as const

for (const locale of ['en', 'es-CO'] as const) {
  test(`013 AC-21: verified references follow the clients, in order, with no sideways scroll (${locale})`, async ({ page }, info) => {
    const t = catalogs[locale]
    await page.route(rpc, route => route.fulfill({ json: listed }))
    await page.goto(path)
    if (locale === 'es-CO') await page.getByRole('button', { name: 'Español' }).click()
    await expect(page.getByText(locale === 'en' ? 'The content matches code 361A-65B4-F2DE-2343' : 'El contenido coincide con el código 361A-65B4-F2DE-2343')).toBeVisible()
    const section = page.locator('section.verifier-references')
    await expect(section.getByRole('heading', { name: t['verifier.references'] })).toBeVisible()
    const clients = page.locator('section.verifier-witnesses')
    const box = async (locator: typeof section) => (await locator.boundingBox())!
    expect((await box(section)).y).toBeGreaterThanOrEqual((await box(clients)).y + (await box(clients)).height)
    expect(await section.evaluate(element => Array.from(element.children, child => child.tagName)))
      .toEqual(['H2', 'P', 'P', 'P', 'TABLE'])
    await expect(section.locator(':scope > p')).toHaveText([
      expected[locale].count,
      t['verifier.referencesSource'].replace('{worker}', 'Emily Carter'),
      t['verifier.referencesCheck'].replace('{worker}', 'Emily Carter'),
    ])
    const table = section.getByRole('table', { name: t['verifier.references'] })
    await expect(table.locator('thead th')).toHaveText([t['verifier.referenceDate'], t['verifier.referenceAmount'], t['verifier.referenceEnding']])
    await expect(table.locator('tbody tr')).toHaveText([...expected[locale].rows])
    await expect(table.locator('tbody td.reference-ending').first()).toHaveCSS('font-variant-numeric', 'lining-nums tabular-nums')
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    if (process.env.REF_UI_SCREENSHOTS && info.project.name === 'desktop') {
      const original = page.viewportSize()!
      mkdirSync('test-results/ref-ui', { recursive: true })
      for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
        await page.setViewportSize(size)
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({ path: `test-results/ref-ui/verifier-${locale}-${size.width}.png`, fullPage: true })
        await section.screenshot({ path: `test-results/ref-ui/verifier-section-${locale}-${size.width}.png` })
      }
      await page.setViewportSize(original)
    }
  })
}

test('013 AC-21: when the digest check fails, nothing from the list shows', async ({ page }) => {
  await page.route(rpc, route => route.fulfill({ json: { ...listed, content: referenceVector.replace('"4821"', '"4812"') } }))
  await page.goto(path)
  await expect(page.getByText('The content does NOT match')).toBeVisible()
  for (const text of ['4821', '4812', 'M7K2', 'Payment references', 'Confirmed payments with a reference']) {
    await expect(page.locator('main')).not.toContainText(text)
  }
})
