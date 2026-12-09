import { spawnSync } from 'node:child_process'

// Amplify resets public and its migration ledger. Project migrations also own private.
const commands = [
  ['local', 'db', 'query', 'drop schema if exists private cascade'],
  ['local', 'reset', '--yes', '--seed'],
]

for (const command of commands) {
  const result = spawnSync('aws', ['amplifygen3', ...command], { stdio: 'inherit' })
  if (result.error) {
    console.error(result.error.message)
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}
