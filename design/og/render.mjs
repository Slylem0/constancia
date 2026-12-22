// Renders design/og/og.html to public/og.png at 1200 x 630 (spec 011 AC-7).
// Usage: node design/og/render.mjs   (Playwright's Chromium, already a dev dependency)
import { chromium } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const source = new URL('./og.html', import.meta.url)
const target = fileURLToPath(new URL('../../public/og.png', import.meta.url))
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.goto(source.href)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: target, type: 'png' })
await browser.close()
console.log(`wrote ${target}`)
