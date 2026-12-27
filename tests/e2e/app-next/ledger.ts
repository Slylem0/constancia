import { sampleAmount } from '../../../src/lib/demo/currency.mjs'
import type { Confirmation, Decision, Method, Payment, Version, WitnessLink } from '../../../src/lib/api'

// An in-memory stand-in for the backend, used by the Playwright spec and by the local try-out (`try.mjs`).
// It keeps state between requests and enforces the rules the screens depend on: a response names one
// version id and its hash, the author of a version never answers it, a repeated answer is harmless, and a
// closed connection freezes its payments. The people and amounts are the demo cast, not real users.

type Person = { id: string; email: string; name: string }
export type PersonId = 'marisol' | 'luz' | 'patricia' | 'hernandez' | 'rosa' | 'new'
type Row = { id: string; link_id: string; versions: Version[] }
type Reply = { status: number; json: unknown }
type Body = Record<string, unknown>

export const namesByLocale = {
  en: {
    marisol: 'Emily Carter',
    luz: 'Margaret Collins',
    patricia: 'Karen Hughes',
    hernandez: 'Robert Hayes',
    rosa: 'Nancy Brooks',
    carolina: 'Laura Bennett',
    andres: 'David Parker',
    new: 'Grace Miller',
  },
  'es-CO': {
    marisol: 'Mariana Torres',
    luz: 'Laura Restrepo',
    patricia: 'Patricia Núñez',
    hernandez: 'Andrés Hernández',
    rosa: 'Rosa Jiménez',
    carolina: 'Claudia Vargas',
    andres: 'Felipe Castro',
    new: 'Yolanda Ruiz',
  },
} as const

const day = 86_400_000
const ok = (json: unknown = null): Reply => ({ status: 200, json })
const refuse = (message: string, status = 400): Reply => ({ status, json: { message, code: 'P0001' } })

export function createLedger({ now = () => new Date(), locale = 'en', seed = true }: {
  now?: () => Date; locale?: 'en' | 'es-CO'; seed?: boolean
} = {}) {
  const names = namesByLocale[locale]
  const people: Record<PersonId, Person> = {
    marisol: { id: 'marisol', email: 'marisol@example.test', name: names.marisol },
    luz: { id: 'luz', email: 'luz@example.test', name: names.luz },
    patricia: { id: 'patricia', email: 'patricia@example.test', name: names.patricia },
    hernandez: { id: 'hernandez', email: 'hernandez@example.test', name: names.hernandez },
    rosa: { id: 'rosa', email: 'rosa@example.test', name: names.rosa },
    new: { id: 'new', email: 'new@example.test', name: names.new },
  }

  const locales = new Map<string, 'en' | 'es-CO'>()
  const zones = new Map<string, string>()
  const links: WitnessLink[] = []
  const rows: Row[] = []
  const invitations = new Map<string, { link_id: string; expires: number }>()
  const receipts = new Map<string, { body: string; id: string }>()
  let counter = 0

  const ago = (days: number, hours = 0) => new Date(now().getTime() - days * day - hours * 3_600_000).toISOString()
  const date = (days: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' })
    .format(new Date(now().getTime() - days * day))
  /** A fixed day of an earlier month: `past(1, 28)` is the 28th of last month. */
  const past = (months: number, dayOfMonth: number) => {
    const [year, month] = date(0).split('-').map(Number)
    return new Date(Date.UTC(year, month - 1 - months, dayOfMonth)).toISOString().slice(0, 10)
  }

  function addLink(id: string, worker: PersonId, witness: PersonId | null, display_name: string,
    status: WitnessLink['status'], created: number) {
    const link: WitnessLink = { id, worker_id: worker, witness_id: witness, display_name, status, created_at: ago(created),
      accepted_at: witness ? ago(created - 0.1) : null, worker: { name: people[worker].name } }
    links.push(link)
    return link
  }

  function version(row: Row, author: string, values: { amount_minor: number; currency: Version['currency']; date: string
    method: Method; reference?: string | null }, created_at = now().toISOString()) {
    const link = links.find(entry => entry.id === row.link_id)!
    const number = row.versions.length + 1
    const next: Version = {
      id: `${row.id}-v${number}`, version_number: number, amount_minor: values.amount_minor, currency: values.currency,
      payment_date: values.date, method: values.method, reference: values.reference ?? null, author_id: author, created_at,
      hash: `${row.id}-v${number}-hash`,
      confirmation: [{ signer_id: author, role: author === link.worker_id ? 'worker' : 'witness', decision: 'confirm', created_at }],
    }
    row.versions.push(next)
    return next
  }

  type State = 'confirmed' | 'declared' | 'disputed' | 'corrected'
  function addPayment(id: string, link: WitnessLink, paid: string, pesos: number, state: State, method: Method = 'cash',
    recorded = `${paid}T22:10:00.000Z`) {
    const row: Row = { id, link_id: link.id, versions: [] }
    rows.push(row)
    const values = { ...sampleAmount(pesos * 100, locale), date: paid,
      method: locale === 'en' && method === 'wallet' ? 'transfer' as const : method }
    const first = version(row, link.worker_id, values, recorded)
    const answer = (decision: Decision): Confirmation =>
      ({ signer_id: link.witness_id!, role: 'witness', decision, created_at: recorded })
    if (state === 'confirmed') first.confirmation.push(answer('confirm'))
    if (state === 'disputed') first.confirmation.push(answer('unrecognized'))
    if (state === 'corrected') version(row, link.witness_id!, { ...values, ...sampleAmount((pesos - 20_000) * 100, locale) }, recorded)
  }

  if (seed) {
    const luz = addLink('link-luz', 'marisol', 'luz', names.luz, 'active', 96)
    const patricia = addLink('link-patricia', 'marisol', 'patricia', names.patricia, 'active', 80)
    const hernandez = addLink('link-hernandez', 'marisol', 'hernandez', names.hernandez, 'active', 60)
    const rosa = addLink('link-rosa', 'marisol', 'rosa', names.rosa, 'inactive', 90)
    addLink('link-carolina', 'marisol', null, names.carolina, 'invited', 12)
    addLink('link-andres', 'marisol', null, names.andres, 'invited', 2)
    const sewing = addLink('link-sewing', 'patricia', 'luz', names.luz, 'active', 40)

    addPayment('p-01', luz, date(1), 90_000, 'declared')
    addPayment('p-02', patricia, date(2), 120_000, 'corrected', 'wallet')
    addPayment('p-03', patricia, date(3), 80_000, 'disputed')
    addPayment('p-04', luz, date(4), 90_000, 'declared')
    addPayment('p-05', hernandez, date(5), 150_000, 'declared', 'transfer')
    addPayment('p-06', luz, date(6), 90_000, 'declared', 'wallet')
    addPayment('p-07', luz, date(8), 90_000, 'confirmed')
    addPayment('p-08', patricia, date(9), 120_000, 'confirmed', 'wallet')
    addPayment('p-09', luz, past(1, 26), 90_000, 'confirmed')
    addPayment('p-10', luz, past(1, 19), 90_000, 'confirmed')
    addPayment('p-11', patricia, past(1, 18), 120_000, 'confirmed', 'wallet')
    addPayment('p-12', luz, past(1, 12), 90_000, 'confirmed')
    addPayment('p-13', rosa, past(1, 10), 70_000, 'declared')
    addPayment('p-14', luz, past(1, 5), 90_000, 'confirmed')
    addPayment('p-15', luz, past(2, 29), 90_000, 'confirmed')
    addPayment('p-16', luz, past(2, 22), 90_000, 'confirmed')
    addPayment('p-17', rosa, past(2, 15), 70_000, 'confirmed')
    addPayment('p-18', rosa, past(2, 8), 70_000, 'confirmed')
    addPayment('p-19', sewing, date(3), 60_000, 'declared', 'wallet')
    addPayment('p-20', sewing, past(1, 20), 45_000, 'confirmed')
    invitations.set('invite-andres', { link_id: 'link-andres', expires: now().getTime() + 5 * day })
    invitations.set('invite-carolina', { link_id: 'link-carolina', expires: now().getTime() - 5 * day })
  }

  const mine = (who: string, id: string) =>
    links.find(link => link.id === id && (link.worker_id === who || link.witness_id === who))
  const shape = (row: Row, latestOnly: boolean): Payment => {
    const versions = [...row.versions].reverse()
    return { id: row.id, link: links.find(link => link.id === row.link_id)!, payment_version: latestOnly ? versions.slice(0, 1) : versions }
  }
  const values = (body: Body) => ({ amount_minor: Number(body.amount_minor), currency: (body.currency ?? 'COP') as Version['currency'],
    date: String(body.paid_on), method: (body.method ?? 'cash') as Method, reference: (body.reference ?? null) as string | null })

  /** Answers one request the way the real endpoint would. `name` is the last segment of its path. */
  function handle(who: PersonId | null, name: string, search: URLSearchParams, body: Body = {}): Reply {
    const person = who && people[who]
    if (name === 'methods') return ok({ magicLink: false, emailOtp: true, social: [] })
    if (name === 'get-session') return ok(person ? { user: { ...person, emailVerified: true },
      session: { id: 'session', userId: person.id, token: 'mock', expiresAt: '2099-01-01T00:00:00Z' } } : null)
    if (!person) return refuse('42501', 401)
    const id = person.id
    switch (name) {
      case 'token': {
        const claims = btoa(JSON.stringify({ sub: id, email: person.email, exp: 4102444800 }))
          .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
        return ok({ token: `eyJhbGciOiJIUzI1NiJ9.${claims}.mock` })
      }
      case 'my_profile': return ok([{ user_id: id, name: person.name, locale: locales.get(id) ?? locale,
        time_zone: zones.get(id) ?? 'America/Bogota' }])
      case 'update_profile': locales.set(id, body.locale as 'en'); zones.set(id, String(body.time_zone)); return ok()
      case 'link': return ok(links.filter(link => link.worker_id === id || link.witness_id === id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)))
      case 'payment': {
        const wanted = search.get('id')?.replace('eq.', '')
        const visible = rows.filter(row => mine(id, row.link_id))
        if (wanted) return ok(visible.filter(row => row.id === wanted).map(row => shape(row, false))[0] ?? null)
        const [worker, witness] = ['link.worker_id', 'link.witness_id'].map(key => search.get(key)?.replace('eq.', ''))
        return ok(visible.map(row => shape(row, true)).filter(payment =>
          (!worker || payment.link.worker_id === worker) && (!witness || payment.link.witness_id === witness)))
      }
      case 'invite_witness': {
        const link = addLink(`link-${++counter}`, who, null, String(body.display_name), 'invited', 0)
        invitations.set(`invite-${counter}`, { link_id: link.id, expires: now().getTime() + 7 * day })
        return ok(`invite-${counter}`)
      }
      case 'preview_invitation':
      case 'accept_invitation': {
        const found = invitations.get(String(body.token))
        const link = found && links.find(entry => entry.id === found.link_id && entry.status === 'invited')
        if (!found || !link || found.expires < now().getTime()) return refuse('invalid_invitation')
        if (name === 'preview_invitation') return ok([{ worker_name: link.worker!.name, display_name: link.display_name,
          expires_at: new Date(found.expires).toISOString() }])
        if (link.worker_id === id) return refuse('self_witness')
        Object.assign(link, { witness_id: id, status: 'active', accepted_at: now().toISOString() })
        return ok(link.id)
      }
      case 'leave_link': {
        const link = mine(id, String(body.link_id))
        if (link?.witness_id !== id) return refuse('active_witness_link_required')
        link.status = 'inactive'
        return ok()
      }
      case 'record_payment': {
        const key = id + ':' + body.request_id
        const prior = receipts.get(key)
        if (prior) return prior.body === JSON.stringify(body) ? ok(prior.id) : refuse('request_mismatch', 409)
        const link = mine(id, String(body.link_id))
        if (link?.worker_id !== id || link.status !== 'active') return refuse('active_worker_link_required')
        const row: Row = { id: `p-new-${++counter}`, link_id: link.id, versions: [] }
        if (body.request_id) receipts.set(key, { body: JSON.stringify(body), id: row.id })
        rows.push(row)
        version(row, id, values(body))
        return ok(row.id)
      }
      case 'correct_payment': {
        const row = rows.find(entry => entry.id === body.payment_id && mine(id, entry.link_id))
        if (!row || mine(id, row.link_id)!.status !== 'active') return refuse('active_party_link_required')
        if (row.versions.at(-1)!.hash !== body.current_hash) return refuse('payment_changed', 409)
        return ok(version(row, id, values(body)).id)
      }
      case 'respond_to_version': {
        const row = rows.find(entry => entry.versions.some(past => past.id === body.version_id) && mine(id, entry.link_id))
        const link = row && mine(id, row.link_id)
        if (!row || link?.status !== 'active') return refuse('active_party_link_required')
        const current = row.versions.at(-1)!
        if (current.id !== body.version_id || current.hash !== body.seen_hash) return refuse('payment_changed', 409)
        if (current.author_id === id) return refuse('other_party_required')
        const role = link.worker_id === id ? 'worker' : 'witness'
        const earlier = current.confirmation.find(entry => entry.role === role)
        if (earlier) return earlier.decision === body.decision ? ok(current.id) : refuse('decision_already_recorded', 409)
        current.confirmation.push({ signer_id: id, role, decision: body.decision as Decision, created_at: now().toISOString() })
        return ok(current.id)
      }
      case 'list_certificates': return ok([])
      default: return ok()
    }
  }

  return { handle, links, rows }
}

export type Ledger = ReturnType<typeof createLedger>
