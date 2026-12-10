import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { auth } from '../../lib/firebase.js'
import { useAuth } from '../../lib/AuthContext.jsx'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'

const CLOSED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

/* Admin sign-in. Same Firebase Google sign-in as the rest of the site. It never asks for a participant profile. */
export default function AdminLogin() {
  useAdminTitle('Sign in')
  const { firebaseUser, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const from = typeof location.state?.from === 'string' && location.state.from.startsWith('/admin') ? location.state.from : '/admin'

  if (!loading && firebaseUser) return <Navigate to={from} replace />

  async function go() {
    setErr(''); setBusy(true)
    try {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      await signInWithPopup(auth, provider)
      navigate(from, { replace: true })
    } catch (x) {
      if (!CLOSED.includes(x.code)) setErr(x.message)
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
