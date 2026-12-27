// Try the signed-in app without a backend: `node tests/e2e/app-next/try.mjs`
//
// Starts Next in development mode and an in-memory backend, both on this computer. A link on the backend's
// own page chooses who you are and keeps it in a cookie, so a normal and a private window can be the two
// sides of the same payment. Nothing is saved: stopping the script forgets every change.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createLedger, namesByLocale } from './ledger.ts'

const port = Number(process.env.APP_PORT) || 3977
const backendPort = port + 1
const people = {
  marisol: 'The worker', luz: 'Who pays', patricia: 'Works and pays', new: 'An empty account',
  hernandez: 'A client who has not answered', rosa: 'A client who left',
}
const locale = process.env.APP_LOCALE === 'es-CO' ? 'es-CO' : 'en'
const ledger = createLedger({ locale })
const delay = Number(process.env.APP_DELAY ?? 250)

const server = createServer((request, response) => {
  const origin = request.headers.origin ?? ''
  const headers = {
    'access-control-allow-origin': origin || '*', 'access-control-allow-credentials': 'true', vary: 'Origin',
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'access-control-allow-headers': request.headers['access-control-request-headers'] ?? '*',
  }
  if (request.method === 'OPTIONS') return response.writeHead(204, headers).end()
  let raw = ''
  request.on('data', chunk => { raw += chunk })
  request.on('end', () => {
    const url = new URL(request.url, `http://localhost:${backendPort}`)
    const name = url.pathname.split('/').at(-1)
    if (url.pathname === '/') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      return response.end(`<!doctype html><title>Try the app</title><h1>Who are you?</h1><ul>${Object.entries(people)
        .map(([id, role]) => `<li><a href="/as/${id}">${role} (${namesByLocale[locale][id]})</a></li>`).join('')}</ul>`)
    }
    if (url.pathname.startsWith('/as/') && Object.hasOwn(people, name)) return response.writeHead(302, {
      'set-cookie': `try_person=${name}; Path=/; SameSite=Lax`, location: `http://localhost:${port}/` }).end()
    const chosen = /(?:^|; )try_person=(\w+)/.exec(request.headers.cookie ?? '')?.[1]
    if (name === 'sign-out') headers['set-cookie'] = 'try_person=; Path=/; Max-Age=0'
    // Data requests carry the mock token; only sign-in requests carry the cookie.
    const claims = request.headers.authorization?.split('.')[1]
    let who = chosen
    try { if (claims) who = JSON.parse(Buffer.from(claims, 'base64url').toString()).sub } catch { /* Keep the cookie. */ }
    if (!Object.hasOwn(people, who ?? '')) who = null
    let body = {}
    try { body = raw ? JSON.parse(raw) : {} } catch { /* Not JSON: treat it as empty. */ }
    const reply = ledger.handle(who, name, url.searchParams, body)
    setTimeout(() => {
      response.writeHead(reply.status, { ...headers, 'content-type': 'application/json' })
      response.end(JSON.stringify(reply.json))
    }, delay)
  })
})

server.listen(backendPort, '127.0.0.1', () => {
  const backend = `http://localhost:${backendPort}`
  const next = spawn('npx', ['next', 'dev', '--port', String(port)], {
    stdio: 'inherit',
    env: { ...process.env, NEXT_PUBLIC_AMPLIFY_BACKEND_URL: backend, NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.local',
      AMPLIFY_BACKEND_URL: backend, AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.local' },
  })
  console.log(`\n  Open http://localhost:${backendPort} and choose a person.\n`)
  const stop = () => { next.kill('SIGTERM'); server.close(); process.exit() }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  next.on('exit', stop)
})
