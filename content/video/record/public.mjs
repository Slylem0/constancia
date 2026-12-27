import { chromium } from 'playwright'
import fs from 'node:fs'
const browser = await chromium.launch()
for (const key of process.argv.slice(2)) {
  const viewport = {
    width: key === 'story' ? 1160 : 1100,
    height: key === 'story' ? 650 : 930,
  }
  const p = await browser.newPage({
    viewport,
    recordVideo: { dir: 'raw', size: viewport },
  })
  p.setDefaultTimeout(7000)
  const wait = (s) => p.waitForTimeout(s * 1000)
  try {
    await p.goto(
      'https://constancia.amplify.app' +
        {
          story: '/',
          demo: '/demo',
          june: '/demo',
          cert: fs
            .readFileSync('../../README.md', 'utf8')
            .match(/\/v#t=[\w-]+/)[0],
        }[key],
    )
    await wait(1)
    if (key === 'story') {
      await p.evaluate(() =>
        document.querySelector('.story-steps').scrollIntoView(),
      )
      await wait(1)
    }
    console.log(key, Date.now())
    if (key === 'story') {
      await p.evaluate(
        () =>
          new Promise((resolve) => {
            const el = document.querySelector('.story-steps'),
              top = scrollY,
              range = el.offsetHeight - innerHeight
            const start = performance.now()
            function step(now) {
              // Center each transition on the next five-second subtitle.
              const elapsed = Math.max(0, now - start)
              const card = Math.floor((elapsed + 850) / 5000)
              const phase = Math.min(1, ((elapsed + 850) % 5000) / 1700)
              const position =
                card === 0 ? 0 : card - 1 + (1 - Math.cos(Math.PI * phase)) / 2
              scrollTo(0, top + (range * Math.min(6, position)) / 6)
              if (elapsed < 36000) requestAnimationFrame(step)
              else resolve()
            }
            requestAnimationFrame(step)
          }),
      )
    } else if (key === 'june') {
      await p
        .locator('summary')
        .filter({ hasText: /June 2026/ })
        .click()
      await p
        .locator('button')
        .filter({ hasText: /Jun 15/ })
        .click()
      await wait(1)
      await p
        .locator('summary')
        .filter({ hasText: /Version history/ })
        .click()
      await wait(1)
      const versions = p.locator('.version-history .receipt')
      for (const el of [
        versions.first(),
        p.locator('.demo-history'),
        versions.last(),
      ]) {
        const rect = await el.boundingBox()
        await p.evaluate(
          (y) => scrollTo({ top: y, behavior: 'instant' }),
          rect.y + (await p.evaluate(() => scrollY)) - 170,
        )
        await wait(0.3)
        console.log(await el.boundingBox(), await el.innerText())
        await wait(4.7)
      }
    } else if (key === 'demo') {
      for (const label of [
        'Record payment',
        'Save payment',
        'Ask for confirmation',
        'Margaret Collins',
        'Confirm payment',
      ]) {
        await wait(4)
        console.log(await p.locator('button').allTextContents())
        await p
          .getByRole('button', { name: new RegExp('^' + label) })
          .first()
          .click()
      }
      await wait(4)
    } else {
      const code = (await p.locator('body').innerText()).match(
        /[A-F0-9]{4}(-[A-F0-9]{4}){3}/,
      )[0]
      console.log(await p.locator('body').innerText())
      for (const [s, t] of [
        [5, 'Payments per month'],
        [8, 'Compare a printed copy'],
      ]) {
        await wait(s)
        await p
          .getByText(t, { exact: true })
          .first()
          .evaluate((el) =>
            el.scrollIntoView({ behavior: 'smooth', block: 'center' }),
          )
      }
      await wait(4)
      await p
        .getByLabel('Code on the paper')
        .pressSequentially(code.replaceAll('-', ''), { delay: 140 })
      await p.getByText('Matches the paper', { exact: true }).waitFor()
      await wait(5)
    }
    await wait(4)
  } catch (e) {
    console.error(e.message, await p.locator('body').innerText())
    process.exitCode = 1
  }
  await p.context().close()
  await p.video().saveAs('raw/' + key + '.webm')
  await p.video().delete()
}
await browser.close()
