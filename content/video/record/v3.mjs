import { chromium } from 'playwright'
import fs from 'node:fs'
const b = await chromium.launch()
async function take(key) {
  const viewport =
    key === 'hero' ? { width: 1160, height: 650 } : { width: 500, height: 760 }
  const p = await b.newPage({
    viewport,
    recordVideo: { dir: 'raw', size: viewport },
  })
  p.setDefaultTimeout(4000)
  const start = Date.now()
  try {
    await p.goto(
      'https://constancia.amplify.app' +
        (key === 'hero'
          ? '/'
          : key === 'paper'
            ? fs
                .readFileSync('../../README.md', 'utf8')
                .match(/\/v#t=[\w-]+/)[0]
            : '/demo'),
    )
    await p.waitForTimeout(1400)
    if (key === 'paper')
      await p
        .getByText('Payments per month', { exact: true })
        .first()
        .waitFor({ timeout: 15000 })
    const zero = Date.now()
    console.log(key, (zero - start) / 1000)
    const at = async (s) =>
      p.waitForTimeout(Math.max(0, zero + 1000 * s - Date.now()))
    const button = (name) => p.getByRole('button', { name }).first()
    async function focus(el, y = 160) {
      await el.evaluate(
        (e, y) =>
          scrollBy({
            top: e.getBoundingClientRect().top - y,
            behavior: 'smooth',
          }),
        y,
      )
    }
    if (key === 'hero') {
      await focus(p.getByText(/If anyone changes the amount/).first(), 310)
      await at(10)
    } else if (key === 'paper') {
      const code = (await p.locator('body').innerText()).match(
        /[A-F0-9]{4}(-[A-F0-9]{4}){3}/,
      )[0]
      await at(5)
      await focus(
        p.getByText('Payments per month', { exact: true }).first(),
        190,
      )
      await at(15.5)
      await focus(
        p.getByText('Compare a printed copy', { exact: true }).first(),
        180,
      )
      await at(17)
      await p
        .getByLabel('Code on the paper')
        .pressSequentially(code.replaceAll('-', ''), { delay: 175 })
      await p.getByText('Matches the paper', { exact: true }).waitFor()
      await at(26)
    } else if (key === 'tour') {
      for (const [t, name, y] of [
        [6.7, /^Record/],
        [8, /Save/, 620],
        [11, /Save/],
        [13, /Ask/],
        [15, /Switch/],
        [16, /Try a correction/, 535],
        [20, /Try a correction/],
        [21, /Send/, 660],
        [25, /Send/],
        [30.8, /Switch/],
        [34, /Open the December/],
        [35, /^Confirm/, 680],
        [39, /^Confirm/],
        [41, /Payment details/, 145],
        [47.7, /What happened/, 170],
      ]) {
        await at(t)
        if (y) await focus(t > 40 ? p.getByText(name).first() : button(name), y)
        else await button(name).click()
      }
      await at(53)
    } else if (key === 'june3') {
      await p
        .locator('summary')
        .filter({ hasText: /June 2026/ })
        .click()
      await button(/Jun 15/).click()
      await focus(p.locator('.demo-history'), 315)
      await at(7)
    } else {
      await button(/View sample letter/).click()
      await at(4)
      await focus(p.locator('.demo-letter'), 130)
      await at(10)
      await focus(p.locator('.demo-letter'), -100)
      await at(17)
    }
  } catch (e) {
    console.error(key, e.message, await p.locator('body').innerText())
    process.exitCode = 1
  }
  await p.context().close()
  await p.video().saveAs('raw/' + key + '.webm')
  await p.video().delete()
}
await Promise.all(process.argv.slice(2).map(take))
await b.close()
