import { execFileSync } from 'node:child_process'
import { expect, test } from 'vitest'

test.each(['production', 'preview', 'another-environment'])('012 AC-11 blocks %s before invoking AWS', target => {
  expect(() => execFileSync(process.execPath, ['scripts/seed-demo.mjs', target, 'https://example.test',
    ...['m','a','l'].map(name => name + '+constancia-demo@example.test')],
  { env: { NODE_ENV: 'test', PATH: '' }, stdio: 'pipe' })).toThrow(/--allow-hosted/)
})
