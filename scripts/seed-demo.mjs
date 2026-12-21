import { randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { seedSql } from './seed-demo-sql.mjs'

const [environment, site, ...input] = process.argv.slice(2)
const allowHosted = input.at(-1) === '--allow-hosted'
if (allowHosted) input.pop()
if (environment && environment !== 'local' && !allowHosted) {
  throw new Error('Hosted seeding requires Pablo’s approval and --allow-hosted.')
}
const emails = input.map(email => email.toLowerCase())
if (!environment || !site || emails.length !== 3 || new Set(emails).size !== 3 ||
    emails.some(email => !/^[a-z0-9._+%-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))) {
  throw new Error('Usage: node scripts/seed-demo.mjs <local|production|preview> <site-url> <worker-email> <witness-email> <witness-email>')
}

const siteUrl = new URL(site)
const local = environment === 'local'
if (local ? !['localhost', '127.0.0.1'].includes(siteUrl.hostname) : siteUrl.protocol !== 'https:') {
  throw new Error('Use a loopback site for local seeding and HTTPS for hosted seeding.')
}
if (!['local', 'production', 'preview'].includes(environment)) {
  throw new Error('Select local, production, or preview.')
}

const scope = local ? ['local'] : []
const target = local ? [] : ['--app', 'constancia', '--env', environment, '--region', 'us-east-1']
const aws = (args, input) => execFileSync('aws', ['amplifygen3', ...scope, ...args, ...target], {
  encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'],
})
const query = sql => JSON.parse(aws(['db', 'query', sql, '--output', 'json']))
const emailList = emails.map(email => `'${email}'`).join(', ')
const accounts = query(`select input.email, private.is_pilot_demo_address(input.email)::text as reserved,
    u.id, u."emailVerified"::text as verified, p.demo::text as demo,
    (p.certificate_closed_at is not null or exists (
      select from private.pilot_demo_seed s where s.accounts[input.ordinality::int] is distinct from u.id
    ))::text as blocked
  from unnest(array[${emailList}]) with ordinality as input(email, ordinality)
  left join auth."user" u on lower(u.email) = input.email
  left join public.profile p on p.user_id = u.id`)
if (accounts.length !== 3 || accounts.some(account => account.reserved !== 'true')) {
  throw new Error('Every seed address must be a reserved demo address (+constancia-demo) or belong to the saved demo fixture.')
}
if (accounts.some(account => account.blocked !== 'false')) {
  throw new Error('Closed profile or saved demo accounts changed.')
}
const existing = accounts.filter(account => account.id)
if (existing.some(user => user.demo === 'false' || user.verified !== 'true')) {
  throw new Error('A seed address already belongs to a real profile or an unverified account.')
}

for (const [index, email] of emails.entries()) {
  if (existing.some(user => user.email === email)) continue
  const name = ['Demo Marisol', 'Demo Alba', 'Demo Doña Luz'][index]
  aws(['backend', 'user', 'create', '--email', email, '--name', name, '--email-verified'],
    randomBytes(32).toString('base64') + 'Aa1!')
}

const [{ token }] = query(`${seedSql} select pg_temp.seed_sample(array[${emailList}]) as token`)
const url = new URL('/v', siteUrl)
url.hash = `t=${token}`
console.log(url.href)
