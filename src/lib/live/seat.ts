import { retryDelay, shouldPoll, waitDelay, waiting } from './poll'

export type Room = {
  worker: boolean
  joined: boolean
  original: number | null
  amount: number | null
  total: number
  deadline: string
  joinedAt: string | null
  recordedAt: string | null
  correctedAt: string | null
  confirmedAt: string | null
}

type Access = { token: string; host: boolean; code?: string; refusedAt?: string }
type Action = 'create' | 'reverse' | 'join' | 'read' | 'record' | 'correct' | 'confirm'
type Issue = 'full' | 'expired' | 'used' | 'offline' | 'reconnecting'
type State = {
  room?: Room
  host?: boolean
  code?: string
  refusedAt?: string
  issue?: Issue
  busy?: boolean
}

// Each paper owns its credential, request and timer. Even in solo play the
// opposite copy learns about decisions only from its own database reads.
export function createSeat(key: string) {
  let state: State = {}
  let access: Access | undefined
  let request: AbortController | undefined
  let timer: number | undefined
  let failures = 0
  let since = 0
  let expires = 0
  let retry: (() => void) | undefined
  const listeners = new Set<() => void>()

  function publish(next: State) {
    state = next
    listeners.forEach(notify => notify())
  }

  function store(next?: Access) {
    access = next
    try {
      if (next) sessionStorage.setItem(key, JSON.stringify(next))
      else sessionStorage.removeItem(key)
    } catch { /* Continue in memory if tab storage is unavailable. */ }
  }

  function reset() {
    window.clearTimeout(timer)
    request?.abort()
    request = undefined
    failures = 0
    retry = undefined
    store()
    publish({})
  }

  function schedule() {
    window.clearTimeout(timer)
    const { room } = state
    if (!access || !listeners.size || !shouldPoll(document.hidden, room?.total ?? 0)) return
    // A deciding screen checks once at expiry. Polling never renews an idle room.
    const delay = failures ? retryDelay(failures - 1)
      : room && waiting(room) ? waitDelay(Date.now() - since)
      : Math.max(1500, expires - Date.now() + 100)
    timer = window.setTimeout(() => void send('read'), delay)
  }

  function resume() {
    window.clearTimeout(timer)
    if (!access || document.hidden || request) return
    if (failures || !state.room || waiting(state.room) || expires <= Date.now()) {
      void send('read')
    } else schedule()
  }

  async function send(action: Action, value?: number, invitation?: string) {
    if (request || (action === 'read' && (!access || document.hidden))) return
    window.clearTimeout(timer)
    const current = new AbortController()
    request = current
    if (action !== 'read' || !state.room && !state.issue) publish({ ...state, issue: undefined, busy: true })
    const timeout = window.setTimeout(() => current.abort(), 10000)
    try {
      const response = await fetch('/live/rpc', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, token: invitation ?? access?.token, value }),
        credentials: 'omit', signal: current.signal,
      })
      if (request !== current) return
      if (response.status === 401 || response.status === 403) {
        store()
        publish({ issue: action === 'join' ? 'used' : 'expired' })
        return
      }
      if (response.status === 429 && !access) {
        publish({ issue: 'full' })
        return
      }
      const data = await response.json()
      if (request !== current) return
      if (response.status === 409 && data.code === 'PT409' && data.message === 'payment_changed' && access) {
        const refusedAt = data.details || new Date().toISOString()
        store({ ...access, refusedAt })
        publish({ ...state, refusedAt, busy: false, issue: undefined })
        return
      }
      if (!response.ok || typeof data.total !== 'number') throw Error()
      const { token, code, ...room } = data
      if (token) store({ token, code, host: action !== 'join' })
      if (!access) throw Error()
      // Phone clocks can be minutes off. Use the response clock for the remaining idle period.
      const serverTime = Date.parse(response.headers.get('date') ?? '')
      expires = Date.now() + Date.parse(room.deadline) - (serverTime || Date.now())
      const changed = !state.room || room.deadline !== state.room.deadline
      if (changed) since = Date.now()
      if (changed && state.room && action === 'read') {
        try { navigator.vibrate?.(35) } catch { /* Optional device feedback. */ }
      }
      failures = 0
      const { refusedAt, host } = access
      if (room.total) store()
      else if (room.joined && access.code) store({ token: access.token, refusedAt, host })
      publish({ room, host, code: access?.code, refusedAt })
    } catch {
      if (request !== current) return
      failures++
      if (!access) retry = () => void send(action, value, invitation)
      // Reconcile an ambiguous write by reading, never by repeating it.
      publish({ ...state, busy: false, issue: access ? 'reconnecting' : 'offline' })
    } finally {
      window.clearTimeout(timeout)
      if (request === current) {
        request = undefined
        schedule()
      }
    }
  }

  return {
    snapshot: () => state,
    subscribe(notify: () => void) {
      listeners.add(notify)
      document.addEventListener('visibilitychange', resume)
      window.addEventListener('online', resume)
      return () => {
        listeners.delete(notify)
        document.removeEventListener('visibilitychange', resume)
        window.removeEventListener('online', resume)
        window.clearTimeout(timer)
      }
    },
    restore() {
      try {
        const saved = sessionStorage.getItem(key)
        if (!saved) return false
        access = JSON.parse(saved)
        resume()
        return true
      } catch {
        store()
        return false
      }
    },
    send, reset, retry: () => retry?.(),
  }
}

export type Seat = ReturnType<typeof createSeat>
export type SeatState = ReturnType<Seat['snapshot']>
