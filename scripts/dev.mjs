import { spawn } from 'node:child_process'

const insideLocalRun = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY === 'hpk_v1.local'
const command = insideLocalRun ? 'next' : 'aws'
const args = insideLocalRun ? ['dev'] : ['amplifygen3', 'local', 'run']

const child = spawn(command, [...args, ...process.argv.slice(2)], { stdio: 'inherit' })
child.on('error', (error) => {
  console.error(error.message)
  process.exitCode = 1
})
child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal === 'SIGINT' ? 130 : 1)
})
