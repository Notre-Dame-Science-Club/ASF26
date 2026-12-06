/* Remembers which event the visitor clicked "Register" on, so the dashboard can open it
   after they have signed up or logged in. Falls back silently if storage is blocked. */
const KEY = 'ndsc26.pendingEvent'

export function setPending(key) {
  try { sessionStorage.setItem(KEY, key) } catch { /* storage blocked */ }
}

export function takePending() {
  try {
    const v = sessionStorage.getItem(KEY)
    if (v) sessionStorage.removeItem(KEY)
    return v
  } catch { return null }
}
