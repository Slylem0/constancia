import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
import { canonicalize } from '../../../src/lib/verifier/integrity.ts'
import { mkdirSync } from 'node:fs'
const browser = await chromium.launch()
const baseURL = 'http://localhost:3761'
const dir = '../raw'
mkdirSync(dir, { recursive: true })
const durations = {
  landing: 8,
  record: 11,
  confirm: 10,
  result: 4,
  history: 10,
  dispute: 8,
  excluded: 7,
  issue: 14,
  verify: 18,
  letter: 15,
  sample: 8,
}
const token = 'a'.repeat(42) + 'A'
const date = '2026-12-20',
  iso = date + 'T18:00:00Z'
const links = ['Alba', 'Luz'].map((name, i) => ({
  id: 'link' + i,
  worker_id: 'worker',
  witness_id: 'payer' + i,
  display_name: 'Demo household ' + name,
  status: 'active',
  created_at: iso,
  accepted_at: iso,
  worker: { name: 'Demo Worker' },
}))
function snapshot(sample) {
  return {
    demo: 'true',
    worker_name: 'Demo Worker',
    from_date: '2026-10-10',
    to_date: sample ? '2026-12-09' : date,
    issued_on: sample ? '2026-12-09' : date,
    expires_on: sample ? '2027-03-09' : '2027-01-19',
    declared_count: '0',
    disputed_count: '1',
    witness_count: '2',
    witnesses: links.map((l) => ({
      display_name: l.display_name,
      signed_up_on: '2026-10-15',
      new_account: 'true',
    })),
    months: [100000, 215000, sample ? 205000 : 305000].map((n, i) => ({
      month: '2026-' + (10 + i),
      confirmed_count: String(i === 0 ? 1 : i === 2 && !sample ? 3 : 2),
      totals_minor: { COP: String(n * 100) },
    })),
  }
}
async function shot(key) {
  const phone = ['confirm', 'verify', 'dispute'].includes(key)
  const viewport = phone
    ? { width: 390, height: 844 }
    : { width: 1920, height: 1080 }
  const ctx = await browser.newContext({
    baseURL,
    viewport,
    deviceScaleFactor: 1,
    isMobile: phone,
    hasTouch: phone,
    recordVideo: { dir, size: viewport },
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(3500)
  await p.clock.setFixedTime(new Date(iso))
  const data = snapshot(key === 'sample'),
    content = canonicalize(data),
    digest = createHash('sha256').update(content).digest('hex')
  const cert = {
    content,
    digest,
    worker_id: 'worker',
    expires_at: data.expires_on + 'T18:00:00Z',
    revoked_at: null,
    withdrawn_at: null,
  }
  let id =
    key === 'dispute'
      ? 'payer0'
      : ['landing', 'confirm', 'verify', 'excluded', 'sample'].includes(key)
        ? null
        : 'worker'
  let decision = ['result', 'history'].includes(key) ? 'confirm' : null,
    recorded = key !== 'record',
    issued = key === 'letter'
  const history = key === 'history'
  function payment() {
    return {
      id: 'payment',
      link: links[0],
      payment_version: (history ? [2, 1] : [1]).map((n) => ({
        id: 'v' + n,
        version_number: n,
        amount_minor:
          key === 'dispute' ? 8000000 : 10000000 + (n - 1) * 1000000,
        currency: 'COP',
        payment_date: history ? '2026-11-14' : date,
        method: 'cash',
        author_id: 'worker',
        created_at: iso,
        hash: 'hash' + n,
        confirmation: [
          {
            signer_id: 'worker',
            role: 'worker',
            decision: 'confirm',
            created_at: iso,
          },
          ...(decision
            ? [
                {
                  signer_id: 'payer0',
                  role: 'witness',
                  decision,
                  created_at: iso,
                },
              ]
            : []),
        ],
      })),
    }
  }
  await p.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      name = url.pathname.split('/').pop()
    if (url.origin !== baseURL) return route.abort()
    if (name === 'v')
      return route.fulfill({
        path: '../../../.next/server/app/v.html',
        contentType: 'text/html',
      })
    if (name === 'letter') return route.fulfill({ status: 503 })
    if (!/^\/(auth|rest)\//.test(url.pathname)) return route.continue()
    const body = req.postDataJSON()
    if (name === 'email-otp') id = 'payer0'
    if (name === 'respond_to_version') decision = body.decision
    if (name === 'record_payment') recorded = true
    if (name === 'issue_certificate') issued = true
    const email = 'demo@example.test'
    const claims = Buffer.from(
      JSON.stringify({ sub: id, email, exp: 4102444800 }),
    ).toString('base64url')
    const responses = {
      methods: { magicLink: false, emailOtp: true, social: [] },
      'send-verification-otp': { success: true },
      'get-session': id
        ? {
            user: { id, email, emailVerified: true },
            session: {
              id: 'session',
              userId: id,
              token: 'mock',
              expiresAt: '2099-01-01T00:00:00Z',
            },
          }
        : null,
      token: { token: 'eyJhbGciOiJIUzI1NiJ9.' + claims + '.mock' },
      my_profile: [
        {
          user_id: id,
          name: id === 'worker' ? 'Demo Worker' : 'Demo Witness Alba',
          locale: 'en',
          time_zone: 'America/Bogota',
        },
      ],
      link: links,
      payment: url.searchParams.has('id')
        ? payment()
        : recorded
          ? [payment()]
          : [],
      record_payment: 'payment',
      prepare_certificate: data,
      issue_certificate: {
        id: 'certificate',
        token,
        expires_at: cert.expires_at,
      },
      list_certificates: issued
        ? [
            {
              ...data,
              id: 'certificate',
              status: 'active',
              short_code: digest
                .slice(0, 16)
                .toUpperCase()
                .match(/.{4}/g)
                .join('-'),
              expires_at: cert.expires_at,
              witness_withdrawal: false,
            },
          ]
        : [],
      certificate: [cert],
      verify_certificate: {
        status: 'active',
        content,
        digest,
        chain_intact: true,
      },
    }
    return route.fulfill({
      json: responses[name === 'email-otp' ? 'get-session' : name] ?? null,
    })
  })
  await p.addInitScript((phone) => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style')
      style.textContent =
        'input[type=email]{filter:blur(7px)}' + (phone ? '' : 'body{zoom:1.48}')
      document.head.append(style)
      const mask = () => {
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        )
        while (walker.nextNode()) {
          const node = walker.currentNode
          if (node.data.includes('demo@example.test'))
            node.parentElement.style.filter = 'blur(7px)'
          if (node.data.includes('official document'))
            node.data = node.data.replace('official document', '[…] document')
        }
      }
      new MutationObserver(mask).observe(document.body, {
        childList: true,
        subtree: true,
      })
      document.addEventListener('pointerdown', (e) => {
        const dot = document.createElement('div')
        dot.style.cssText =
          'position:fixed;pointer-events:none;z-index:99999;width:28px;height:28px;background:#3634a880;border:2px solid white;border-radius:50%;left:' +
          (e.clientX - 14) +
          'px;top:' +
          (e.clientY - 14) +
          'px'
        document.documentElement.append(dot)
        setTimeout(() => dot.remove(), 350)
      })
    })
  }, phone)
  const fast = process.env.FAST
  const start = Date.now()
  const at = async (s) =>
    p.waitForTimeout(fast ? 150 : Math.max(50, start + s * 1000 - Date.now()))
  const click = async (name, s) => {
    await at(s)
    await p.getByRole('button', { name, exact: true }).first().click()
  }
  const center = (loc) =>
    loc.evaluate((el) =>
      el.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    )
  try {
    await p.goto(
      ['confirm', 'dispute'].includes(key)
        ? '/confirm#p=payment'
        : ['excluded', 'verify', 'sample'].includes(key)
          ? '/v#t=' + token
          : '/',
    )
    switch (key) {
      case 'landing':
        await at(4)
        await center(p.getByText('How it works', { exact: true }).last())
        break
      case 'record':
        await click('Record payment', 1.6)
        await at(3)
        await p.getByLabel('Amount').pressSequentially('100000', { delay: 110 })
        await click('Save payment', 6)
        await at(8)
        await center(p.getByRole('link', { name: 'Ask for confirmation' }))
        break
      case 'confirm':
        await at(1.2)
        await p.getByLabel('Email address').fill('demo@example.test')
        await click('Send code', 2)
        await at(3)
        await p.getByLabel('6-digit code').fill('123456')
        await click('Sign in', 4)
        await click('Confirm payment', 7.5)
        break
      case 'dispute':
        await click("I don't recognise this payment", 2.5)
        await click('Report this payment', 5)
        break
      case 'history':
        await at(2)
        await p
          .getByText(/110,000/)
          .first()
          .click()
        await at(4)
        await p
          .locator('summary')
          .filter({ hasText: 'Version history' })
          .click()
        await p
          .locator('.version-history')
          .evaluate((el) => el.scrollIntoView({ behavior: 'smooth' }))
        await at(7)
        await center(p.locator('.version-history'))
        break
      case 'issue':
        await click('My certificates', 1)
        await click('Issue a certificate', 2.5)
        await at(4)
        await p.getByLabel('From').fill('2026-10-10')
        await click('Preview certificate', 6.5)
        await click('Issue certificate', 10)
        await at(12)
        await p.evaluate(() =>
          scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }),
        )
        break
      case 'letter':
        await click('My certificates', 0.8)
        await click('Write a letter', 2)
        await click('Write a letter', 4)
        await at(7)
        await center(p.getByText(/Facts from my certificate/).first())
        await at(11)
        await p
          .getByText("I've read it and it's right", { exact: true })
          .click()
        break
      case 'verify':
        for (const [s, y] of [
          [3, 540],
          [6, 1050],
          [9, 1700],
          [12, 0],
        ]) {
          await at(s)
          await p.evaluate((top) => scrollTo({ top, behavior: 'smooth' }), y)
        }
        await at(13)
        await p
          .getByLabel('Code on the paper')
          .pressSequentially(digest.slice(0, 16).toUpperCase(), { delay: 90 })
        await p.getByText('Matches the paper', { exact: true }).waitFor()
        break
      case 'excluded':
        await at(1)
        await center(p.getByText(/1 payment is disputed/))
        await at(3.5)
        await center(p.getByText('Payments per month'))
        break
    }
    await at(durations[key] + 1)
    console.log(key, (await p.locator('body').innerText()).slice(-450))
  } catch (e) {
    console.error(
      key,
      e.message,
      (await p.locator('body').innerText()).slice(-650),
    )
    process.exitCode = 1
  }
  await ctx.close()
  await p.video().saveAs(dir + '/' + key + '.webm')
  await p.video().delete()
}
const keys =
  process.argv.length > 2 ? process.argv.slice(2) : Object.keys(durations)
while (keys.length) await Promise.all(keys.splice(0, 3).map(shot))
await browser.close()
