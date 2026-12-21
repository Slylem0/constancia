const key = 'constancia.signInDestination'
const lifetime = 30 * 60 * 1000

function valid(destination: unknown): destination is string {
  return typeof destination === 'string' && (
    /^\/join#i=[0-9a-f]{64}$/.test(destination) ||
    /^\/confirm#p=[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(destination)
  )
}

const prefix = key + '.'
const resetKey = 'constancia.signInReset'
const attemptId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const normalize = (email: string) => email.trim().toLowerCase()

type Store = 'sessionStorage' | 'localStorage'
const stores: Store[] = ['sessionStorage', 'localStorage']

// A tab away at Google checks for a browser-wide reset when it returns.
function resetVersion() {
  try { return window.localStorage.getItem(resetKey) } catch { return null }
}

function read(store: Store, name: string) {
  const storage = window[store]
  const raw = storage.getItem(name)
  if (raw === null) return null
  try {
    const { destination, createdAt, email, version } = JSON.parse(raw)
    const age = Date.now() - createdAt
    const bound = store === 'sessionStorage'
      ? version === resetVersion()
      : typeof email === 'string' && email.length > 0
    if (bound && valid(destination) && Number.isSafeInteger(createdAt) && age >= 0 && age < lifetime) {
      return { destination, email, remaining: lifetime - age }
    }
  } catch { /* Discard unreadable entries below. */ }
  storage.removeItem(name)
  return null
}

export function purgeDestinations(clearAll = false) {
  for (const store of stores) {
    try {
      const storage = window[store]
      storage.removeItem(key)
      for (let i = storage.length - 1; i >= 0; i--) {
        const name = storage.key(i)
        if (!name?.startsWith(prefix)) continue
        if (clearAll) storage.removeItem(name)
        else {
          const entry = read(store, name)
          if (entry) scheduleCleanup(store, name, entry.remaining)
        }
      }
    } catch { /* Storage is optional. */ }
  }
}

function scheduleCleanup(store: Store, name: string, delay: number) {
  setTimeout(() => {
    try { read(store, name) } catch { /* Storage may have become unavailable. */ }
  }, delay)
}

export function watchDestinations() {
  purgeDestinations()
  const onReset = (event: StorageEvent) => {
    if (event.key === resetKey) purgeDestinations()
  }
  window.addEventListener('storage', onReset)
  return () => window.removeEventListener('storage', onReset)
}

export function clearDestination() {
  try { window.localStorage.setItem(resetKey, crypto.randomUUID()) } catch { /* Clear available storage. */ }
  purgeDestinations(true)
}

export async function startSignIn(email: string | undefined, start: (url: string) => Promise<void>) {
  const { origin, pathname, hash } = window.location
  const destination = pathname + hash
  const root = origin + '/'
  if (!valid(destination)) {
    if (pathname === '/' || pathname === '/sign-in') clearDestination()
    return start(root)
  }

  const store = email === undefined ? 'sessionStorage' : 'localStorage'
  let id: string
  try {
    id = crypto.randomUUID()
    const binding = email === undefined ? { version: resetVersion() } : { email: normalize(email) }
    window[store].setItem(prefix + id, JSON.stringify({ destination, createdAt: Date.now(), ...binding }))
    scheduleCleanup(store, prefix + id, lifetime)
  } catch {
    return start(root)
  }

  try {
    await start(root + '?resume=' + id)
  } catch (error) {
    try { window[store].removeItem(prefix + id) } catch { /* Preserve the sign-in error. */ }
    throw error
  }
}

export function consumeDestination(id: string | null, email?: string): string | null {
  if (!id || !attemptId.test(id)) return null
  const name = prefix + id
  for (const store of stores) {
    try {
      const entry = read(store, name)
      if (!entry) continue
      if (store === 'localStorage' && (!email || entry.email !== normalize(email))) return null
      window[store].removeItem(name)
      return entry.destination
    } catch { /* Try the other storage area. */ }
  }
  return null
}
