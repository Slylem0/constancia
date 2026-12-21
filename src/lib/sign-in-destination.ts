const key = 'constancia.signInDestination'
const lifetime = 30 * 60 * 1000

function valid(destination: unknown): destination is string {
  return typeof destination === 'string' && (
    /^\/join#i=[0-9a-f]{64}$/.test(destination) ||
    /^\/confirm#p=[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(destination)
  )
}

export function clearDestination() {
  try { window.localStorage.removeItem(key) } catch { /* Storage is optional. */ }
}

export function signInRoot() {
  const { origin, pathname, hash } = window.location
  const destination = pathname + hash
  clearDestination()
  if (valid(destination)) {
    try {
      window.localStorage.setItem(key, JSON.stringify({ destination, createdAt: Date.now() }))
    } catch { /* Sign-in can still finish at home. */ }
  }
  return origin + '/'
}

export function consumeDestination(): string | null {
  try {
    const stored = window.localStorage.getItem(key)
    if (!stored) return null
    window.localStorage.removeItem(key)
    const { destination, createdAt } = JSON.parse(stored)
    if (!Number.isSafeInteger(createdAt) || !valid(destination)) return null
    const age = Date.now() - createdAt
    return age >= 0 && age < lifetime ? destination : null
  } catch {
    return null
  }
}
