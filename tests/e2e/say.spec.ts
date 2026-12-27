import { test, expect } from '@playwright/test'

test('AC-4 anonymous keyboard review and discard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() =>
    Object.assign(window, { SpeechRecognition: undefined, webkitSpeechRecognition: undefined }),
  )
  await page.goto('/say')
  await expect(page.getByRole('button', { name: 'Speak' })).toHaveCount(0)
  await page.locator('.lang').click()
  await page.context().setOffline(true)
  await page.locator('textarea').fill('Ana me pagó cien mil por Nequi dato privado')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('h2')).toBeFocused()
  await expect(page.locator('body')).toContainText('privado')
  await expect(page.getByText('¿Qué día?')).toBeVisible()
  await expect(page.getByText('cien mil', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: /cien mil|100k/i }).click()
  await expect(page.locator('input[inputmode=numeric]')).toHaveValue('100000')
  await page.keyboard.press('Escape')
  await page.getByText('¿Qué día?').click()
  await page.locator('input[type=date]').fill('2025-01-01')
  await page.getByRole('button', { name: 'Listo' }).click()
  await expect(page.locator('.receipt')).toBeVisible()
  await expect(page.getByText('¿Qué día?')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByText('Volver a empezar').click()
  await expect(page.locator('textarea')).toHaveValue('')
  await expect(page.locator('body')).not.toContainText('privado')
})
test('AC-5 speech is optional, disclosed and tap only', async ({ page }) => {
  await page.addInitScript(() =>
    Object.assign(window, {
      SpeechRecognition: class {
        lang = ''
        start() {
          document.title = this.lang
          Object.assign(window, { mock: this })
        }
        abort() {}
      },
    }),
  )
  await page.goto('/say')
  await expect(page.getByText(/browser may send/)).toBeVisible()
  expect(await page.title()).not.toBe('en-US')
  await page.getByRole('button', { name: 'Speak' }).click()
  await expect(page).toHaveTitle('en-US')
  await page.evaluate(() =>
    Reflect.get(window, 'mock').onresult({
      results: [Object.assign([{ transcript: 'Luz just sent' }], { isFinal: false })],
    }),
  )
  await expect(page.getByRole('status').filter({ hasText: 'Luz just sent' })).toBeVisible()
  await page.getByText('Stop listening').click()
  await expect(page.locator('body')).not.toContainText('Luz just sent')
  await page.locator('textarea').fill('Ana paid 100k')
})

test('AC-5 failed recognition and a new Spanish dictation', async ({ page }) => {
  await page.addInitScript(() => {
    let attempts = 0
    Object.assign(window, {
      SpeechRecognition: class {
        lang = ''
        onerror!: () => void
        onresult!: (event: unknown) => void
        start() {
          if (!attempts++) this.onerror()
          else this.onresult({ results: [[{ transcript: this.lang === 'es-CO' ? 'Ana me pagó 100k' : '' }]] })
        }
        abort() {}
      },
    })
  })
  await page.goto('/say')
  await page.locator('.lang').click()
  await page.getByText('Hablar').click()
  await expect(page.getByText(/No pudimos escucharte/)).toBeVisible()
  await page.locator('textarea').fill('Ana')
  await page.getByText('Hablar').click()
  await expect(page.locator('textarea')).toHaveValue('Ana me pagó 100k')
  await page.getByText('Revisar pago').click()
  await page.getByRole('button', { name: /cien mil|100k/i }).click()
  await expect(page.locator('input[inputmode=numeric]')).toHaveValue('100000')
})

test('AC-9 four examples and inline corrections', async ({ page }) => {
  await page.goto('/say')
  const examples = page.locator('aside button')
  await expect(examples).toHaveCount(4)
  for (const i of [0, 1, 2, 3]) {
    await examples.nth(i).click()
    await expect(page.locator('h2')).toBeFocused()
    if (i === 0) {
      await expect(page.locator('.receipt')).toBeVisible()
      await page.getByRole('button', { name: /a hundred dollars/ }).click()
      await page.locator('input[inputmode=decimal]').fill('45.25')
      await page.keyboard.press('Enter')
      await expect(page.locator('.receipt')).toContainText('45.25')
    } else {
      await expect(page.locator('.receipt')).toHaveCount(0)
      await expect(page.getByText(['', 'How did they pay?', 'How much?', /still owed/][i])).toBeVisible()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByText('Start over').click()
  }
})

test('AC-4 keep final punctuation with the marked date', async ({ page }) => {
  await page.goto('/say')
  await page.locator('aside button').first().click()
  await expect(page.locator('#say-date > span')).toHaveText('today.')
})
