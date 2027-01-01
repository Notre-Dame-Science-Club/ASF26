import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GoogleAuthProvider, getRedirectResult, signInWithPopup, signInWithRedirect } from 'firebase/auth'
import { auth } from '../lib/firebase.js'

const CLOSED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']
const REDIRECT_FALLBACK = ['auth/popup-blocked', 'auth/internal-error', 'auth/operation-not-supported-in-this-environment']
const PENDING_KEY = 'asf-google-redirect-to'
// Per-device memory: '' = popup first (redirect fallback allowed),
// 'redirect' = popup hung here, next tap goes straight to redirect,
// 'popup-only' = redirect returned with no user here, never redirect again.
const MODE_KEY = 'asf-google-next-mode'
const POPUP_TIMEOUT_MS = 90000

function readPending() {
  try { return sessionStorage.getItem(PENDING_KEY) } catch { return null }
}
function savePending(to) {
  try { sessionStorage.setItem(PENDING_KEY, to) } catch { /* redirect still returns to this page */ }
}
function clearPending() {
  try { sessionStorage.removeItem(PENDING_KEY) } catch { /* nothing to clear */ }
}
function readMode() {
  try { return localStorage.getItem(MODE_KEY) || '' } catch { return '' }
}
function saveMode(mode) {
  try {
    if (mode) localStorage.setItem(MODE_KEY, mode)
    else localStorage.removeItem(MODE_KEY)
  } catch { /* mode memory is best-effort */ }
}

function makeProvider() {
  const provider = new GoogleAuthProvider()
  // Always show account chooser AND the final Continue consent screen
  // (name/email access), even if consent was granted before.
  provider.setCustomParameters({ prompt: 'select_account consent' })
  return provider
}

function withTimeout(promise, ms) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error('Google sign-in popup did not finish on this device.')
      err.code = 'asf/popup-timeout'
      reject(err)
    }, ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

/* redirectTo: where to go after a successful sign-in. Participants keep the default (/dashboard). */
export default function GoogleButton({ label, redirectTo = '/dashboard' }) {
  const navigate = useNavigate()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(() => Boolean(readPending()))

  // Complete a redirect sign-in when Google sends the user back to this page.
  useEffect(() => {
    let alive = true
    const pending = readPending()
    getRedirectResult(auth)
      .then((res) => {
        const wasPending = Boolean(readPending())
        clearPending()
        if (!alive) return
        if (res?.user || auth.currentUser) {
          saveMode('')
          navigate(pending || redirectTo, { replace: true })
        } else if (wasPending) {
          // Redirect returned without a user: cross-site auth handler storage
          // was partitioned/blocked on this device. Remember popup-only here
          // and fail visibly instead of silently staying on the login page.
          saveMode('popup-only')
          setErr('Google sign-in did not complete on this device. Tap the button again to retry with the popup.')
        }
      })
      .catch((x) => {
        const wasPending = Boolean(readPending())
        clearPending()
        if (alive && wasPending) setErr(x.message || 'Google sign-in did not complete. Tap the button again.')
      })
      .finally(() => { if (alive) setBusy(false) })
    return () => { alive = false }
  }, [navigate, redirectTo])

  async function goRedirect(provider) {
    savePending(redirectTo)
    await signInWithRedirect(auth, provider)
    // Page navigates away to Google; nothing after this runs.
  }

  async function go() {
    setErr(''); setBusy(true)
    const provider = makeProvider()
    const mode = readMode()
    try {
      // Popup first on every device: it works with the current cross-site
      // authDomain and needs no env change. Redirect is only the fallback
      // for a popup that is blocked, unsupported, or proven to hang here.
      if (mode === 'redirect') {
        await goRedirect(provider)
        return
      }
      const popup = signInWithPopup(auth, provider)
      // If the popup promise resolves late (after the timeout message),
      // still complete the sign-in instead of stranding the user.
      popup.then(() => { saveMode(''); navigate(redirectTo) }, () => {})
      await withTimeout(popup, POPUP_TIMEOUT_MS)
      saveMode('')
      navigate(redirectTo)
    } catch (x) {
      if (x.code === 'asf/popup-timeout') {
        saveMode('redirect')
        setErr('Google sign-in popup did not finish on this device. Tap the button again to retry another way.')
      } else if (REDIRECT_FALLBACK.includes(x.code) && mode !== 'popup-only') {
        try { await goRedirect(provider); return } catch (y) { setErr(y.message || 'Google sign-in did not complete. Tap the button again.') }
      } else if (CLOSED.includes(x.code)) {
        setErr('Google sign-in was closed before it finished. Tap the button again to retry.')
      } else {
        setErr(x.message || 'Google sign-in did not complete. Tap the button again.')
      }
      setBusy(false)
    }
  }

  return (
    <>
      <div className="row"><button type="button" className="btn" disabled={busy} onClick={go}>{label}</button></div>
      {err && <p className="err" role="alert">{err}</p>}
    </>
  )
}
