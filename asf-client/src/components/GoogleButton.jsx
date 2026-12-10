import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { auth } from '../lib/firebase.js'

const CLOSED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

/* redirectTo: where to go after a successful sign-in. Participants keep the default (/dashboard). */
export default function GoogleButton({ label, redirectTo = '/dashboard' }) {
  const navigate = useNavigate()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function go() {
    setErr(''); setBusy(true)
    try {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      await signInWithPopup(auth, provider)
      navigate(redirectTo)
    } catch (x) { if (!CLOSED.includes(x.code)) setErr(x.message); setBusy(false) }
  }

  return (
    <>
      <div className="row"><button type="button" className="btn" disabled={busy} onClick={go}>{label}</button></div>
      {err && <p className="err" role="alert">{err}</p>}
    </>
  )
}
