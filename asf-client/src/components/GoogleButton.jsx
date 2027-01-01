import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GoogleAuthProvider, getRedirectResult, signInWithPopup, signInWithRedirect } from 'firebase/auth'
import { auth } from '../lib/firebase.js'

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

/* redirectTo: where to go after a successful sign-in. Participants keep the default (/dashboard). */
export default function GoogleButton({ label, redirectTo = '/dashboard' }) {
  const navigate = useNavigate()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(() => Boolean(readPending()))
  const [forcePopup, setForcePopup] = useState(false)

  // Complete a redirect sign-in when Google sends the user back to this page.
  useEffect(() => {
    let alive = true
    const pending = readPending()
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
        if (alive && res?.user) navigate(pending || redirectTo, { replace: true })
      })
      .catch((x) => { clearPending(); if (alive && !CLOSED.includes(x.code)) setErr(x.message) })
      .finally(() => { if (alive) setBusy(false) })
    return () => { alive = false }
  }, [navigate, redirectTo])

  async function go() {
    setErr(''); setBusy(true)
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    try {
      if (preferRedirect() && !forcePopup) {
        savePending(redirectTo)
        await signInWithRedirect(auth, provider)
        return // page navigates away to Google
      }
      await signInWithPopup(auth, provider)
      navigate(redirectTo)
    } catch (x) {
      // Popup blocked/lost on this device: fall back to redirect once.
      // A popup the user closed on purpose (CLOSED) stays silent, no redirect.
      if (['auth/popup-blocked', 'auth/internal-error'].includes(x.code)) {
        try { savePending(redirectTo); await signInWithRedirect(auth, provider); return } catch (y) { setErr(y.message) }
      } else if (!CLOSED.includes(x.code)) setErr(x.message)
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
