// The tour's ledger: spec 003 (confirmation, rejection and correction) as pure functions.
// Nothing here reads a clock, a network or a store. Every function takes the payments and returns new
// ones, or says why it refused. The tour reducer (tour.ts) and the sample (sample.ts) build on it.
//
// The status rule is the app's own (src/components/payment-values.ts, `paymentStatus`): only the
// current version counts, and a payment is confirmed when both roles have confirmed that version.
// tests/unit/demo-ledger.test.ts checks that this file and the app agree.

export type Actor = 'marisol' | 'alba' | 'luz'
export type ClientId = 'alba' | 'luz'
export type Role = 'worker' | 'witness'
export type Method = 'cash' | 'wallet' | 'transfer' | 'other'
export type Decision = 'confirm' | 'unrecognized'
export type Status = 'declared' | 'confirmed' | 'disputed'

export type Confirmation = { role: Role; actor: Actor; decision: Decision; at: string }
export type Version = {
  number: number; amount_minor: number; date: string; method: Method; author: Actor; at: string
  confirmations: Confirmation[]
}
export type Payment = { id: string; client: ClientId; versions: Version[] }

export type Failure = 'unknown' | 'forbidden' | 'stale' | 'unchanged' | 'answered' | 'duplicate'
export type Outcome = { ok: true; payments: Payment[] } | { ok: false; reason: Failure; payments: Payment[] }

export const roleOf = (actor: Actor): Role => actor === 'marisol' ? 'worker' : 'witness'

export const currentVersion = (payment: Payment): Version | undefined => payment.versions.at(-1)

export function statusOf(payment: Payment): Status {
  const version = currentVersion(payment)
  if (!version) return 'declared'
  if (version.confirmations.some(({ decision }) => decision === 'unrecognized')) return 'disputed'
  const roles = new Set(version.confirmations.filter(({ decision }) => decision === 'confirm').map(({ role }) => role))
  return roles.size === 2 ? 'confirmed' : 'declared'
}

const accept = (payments: Payment[]): Outcome => ({ ok: true, payments })
const refuse = (payments: Payment[], reason: Failure): Outcome => ({ ok: false, reason, payments })
const isParty = (payment: Payment, actor: Actor) => actor === 'marisol' || actor === payment.client

function replace(payments: Payment[], id: string, change: (payment: Payment) => Payment) {
  return payments.map(payment => payment.id === id ? change(payment) : payment)
}

type Target = { id: string; version: number; actor: Actor; at: string }

/** Finds the payment and checks that `actor` may act on its current version (003 AC-3, AC-9). */
function target(payments: Payment[], { id, version, actor }: Target): Failure | { payment: Payment; current: Version } {
  const payment = payments.find(entry => entry.id === id)
  if (!payment) return 'unknown'
  if (!isParty(payment, actor)) return 'forbidden'
  const current = currentVersion(payment)
  if (!current || current.number !== version) return 'stale'
  return { payment, current }
}

/** The worker records a payment. It starts declared: her own confirmation is the only one. */
export function record(payments: Payment[], { id, client, amount_minor, date, method, actor, at }: {
  id: string; client: ClientId; amount_minor: number; date: string; method: Method; actor: Actor; at: string
}): Outcome {
  if (roleOf(actor) !== 'worker') return refuse(payments, 'forbidden')
  if (payments.some(payment => payment.id === id)) return refuse(payments, 'duplicate')
  const first: Version = { number: 1, amount_minor, date, method, author: actor, at,
    confirmations: [{ role: 'worker', actor, decision: 'confirm', at }] }
  return accept([...payments, { id, client, versions: [first] }])
}

/** 003 AC-2 and AC-4: confirming the current version once. A second confirmation changes nothing. */
export function confirm(payments: Payment[], request: Target): Outcome {
  const found = target(payments, request)
  if (typeof found === 'string') return refuse(payments, found)
  const { payment, current } = found
  const role = roleOf(request.actor)
  const answered = current.confirmations.find(entry => entry.role === role)
  if (answered?.decision === 'confirm') return accept(payments)
  if (answered || statusOf(payment) !== 'declared') return refuse(payments, 'answered')
  const entry: Confirmation = { role, actor: request.actor, decision: 'confirm', at: request.at }
  return accept(replace(payments, payment.id, () => ({ ...payment,
    versions: payment.versions.map(version => version === current
      ? { ...version, confirmations: [...version.confirmations, entry] } : version) })))
}

/** 003 AC-8: the client does not recognise the payment. */
export function dispute(payments: Payment[], request: Target): Outcome {
  const found = target(payments, request)
  if (typeof found === 'string') return refuse(payments, found)
  const { payment, current } = found
  const role = roleOf(request.actor)
  if (role !== 'witness') return refuse(payments, 'forbidden')
  if (current.confirmations.some(entry => entry.role === role) || statusOf(payment) !== 'declared') {
    return refuse(payments, 'answered')
  }
  const entry: Confirmation = { role, actor: request.actor, decision: 'unrecognized', at: request.at }
  return accept(replace(payments, payment.id, () => ({ ...payment,
    versions: payment.versions.map(version => version === current
      ? { ...version, confirmations: [...version.confirmations, entry] } : version) })))
}

/**
 * 003 AC-5, AC-6 and AC-11: a new version authored by the party who corrects. It counts as that party's
 * confirmation, and the old version's confirmations stay as history only.
 */
export function correct(payments: Payment[], request: Target & {
  amount_minor?: number; date?: string; method?: Method
}): Outcome {
  const found = target(payments, request)
  if (typeof found === 'string') return refuse(payments, found)
  const { payment, current } = found
  const role = roleOf(request.actor)
  const status = statusOf(payment)
  // A declared version can only be corrected by the party who has not answered it yet (canCorrect in the app).
  if (status === 'declared' && current.confirmations.some(entry => entry.role === role)) {
    return refuse(payments, 'forbidden')
  }
  const next = { amount_minor: request.amount_minor ?? current.amount_minor, date: request.date ?? current.date,
    method: request.method ?? current.method }
  if (next.amount_minor === current.amount_minor && next.date === current.date && next.method === current.method) {
    return refuse(payments, 'unchanged')
  }
  const version: Version = { number: current.number + 1, ...next, author: request.actor, at: request.at,
    confirmations: [{ role, actor: request.actor, decision: 'confirm', at: request.at }] }
  return accept(replace(payments, payment.id, () => ({ ...payment, versions: [...payment.versions, version] })))
}

export type HistoryEvent = {
  kind: 'recorded' | 'corrected' | 'confirmed' | 'unrecognised'
  actor: Actor; version: number; amount_minor: number; at: string
}

/** 003 AC-10: what happened to one payment, in order. The author's own confirmation is part of her entry. */
export function versionHistory(payment: Payment): HistoryEvent[] {
  return payment.versions.flatMap(version => [
    { kind: version.number === 1 ? 'recorded' as const : 'corrected' as const, actor: version.author,
      version: version.number, amount_minor: version.amount_minor, at: version.at },
    ...version.confirmations.filter(entry => entry.actor !== version.author).map(entry => ({
      kind: entry.decision === 'confirm' ? 'confirmed' as const : 'unrecognised' as const, actor: entry.actor,
      version: version.number, amount_minor: version.amount_minor, at: entry.at })),
  ]).sort((a, b) => a.at.localeCompare(b.at))
}
