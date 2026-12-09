import { createHash } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'

// Each worktree gets its own port (3100–3899) so parallel checkouts never share a server.
// E2E_PORT overrides it.
const port = Number(process.env.E2E_PORT)
  || 3100 + createHash('sha256').update(process.cwd()).digest().readUInt16BE(0) % 800
const baseURL = `http://localhost:${port}`

// The suite mocks /auth and /rest with page.route, so the build only needs a non-empty backend
// config, baked in at build time. Pin it instead of inheriting whatever the shell (or
// `aws amplifygen3 local run`) exported, and drop the AWS CLI bundle's library path, which
// breaks Node (libffi). Set E2E_BACKEND_URL to build against a real local backend instead.
const backendURL = process.env.E2E_BACKEND_URL ?? baseURL
const inherited = { ...process.env }
delete inherited.LD_LIBRARY_PATH
const serverEnv = {
  ...inherited,
  ...(process.env.LD_LIBRARY_PATH_ORIG ? { LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH_ORIG } : {}),
  NEXT_PUBLIC_AMPLIFY_BACKEND_URL: backendURL,
  NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.local',
  AMPLIFY_BACKEND_URL: backendURL,
  AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.local',
} as Record<string, string>

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL },
  webServer: {
    command: `npx next build && npx next start --port ${port}`,
    url: baseURL,
    timeout: 180_000,
    reuseExistingServer: false,
    env: serverEnv,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 5'], viewport: { width: 360, height: 800 } } },
  ],
})
