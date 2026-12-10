import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e-real',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  forbidOnly: Boolean(process.env.CI),
  outputDir: 'test-results/real',
  use: { baseURL: process.env.REAL_E2E_URL ?? 'http://localhost:3400' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
})
