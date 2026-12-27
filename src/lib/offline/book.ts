import type { Api, PaymentValues, WitnessLink } from '../api'

const name = 'constancia-book'
// An account deleted from another phone looks the same as an expired session, so drafts cannot wait forever.
const keepFor = 30 * 24 * 60 * 60 * 1000
export type Draft = {
  key: string
  link: string
  values: PaymentValues
  issue?:
    | 'out.unknown'
    | 'out.mismatch'
    | 'paymentLimit'
    | 'inactiveLink'
    | 'invalidDate'
    | 'invalidAmount'
    | 'invalidPayment'
    | 'invalidReference'
    | 'referenceNotAllowed'
}
type Book = { owner: string; payers: Pick<WitnessLink, 'id' | 'display_name'>[]; drafts: Draft[]; left?: number }

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('local')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
}

type Key = string | string[]
type Local = {
  get: <T>(key: Key) => Promise<T | undefined>
  keys: () => Promise<IDBValidKey[]>
  put: (value: unknown, key: Key) => void
  delete: (key: Key) => void
}

// Everything a change reads and writes shares one transaction. Two tabs cannot
// overwrite each other, even in a browser without Web Locks.
async function atomic<T>(work: (local: Local) => Promise<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('local', 'readwrite')
      const store = tx.objectStore('local')
      let result: T
      let failure: unknown
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(failure ?? tx.error)
      work({
        get: <V>(key: Key) =>
          new Promise<V | undefined>((done) => {
            const request = store.get(key)
            request.onsuccess = () => done(request.result)
          }),
        keys: () =>
          new Promise((done) => {
            const request = store.getAllKeys()
            request.onsuccess = () => done(request.result)
          }),
        put: (value, key) => void store.put(value, key),
        delete: (key) => void store.delete(key),
      }).then(
        (value) => {
          result = value
        },
        (error) => {
          failure = error
          tx.abort()
        },
      )
    })
  } finally {
    db.close()
  }
}

const place = (owner: string) => ['book', owner]

async function active(local: Local) {
  const owner = await local.get<string>('active')
  return owner ? local.get<Book>(place(owner)) : undefined
}

export async function exclusive<T>(action: () => Promise<T>): Promise<T> {
  // Old browsers have no Web Locks. Delivery stays safe there because each draft keeps its UUID.
  if (!navigator.locks) return await action()
  return await navigator.locks.request(name, action)
}

export function watchBook(change: () => void) {
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(name) : undefined
  if (channel) channel.onmessage = change
  window.addEventListener(name, change)
  return () => {
    channel?.close()
    window.removeEventListener(name, change)
  }
}

// The change is already saved. Failing to tell other tabs must not look like a failed save.
function notify(includeSelf = true) {
  try {
    const channel = new BroadcastChannel(name)
    channel.postMessage(null)
    channel.close()
  } catch {
    /* Other tabs read again on their next change. */
  }
  if (includeSelf) window.dispatchEvent(new Event(name))
}

export function current(): Promise<Book | undefined> {
  return atomic(active)
}

async function update(owner: string, change: (book: Book) => void) {
  await atomic(async (local) => {
    const book = await active(local)
    if (book?.owner !== owner) throw Error('out.session')
    change(book)
    local.put(book, place(owner))
  })
  notify()
}

// A closed book keeps only its unsent drafts, and only for a while.
async function shut(local: Local, owner: string) {
  const book = await local.get<Book>(place(owner))
  if (book?.drafts.length) local.put({ ...book, payers: [], left: book.left ?? Date.now() }, place(owner))
  else local.delete(place(owner))
}

async function expire(local: Local, owner?: string) {
  for (const key of await local.keys()) {
    if (!Array.isArray(key) || key[1] === owner) continue
    const book = await local.get<Book>(key as string[])
    if (book?.left && Date.now() - book.left > keepFor) local.delete(key as string[])
  }
}

// Only an online session lookup can select a namespace. A sign-out clears
// the pointer even if a subsequent network request fails.
export function selectAccount(owner?: string) {
  return exclusive(async () => {
    const changed = await atomic(async (local) => {
      await expire(local, owner)
      const previous = await local.get<string>('active')
      if (previous === owner && (!owner || (await active(local)))) return false
      if (previous && previous !== owner) await shut(local, previous)
      if (!owner) {
        local.delete('active')
        return true
      }
      const book = await local.get<Book>(place(owner))
      local.put({ owner, payers: book?.payers ?? [], drafts: book?.drafts ?? [] }, place(owner))
      local.put(owner, 'active')
      return true
    })
    if (changed) notify()
  })
}

/** The session ended. Only unsent drafts are worth keeping on a phone that may be shared. */
export function release(owner: string) {
  return exclusive(() => leave(owner, shut))
}

/** The account no longer exists. Call it inside `exclusive`. */
export function erase(owner: string) {
  return leave(owner, async (local) => local.delete(place(owner)))
}

async function leave(owner: string, close: typeof shut) {
  await atomic(async (local) => {
    await close(local, owner)
    if ((await local.get('active')) === owner) local.delete('active')
  })
  notify(false)
}

export async function owned(owner: string) {
  const book = await current()
  if (!book || book.owner !== owner) throw Error('out.session')
  return book
}

export function remember(owner: string, links: WitnessLink[]) {
  return exclusive(() =>
    update(owner, (book) => {
      book.payers = links
        .filter((row) => row.worker_id === owner && row.status === 'active')
        .map(({ id, display_name }) => ({ id, display_name }))
    }),
  )
}

export function discard(owner: string, key?: string) {
  return exclusive(() =>
    update(owner, (book) => {
      book.drafts = key ? book.drafts.filter((row) => row.key !== key) : []
    }),
  )
}

export function enqueue(owner: string, draft: Draft, previous?: string) {
  return exclusive(() =>
    update(owner, (book) => {
      const index = previous ? book.drafts.findIndex((item) => item.key === previous) : book.drafts.length
      if (index < 0) throw Error('out.mismatch')
      book.drafts[index] = draft
    }),
  )
}

function rejection(error: unknown): Draft['issue'] {
  const reason = error instanceof Error ? error.message : ''
  switch (reason) {
    case 'out.mismatch':
    case 'invalidReference':
    case 'invalidPayment':
    case 'inactiveLink':
    case 'invalidDate':
    case 'invalidAmount':
    case 'referenceNotAllowed':
    case 'paymentLimit':
      return reason
    default:
      return 'out.unknown'
  }
}

const details = ({ link, values }: Draft) => JSON.stringify([link, values])

/** An answer that takes this long counts as lost. Its UUID makes asking again safe. */
function answered<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('offline')), 10_000)
    void request.then(resolve, reject).finally(() => clearTimeout(timer))
  })
}

// Hold the lock across the RPC. A crash after commit leaves the original
// UUID in IndexedDB. The next tab can replay it without another charge.
export function send(owner: string, api: Api, manual = false) {
  return exclusive(async () => {
    const sent = new Map<string, string>()
    while (navigator.onLine) {
      const draft = (await owned(owner)).drafts[0]
      if (!draft) break
      if (!manual && draft.issue && draft.issue !== 'out.unknown' && draft.issue !== 'paymentLimit') break
      const same = (row: Draft) => row.key === draft.key && details(row) === details(draft)
      // Nothing has left the phone while the session is unknown, so the draft stays as it was.
      const session = await answered(api.session()).catch(() => undefined)
      if (session === undefined) break
      if (session?.id !== owner) throw Error('out.session')
      try {
        const id = await answered(api.record(draft.link, draft.values, draft.key))
        if (!id) throw Error()
        sent.set(draft.key, id)
      } catch (error) {
        if (error instanceof Error && error.message === 'dataRights.locked') await erase(owner)
        if (error instanceof Error && ['out.session', 'dataRights.locked', 'accessDenied'].includes(error.message))
          throw Error('out.session')
        const issue = rejection(error)
        await update(owner, (book) => {
          const row = book.drafts.find(same)
          if (row) row.issue = issue
        })
        break
      }
      await update(owner, (book) => {
        book.drafts = book.drafts.filter((row) => !same(row))
      })
    }
    return sent
  })
}

export async function install() {
  if (!('serviceWorker' in navigator)) return
  const assets = Array.from(document.scripts, (script) => script.getAttribute('src')).filter((path) =>
    path?.startsWith('/_next/static/'),
  )
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(assets.join()))
  const build = Array.from(new Uint8Array(hash)).join('-')
  await navigator.serviceWorker.register('/book-sw.js?v=' + build, { scope: '/book', updateViaCache: 'none' })
}
