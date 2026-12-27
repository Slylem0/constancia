const key = 'constancia.signing-out'
let unsaved = false
let running: Promise<void> | undefined

/** Someone signed out before the server could be told. Remembered, so the next visit finishes it. */
export function markSignOut() {
  try {
    localStorage.setItem(key, '1')
  } catch {
    unsaved = true
  }
}

export function signOutPending() {
  try {
    return unsaved || localStorage.getItem(key) !== null
  } catch {
    return unsaved
  }
}

async function finish(signOut: () => Promise<unknown>) {
  // No answer in this time counts as a failure. The flag stays, so the next attempt asks again.
  const stop = new AbortController()
  const started = performance.now()
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      stop.abort()
      reject(new Error('out.stuck'))
    }, 7_000)
  })
  const end = async () => {
    // Another tab may have finished it while this one waited.
    if (stop.signal.aborted || !signOutPending()) return
    // The request may take 6 s (`limitSignOut`) and must end before this lock is let go. After waiting too
    // long for another tab there is no time left for it, so do not send it.
    if (performance.now() - started > 900) throw new Error('out.stuck')
    await Promise.race([signOut(), late])
    unsaved = false
    try {
      localStorage.removeItem(key)
    } catch {
      /* It was never saved. */
    }
  }
  try {
    // One tab at a time. Otherwise a slow sign-out here could end a session just started in another tab.
    await Promise.race([navigator.locks ? navigator.locks.request(key, { signal: stop.signal }, end) : end(), late])
  } catch {
    throw new Error('out.stuck')
  } finally {
    clearTimeout(timer)
  }
}

/** Runs before a session is read or started, so the pending sign-out ends the old session and not the next one. */
export async function finishSignOut(signOut: () => Promise<unknown>) {
  if (!signOutPending()) return
  running ??= finish(signOut).finally(() => {
    running = undefined
  })
  await running
}
