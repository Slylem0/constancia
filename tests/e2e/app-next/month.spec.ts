import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { as, openAs } from './fixture'

// Spec 017, one test per criterion. The backend is ./ledger.ts and the date is always December 10, 2026.
const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name })
const line = (page: Page, id: string) => page.locator(`[data-payment="${id}"]`)
const row = (page: Page, id: string) => page.locator(`[data-review="${id}"]`)
const wide = (page: Page) => page.viewportSize()!.width >= 1024
/** On a phone the calendar opens from the button at the top of the month. */
const openCalendar = async (page: Page) => {
  if (!wide(page)) await page.getByRole('button', { name: 'Calendar', exact: true }).click()
}
const section = (page: Page, name: string) => page.getByRole('navigation', { name: 'Account navigation' }).getByRole('button', { name })

test('AC-1, AC-5: the app opens on the current month, with a tab per month and a mark where something waits', async ({ page }) => {
  await openAs(page, 'marisol')
  await expect(heading(page, 'December 2026').first()).toBeVisible()
  const tabs = page.getByRole('navigation', { name: 'Months' }).getByRole('button')
  await expect(tabs).toHaveCount(3)
  await expect(tabs.nth(0)).toHaveAttribute('aria-current', /.+/)
  await expect(tabs.nth(0)).toContainText('2 wait for you')
  await tabs.nth(1).click()
  await expect(heading(page, 'November 2026').first()).toBeVisible()
  await expect(page.locator('.month-sheet')).toContainText('2 payments from December 2026 wait for you.')
  await page.getByRole('button', { name: 'See December 2026' }).click()
  await expect(heading(page, 'December 2026').first()).toBeVisible()
})

test('AC-2, AC-3: confirmed and declared are two amounts, never added, and disputed is in neither', async ({ page }) => {
  await openAs(page, 'marisol')
  await expect(page.locator('.total.confirmed')).toContainText(/210\.00\s*2 payments/)
  await expect(page.locator('.total.declared')).toContainText(/520\.00\s*5 payments/)
  await expect(page.getByText('1 disputed payment isn’t in these amounts.')).toBeVisible()
  await expect(page.locator('main')).not.toContainText('730.00')
})

test('AC-4, AC-21: each payment is under the person it waits for, and a closed connection is said as it is', async ({ page }) => {
  await openAs(page, 'marisol')
  await expect(page.locator('.turn.mine .line')).toHaveCount(2)
  await expect(page.locator('.turn.theirs .line')).toHaveCount(4)
  await expect(page.locator('.turn.done .line')).toHaveCount(2)
  await page.getByRole('navigation', { name: 'Months' }).getByRole('button', { name: 'Nov' }).click()
  await expect(page.locator('.turn.stuck')).toContainText('Can’t be confirmed any more')
  await expect(page.locator('.turn.stuck')).toContainText('invite them again')
  if (!wide(page)) await page.getByRole('button', { name: 'See all 5 confirmed payments' }).click()
  await expect(page.locator('.turn.done .line')).toHaveCount(5)
})

test('AC-6: a day with payments leads to them, an empty day starts a record, a future day does nothing', async ({ page }) => {
  await openAs(page, 'marisol')
  const calendar = page.locator('.calendar')
  await openCalendar(page)
  await calendar.getByRole('button', { name: /December 9|Dec 9/ }).click()
  await expect(line(page, 'p-01')).toBeFocused()
  await expect(calendar.getByRole('button', { name: /11/ })).toHaveCount(0)
  await calendar.getByRole('button', { name: /Record a payment on .*10/ }).click()
  await expect(page.getByLabel('Payment date')).toHaveValue('2026-12-10')
})

test('AC-7: a payer sees what they paid and is asked to review, not to record', async ({ page }) => {
  await openAs(page, 'luz')
  await expect(heading(page, 'What you paid')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Review 4 payments' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0)
  await expect(page.locator('.sides')).toHaveCount(0)
})

test('AC-8: someone who is paid and pays switches sides, and the totals follow', async ({ page }) => {
  await openAs(page, 'patricia')
  await expect(page.locator('.total.declared')).toContainText('60.00')
  await expect(page.locator('.total')).toHaveCount(2)
  await page.getByRole('button', { name: /^I pay/ }).click()
  await expect(page.locator('.total.declared')).toContainText('100.00')
  await expect(page.locator('.total')).toHaveCount(2)
})

test('AC-9, AC-10: nothing starts ticked, and each confirmation names the version on its row', async ({ page }) => {
  const app = await openAs(page, 'luz')
  await page.getByRole('button', { name: 'Review 4 payments' }).click()
  const boxes = page.getByRole('checkbox')
  await expect(boxes).toHaveCount(4)
  for (const box of await boxes.all()) await expect(box).not.toBeChecked()
  await expect(row(page, 'p-01')).toContainText(/90\.00.*Dec 9.*Cash.*Recorded by Emily Carter/)
  await expect(page.getByRole('button', { name: 'Confirm payment', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Tick all', exact: true }).click()
  await row(page, 'p-04').getByRole('checkbox').uncheck()
  await page.getByRole('button', { name: /^Confirm 3 payments for USD\s240\.00$/ }).click()
  await expect(page.getByText('Confirmed: 3. Left to review: 1.')).toBeFocused()
  expect(app.sent('respond_to_version').map(call => call.body)).toEqual(['p-01', 'p-19', 'p-06'].map(id =>
    ({ version_id: `${id}-v1`, seen_hash: `${id}-v1-hash`, decision: 'confirm' })))
})

test('AC-11: a payment that changed is refused, shown with both values and left for the payer to tick again', async ({ page }) => {
  const app = await openAs(page, 'luz')
  await page.getByRole('button', { name: 'Review 4 payments' }).click()
  as(app.ledger, 'marisol', 'correct_payment', { payment_id: 'p-01', current_hash: 'p-01-v1-hash', amount_minor: 9_500,
    currency: 'USD', paid_on: '2026-12-09', method: 'cash' })
  await page.getByRole('button', { name: 'Tick all', exact: true }).click()
  await page.getByRole('button', { name: /^Confirm 4 payments/ }).click()
  await expect(page.getByText('Confirmed: 3. Left to review: 1.')).toBeVisible()
  await expect(row(page, 'p-01')).toContainText('95.00')
  await expect(row(page, 'p-01')).toContainText(/Before: USD\s90\.00/)
  await expect(row(page, 'p-01').getByRole('checkbox')).not.toBeChecked()
  expect(app.sent('respond_to_version').filter(call => call.body.version_id === 'p-01-v2')).toHaveLength(0)
  await row(page, 'p-01').getByRole('checkbox').check()
  await page.getByRole('button', { name: /^Confirm 1 payment for USD\s95\.00$/ }).click()
  await expect(page.getByText('Nothing left to review in December 2026.')).toBeVisible()
  expect(app.sent('respond_to_version').at(-1)!.body).toMatchObject({ version_id: 'p-01-v2', seen_hash: 'p-01-v2-hash' })
})

test('AC-12: correcting or not recognising a row leaves it out of the batch and touches only that payment', async ({ page }) => {
  const app = await openAs(page, 'luz')
  await page.getByRole('button', { name: 'Review 4 payments' }).click()
  await page.getByRole('button', { name: 'Tick all', exact: true }).click()
  await row(page, 'p-01').getByRole('button', { name: /Something isn’t right/ }).click()
  await expect(row(page, 'p-01').getByRole('checkbox')).not.toBeChecked()
  await expect(page.getByRole('button', { name: /^Confirm 3 payments/ })).toBeVisible()
  await row(page, 'p-01').getByRole('button', { name: 'I don\'t recognise this payment' }).click()
  expect(app.sent('respond_to_version')).toHaveLength(0)
  await row(page, 'p-01').locator('.review-fix .action:not(.secondary)').click()
  await expect(row(page, 'p-01')).toContainText('Marked as not recognised. Emily Carter can correct it.')
  await row(page, 'p-04').getByRole('button', { name: /Something isn’t right/ }).click()
  await row(page, 'p-04').getByRole('button', { name: 'Correct amount or date' }).click()
  await row(page, 'p-04').getByLabel('Amount').fill('80')
  await row(page, 'p-04').locator('form button[type=submit]').click()
  await expect(row(page, 'p-04')).toContainText('You corrected it. Now Emily Carter has to confirm it.')
  await expect(row(page, 'p-04')).toContainText('80.00')
  expect(app.sent('respond_to_version').map(call => call.body)).toEqual([
    { version_id: 'p-01-v1', seen_hash: 'p-01-v1-hash', decision: 'unrecognized' }])
  expect(app.sent('correct_payment')).toHaveLength(1)
  await expect(page.getByRole('button', { name: /^Confirm 2 payments/ })).toBeVisible()
})

test('AC-13: when the connection drops, each row says what happened to it and one tap finishes', async ({ page }) => {
  const app = await openAs(page, 'luz')
  await page.getByRole('button', { name: 'Review 4 payments' }).click()
  await page.getByRole('button', { name: 'Tick all', exact: true }).click()
  // The second answer reaches the server, but the reply is lost.
  let answers = 0
  app.hook.before = async call => call.name === 'respond_to_version' && ++answers === 2 ? 'drop-after' : undefined
  await page.getByRole('button', { name: /^Confirm 4 payments/ }).click()
  await expect(row(page, 'p-01')).toContainText('You confirmed it')
  await expect(row(page, 'p-19')).toContainText('we don’t know if it was confirmed')
  await expect(row(page, 'p-04')).toContainText('Not sent')
  await expect(row(page, 'p-06').getByRole('checkbox')).toBeChecked()
  expect(answers).toBe(2)
  app.hook.before = undefined
  await page.getByRole('button', { name: /^Confirm 3 payments/ }).click()
  await expect(page.getByText('Nothing left to review in December 2026.')).toBeVisible()
  expect(app.ledger.rows.find(entry => entry.id === 'p-19')!.versions[0].confirmation).toHaveLength(2)
})

test('AC-14: after answering from a link, the payer learns how many more wait', async ({ page }) => {
  await openAs(page, 'luz', { path: '/confirm#p=p-01' })
  await page.getByRole('button', { name: 'Confirm payment' }).click()
  await expect(page.locator('.more-waiting')).toContainText('3 more payments wait for you.')
  await page.getByRole('link', { name: 'See all your payments' }).click()
  await expect(heading(page, 'What you paid')).toBeVisible()
})

test('AC-15, AC-17: an empty account offers one step at a time until the first confirmed payment', async ({ page }) => {
  const app = await openAs(page, 'new', { seed: false })
  const steps = page.locator('.next-steps')
  await expect(steps.getByRole('listitem')).toHaveCount(4)
  await expect(page.locator('main .action:not(.secondary)')).toHaveCount(1)
  await expect(page.getByText('Issue a certificate')).toHaveCount(0)
  as(app.ledger, 'new', 'invite_witness', { display_name: 'Margaret Collins' })
  await page.reload()
  await expect(steps.getByRole('button', { name: 'Check the invitation' })).toBeVisible()
  as(app.ledger, 'luz', 'accept_invitation', { token: 'invite-1' })
  await page.reload()
  await steps.getByRole('button', { name: 'Record payment' }).click()
  await page.getByLabel('Amount').fill('50000')
  await page.getByRole('button', { name: 'Save payment' }).click()
  await expect.poll(() => app.ledger.rows.length).toBe(1)
  await page.reload()
  await expect(steps.getByRole('link', { name: 'Ask for confirmation' })).toHaveAttribute('href', /wa\.me/)
  const [paid] = app.ledger.rows
  as(app.ledger, 'luz', 'respond_to_version', { version_id: paid.versions[0].id, seen_hash: paid.versions[0].hash, decision: 'confirm' })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Issue a certificate' })).toBeVisible()
  await expect(steps).toHaveCount(0)
})

test('AC-16: accepting an invitation says what comes next and leads to a page that explains itself', async ({ page }) => {
  await openAs(page, 'new', { path: '/join#i=invite-andres' })
  await page.getByRole('button', { name: /accept/i }).click()
  await expect(page.getByText('Your page shows every payment they record')).toBeVisible()
  await page.getByRole('link', { name: 'Go to my page' }).click()
  await expect(page.getByText(/Nothing to review yet\. When Emily Carter records/)).toBeVisible()
})

test('AC-18: a disputed payment tells each party what it means and what they can do', async ({ page }) => {
  await openAs(page, 'marisol')
  await line(page, 'p-03').click()
  await expect(page.getByText(/Karen Hughes doesn’t recognise this payment, so it isn’t in any total/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Correct amount or date' })).toBeVisible()
})

test('AC-19: silence of three days or more is counted, and asking again reveals neither amount nor date', async ({ page }) => {
  await openAs(page, 'marisol')
  await expect(page.getByText('No answer for 5 days. Until they confirm, it stays as declared.')).toBeVisible()
  const href = await page.getByRole('link', { name: /Ask for confirmation/ }).first().getAttribute('href')
  expect(decodeURIComponent(href!)).not.toMatch(/90[.,]?000|90[.,]00|2026|Dec/)
})

test('AC-20: an invitation says until when it works, and an expired one is made again with the name in place', async ({ page }) => {
  await openAs(page, 'marisol')
  await section(page, 'My clients').click()
  await expect(page.getByText('The link works until December 15, 2026.')).toBeVisible()
  const expired = page.locator('tr, li').filter({ hasText: 'Laura Bennett' })
  await expect(expired).toContainText('expired on December 5, 2026')
  await expired.getByRole('button', { name: /Invite again/ }).click()
  await expect(page.getByRole('textbox')).toHaveValue('Laura Bennett')
})

test('AC-22: without a connection the strip shows, nothing moves and the month stays readable', async ({ page, context }) => {
  await openAs(page, 'marisol')
  const title = heading(page, 'December 2026').first()
  await expect(title).toBeVisible()
  const before = await title.boundingBox()
  await context.setOffline(true)
  await expect(page.getByText('No connection. This may be out of date.')).toBeVisible()
  expect(await title.boundingBox()).toEqual(before)
  await expect(page.locator('.line')).toHaveCount(8)
  await context.setOffline(false)
  await expect(page.locator('.offline-strip')).toHaveCount(0)
})

test('AC-23: saving again after a lost answer opens the payment instead of recording it twice', async ({ page }) => {
  const app = await openAs(page, 'marisol')
  await page.getByRole('button', { name: 'Record payment', exact: true }).click()
  await page.getByLabel('Amount').fill('75000')
  app.hook.before = async call => call.name === 'record_payment' ? 'drop-after' : undefined
  await page.getByRole('button', { name: 'Save payment' }).click()
  await expect(page.getByRole('alert').filter({ hasText: /\w/ })).toBeVisible()
  app.hook.before = undefined
  await page.getByRole('button', { name: 'Save payment' }).click()
  await expect(page.getByText('It was already saved the first time. We didn’t record it twice.')).toBeVisible()
  expect(app.ledger.rows.filter(entry => entry.id.startsWith('p-new'))).toHaveLength(1)
})

test('AC-24: a payment opens from what is loaded, and answers for the version on screen', async ({ page }) => {
  const app = await openAs(page, 'luz')
  await expect(line(page, 'p-01')).toBeVisible()
  let release = () => {}
  const held = new Promise<void>(resolve => { release = resolve })
  app.hook.before = async call => { if (call.name === 'payment') await held }
  as(app.ledger, 'marisol', 'correct_payment', { payment_id: 'p-01', current_hash: 'p-01-v1-hash', amount_minor: 9_500,
    currency: 'USD', paid_on: '2026-12-09', method: 'cash' })
  await line(page, 'p-01').click()
  await expect(page.locator(wide(page) ? '.detail-panel' : 'main').getByText(/USD\s90\.00/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Confirm payment' }).click()
  await expect.poll(() => app.sent('respond_to_version').length).toBe(1)
  expect(app.sent('respond_to_version')[0].body.version_id).toBe('p-01-v1')
  release()
  await expect(page.getByText(/USD\s95\.00/).first()).toBeVisible()
  expect(app.ledger.rows.find(entry => entry.id === 'p-01')!.versions[1].confirmation).toHaveLength(1)
})

test('AC-25: while the month loads the page already has its shape', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>(resolve => { release = resolve })
  const app = await openAs(page, 'marisol', { path: '/privacy' })
  app.hook.before = async call => { if (call.name === 'payment') await held }
  await page.goto('/')
  await expect(page.locator('.skeleton .total').first()).toBeVisible()
  release()
  await expect(page.locator('.line')).toHaveCount(8)
})

test('AC-26, AC-27: the frame fits the phone, and on a desktop the calendar sits beside the month', async ({ page }) => {
  await openAs(page, 'marisol')
  await expect(page.locator('.line').first()).toBeVisible()
  const width = page.viewportSize()!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  const sheet = (await page.locator('.month-sheet').boundingBox())!
  if (!wide(page)) {
    const bar = page.locator('.app-nav')
    const box = (await bar.boundingBox())!
    expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height)
    await expect(bar.getByRole('button')).toHaveCount(4)
    await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0)
    await section(page, 'Profile').click()
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
    return
  }
  const calendar = (await page.locator('.calendar').boundingBox())!
  expect(calendar.x).toBeGreaterThan(sheet.x + sheet.width)
  const before = (await line(page, 'p-07').boundingBox())!
  await line(page, 'p-07').click()
  await expect(page.getByRole('region', { name: 'Payment details' })).toBeVisible()
  await expect(page.locator('.calendar')).toHaveCount(0)
  expect(Math.abs((await line(page, 'p-07').boundingBox())!.x - before.x)).toBeLessThan(1)
})

test('AC-28: every screen passes axe, and closing a payment returns to its line', async ({ page }) => {
  const clean = async (name: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => `${name}: ${id} ${nodes[0].html}`)).toEqual([])
    await expect(page.locator('main')).toHaveCount(1)
    await expect(page.locator('h1')).toHaveCount(1)
  }
  await openAs(page, 'marisol')
  await line(page, 'p-01').focus()
  await clean('month')
  await page.keyboard.press('Enter')
  // On the wide layout focus stays on the line, so the list can be read down with the payment beside it (spec 013).
  await expect(wide(page) ? line(page, 'p-01') : heading(page, 'Payment details')).toBeFocused()
  await expect(heading(page, 'Payment details')).toBeVisible()
  await clean('payment')
  await page.getByRole('button', { name: wide(page) ? 'Close details' : 'Back to December 2026' }).click()
  await expect(line(page, 'p-01')).toBeFocused()
  await page.getByRole('navigation', { name: 'Months' }).getByRole('button', { name: 'Nov' }).click()
  await clean('past month')
  await section(page, 'My clients').click()
  await expect(page.getByText('Expired invitation')).toBeVisible()
  await clean('clients')
})

test('AC-28: the review passes axe and works from the keyboard', async ({ page }) => {
  await openAs(page, 'luz')
  await page.getByRole('button', { name: 'Review 4 payments' }).press('Enter')
  await expect(heading(page, 'Review December 2026')).toBeFocused()
  await row(page, 'p-01').getByRole('checkbox').press('Space')
  await row(page, 'p-04').getByRole('button', { name: /Something isn’t right/ }).press('Enter')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id} ${nodes[0].html}`)).toEqual([])
  await page.getByRole('button', { name: /^Confirm 1 payment/ }).press('Enter')
  await expect(page.getByText('Confirmed: 1. Left to review: 3.')).toBeFocused()
})

const sections = (page: Page) => page.locator('nav').filter({ has: page.locator('.nav-icon') }).getByRole('button')

for (const [locale, names, collects] of [
  ['en', ['What you paid', 'Who you pay', 'Profile'], /client|certificate/i],
  ['es-CO', ['Lo que pagaste', 'A quién le pagas', 'Perfil'], /cliente|constancia/i],
] as const) {
  test(`AC-29: someone who only pays finds no section for collecting money (${locale})`, async ({ page }) => {
    await openAs(page, 'luz', { locale })
    await expect(sections(page)).toHaveCount(3)
    for (const [index, name] of names.entries()) await expect(sections(page).nth(index)).toHaveAccessibleName(name)
    await sections(page).nth(1).click()
    await expect(heading(page, names[1])).toBeVisible()
    await expect(sections(page).nth(1)).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('main')).toContainText(locale === 'en' ? 'Emily Carter' : 'Mariana Torres')
    await expect(page.locator('main')).not.toContainText(collects)
    // Leaving a connection is the payer's right (001 AC-13), so this section can be renamed but not dropped.
    await expect(page.locator('main').getByRole('button', { name: locale === 'en' ? 'Leave this link' : 'Salir de este vínculo' }).first()).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => `${id} ${nodes[0].html}`)).toEqual([])
  })
}

test('AC-29: someone who is paid and pays keeps every section', async ({ page }) => {
  await openAs(page, 'patricia')
  await expect(sections(page)).toHaveCount(4)
  for (const name of ['My payments', 'My clients', 'My certificates', 'Profile']) await expect(section(page, name)).toBeVisible()
})

test('AC-29: a payer who invites someone starts collecting and gets every section', async ({ page }) => {
  await openAs(page, 'luz')
  await page.getByRole('button', { name: 'Invite a client' }).click()
  await expect(section(page, 'What you paid')).toHaveAttribute('aria-current', 'page')
  await page.getByLabel('Client display name').fill('Anna Reed')
  await page.getByRole('button', { name: 'Create invitation' }).click()
  await expect(heading(page, 'Invitation ready')).toBeVisible()
  await section(page, 'What you paid').click()
  await expect(sections(page)).toHaveCount(4)
  await expect(section(page, 'My clients')).toBeVisible()
})

test('AC-29: while the app doesn’t know yet who collects, it doesn’t guess', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>(resolve => { release = resolve })
  const app = await openAs(page, 'luz', { path: '/privacy' })
  app.hook.before = async call => { if (call.name === 'link') await held }
  await page.goto('/')
  await expect(page.locator('.skeleton')).toBeVisible()
  await expect(page.getByRole('button', { name: /My clients|My certificates/ })).toHaveCount(0)
  release()
  await expect(sections(page)).toHaveCount(3)
})

test('AC-29: if the first load fails, Payments tries again and Profile is still within reach', async ({ page }) => {
  const app = await openAs(page, 'luz', { path: '/privacy' })
  app.hook.before = async call => call.name === 'link' ? 'drop' : undefined
  await page.goto('/')
  await expect(sections(page)).toHaveCount(2)
  app.hook.before = undefined
  await sections(page).first().click()
  await expect(heading(page, 'What you paid')).toBeVisible()
  await expect(page.locator('.line').first()).toBeVisible()
})

test('AC-30: on a phone a long confirmed list is folded, and nothing that waits ever is', async ({ page }) => {
  await openAs(page, 'marisol')
  // December: two wait for her, four for someone else, two are confirmed. Too few to fold.
  await expect(page.locator('.line')).toHaveCount(8)
  await expect(page.getByRole('button', { name: /confirmed payments/ })).toHaveCount(0)
  await page.getByRole('navigation', { name: 'Months' }).getByRole('button', { name: 'Nov' }).click()
  const done = page.locator('.turn.done .line')
  const all = page.getByRole('button', { name: 'See all 5 confirmed payments' })
  await expect(page.locator('.turn.stuck .line')).toHaveCount(1)
  await expect(page.locator('.total.confirmed')).toContainText('5 payments')
  if (wide(page)) {
    await expect(done).toHaveCount(5)
    await expect(all).toHaveCount(0)
    return
  }
  await expect(done).toHaveCount(3)
  await expect(all).toHaveAttribute('aria-expanded', 'false')
  await all.press('Enter')
  await expect(done).toHaveCount(5)
  await expect(line(page, 'p-12')).toBeFocused()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id} ${nodes[0].html}`)).toEqual([])
  // Coming back from a payment that was folded returns to its line.
  await line(page, 'p-14').click()
  await page.getByRole('button', { name: 'Back to November 2026' }).click()
  await expect(line(page, 'p-14')).toBeFocused()
  await page.getByRole('button', { name: 'Show fewer' }).click()
  await expect(done).toHaveCount(3)
  await expect(all).toBeFocused()
})

for (const who of ['marisol', 'luz', 'patricia'] as const) for (const locale of ['en', 'es-CO'] as const) {
  test(`AC-31: the two totals and the calendar button are on the first screen (${who}, ${locale})`, async ({ page }) => {
    test.skip(wide(page), 'On a wide screen the calendar is always beside the month (AC-27)')
    await openAs(page, who, { locale })
    const button = page.getByRole('button', { name: locale === 'en' ? 'Calendar' : 'Calendario', exact: true })
    await expect(button).toBeInViewport({ ratio: 1 })
    const bar = (await page.locator('.app-nav').boundingBox())!
    const declared = (await page.locator('.total.declared').boundingBox())!
    expect((await button.boundingBox())!.y).toBeLessThan((await page.locator('.total.confirmed').boundingBox())!.y)
    expect(declared.y + declared.height).toBeLessThanOrEqual(bar.y)
  })
}

test('AC-31: on a phone the calendar opens under the totals, and a day leads to a folded payment', async ({ page }) => {
  await openAs(page, 'marisol')
  const calendar = page.locator('.calendar')
  const button = page.getByRole('button', { name: 'Calendar', exact: true })
  if (wide(page)) {
    await expect(calendar).toBeVisible()
    await expect(button).toHaveCount(0)
    return
  }
  await expect(calendar).toHaveCount(0)
  await page.getByRole('navigation', { name: 'Months' }).getByRole('button', { name: 'Nov' }).click()
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(heading(page, 'Days of November 2026')).toBeFocused()
  await expect(heading(page, 'Days of November 2026')).toBeInViewport()
  const top = (await calendar.boundingBox())!.y
  expect(top).toBeGreaterThan((await page.locator('.total.declared').boundingBox())!.y)
  expect(top).toBeLessThan((await page.locator('.turn').first().boundingBox())!.y)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id} ${nodes[0].html}`)).toEqual([])
  await calendar.getByRole('button', { name: /^November 5/ }).click()
  await expect(line(page, 'p-14')).toBeFocused()
  await button.click()
  await expect(calendar).toHaveCount(0)
})
