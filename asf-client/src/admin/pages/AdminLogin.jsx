import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { GoogleAuthProvider, getRedirectResult, signInWithPopup, signInWithRedirect } from 'firebase/auth'
import { auth } from '../../lib/firebase.js'
import { useAuth } from '../../lib/AuthContext.jsx'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'

const CLOSED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']
const PENDING_KEY = 'asf-google-redirect-to'

function readPending() {
  try { return sessionStorage.getItem(PENDING_KEY) } catch { return null }
}
function savePending(to) {
  try { sessionStorage.setItem(PENDING_KEY, to) } catch { /* redirect still returns to this page */ }
}
function clearPending() {
  try { sessionStorage.removeItem(PENDING_KEY) } catch { /* nothing to clear */ }
}

function preferRedirect() {
  const ua = navigator.userAgent || ''
  // Android/iOS and in-app browsers (Facebook, Telegram, Instagram, WhatsApp)
  // frequently lose the popup opener after Google consent, so the popup
  // promise never resolves. Full-page redirect survives that.
  return /Android|iPhone|iPad|iPod/i.test(ua) || /FBAN|FBAV|Instagram|Telegram|WhatsApp|wv\)/i.test(ua)
}

/* Admin sign-in. Same Firebase Google sign-in as the rest of the site. It never asks for a participant profile. */
export default function AdminLogin() {
  useAdminTitle('Sign in')
  const { firebaseUser, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(() => Boolean(readPending()))
  const [forcePopup, setForcePopup] = useState(false)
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
        if (alive && wasPending && !res?.user) {
          // Redirect returned without a user: cross-site auth handler storage
          // was partitioned/blocked on this device. Fail visibly, retry via popup.
          setForcePopup(true)
          setErr('Google sign-in did not complete on this device. Tap the button again to retry another way.')
        }
        if (alive && res?.user) navigate(from, { replace: true })
      })
      .catch((x) => { clearPending(); if (alive && !CLOSED.includes(x.code)) setErr(x.message) })
      .finally(() => { if (alive) setBusy(false) })
    return () => { alive = false }
  }, [navigate, from])

  if (!loading && firebaseUser) return <Navigate to={from} replace />

  async function go() {
    setErr(''); setBusy(true)
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    try {
      if (preferRedirect() && !forcePopup) {
        savePending(from)
        await signInWithRedirect(auth, provider)
        return // page navigates away to Google
      }
      await signInWithPopup(auth, provider)
      navigate(from, { replace: true })
    } catch (x) {
      // Popup blocked/lost on this device: fall back to redirect once.
      // A popup the user closed on purpose (CLOSED) stays silent, no redirect.
      if (['auth/popup-blocked', 'auth/internal-error'].includes(x.code)) {
        try { savePending(from); await signInWithRedirect(auth, provider); return } catch (y) { setErr(y.message) }
      } else if (!CLOSED.includes(x.code)) setErr(x.message)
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
