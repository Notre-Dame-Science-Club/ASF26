import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { GoogleAuthProvider, getRedirectResult, signInWithPopup, signInWithRedirect } from 'firebase/auth'
import { auth } from '../../lib/firebase.js'
import { useAuth } from '../../lib/AuthContext.jsx'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'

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

/* Admin sign-in. Same Firebase Google sign-in as the rest of the site. It never asks for a participant profile. */
export default function AdminLogin() {
  useAdminTitle('Sign in')
  const { firebaseUser, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(() => Boolean(readPending()))
  // location.state is lost on a full-page redirect return, so the saved
  // destination is the fallback; both must stay inside /admin.
  const [from] = useState(() => {
    const stateFrom = typeof location.state?.from === 'string' && location.state.from.startsWith('/admin') ? location.state.from : null
    const pending = readPending()
    return stateFrom || (pending && pending.startsWith('/admin') ? pending : '/admin')
  })

  // Complete a redirect sign-in when Google sends the user back to this page.
  useEffect(() => {
    let alive = true
    getRedirectResult(auth)
      .then((res) => {
        const wasPending = Boolean(readPending())
        clearPending()
        if (!alive) return
        if (res?.user || auth.currentUser) {
          saveMode('')
          navigate(from, { replace: true })
        } else if (wasPending) {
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
  }, [navigate, from])

  if (!loading && firebaseUser) return <Navigate to={from} replace />

  async function goRedirect(provider) {
    savePending(from)
    await signInWithRedirect(auth, provider)
  }

  async function go() {
    setErr(''); setBusy(true)
    const provider = makeProvider()
    const mode = readMode()
    try {
      if (mode === 'redirect') {
        await goRedirect(provider)
        return
      }
      const popup = signInWithPopup(auth, provider)
      popup.then(() => { saveMode(''); navigate(from, { replace: true }) }, () => {})
      await withTimeout(popup, POPUP_TIMEOUT_MS)
      saveMode('')
      navigate(from, { replace: true })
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
    <div className="adm-center">
      <div className="adm-card adm-card--narrow">
        <p className="adm-eyebrow">Notre Dame Science Club</p>
        <h1 className="adm-h1">Admin sign in</h1>
        <p className="muted">Sign in with the Google account that is on the admin list. Everyone else, please use the public website.</p>
        <div className="row">
          <button type="button" className="btn" disabled={busy || loading} onClick={go}>Continue with Google</button>
          <a className="btn btn--ghost" href="/">Back to the website</a>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </div>
  )
}
