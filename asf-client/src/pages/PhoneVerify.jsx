import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { signInWithCustomToken } from 'firebase/auth'
import PageHead from '../components/PageHead.jsx'
import { auth } from '../lib/firebase.js'
import { requestTelegramOtp, verifyTelegramOtp } from '../lib/api.js'

const RESEND_AFTER = 180

export default function PhoneVerify() {
  const navigate = useNavigate()
  const phone = useLocation().state?.phone
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [wait, setWait] = useState(RESEND_AFTER)

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  if (!phone) return <Navigate to="/login/phone" replace />

  async function verify(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      const res = await verifyTelegramOtp(phone, code.trim())
      await signInWithCustomToken(auth, res.customToken)
      navigate('/dashboard')
    } catch (x) { setErr(x.message); setBusy(false) }
  }

  async function resend() {
    setErr(''); setBusy(true)
    try {
      await requestTelegramOtp(phone)
      setCode(''); setWait(RESEND_AFTER)
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }

  const mmss = `${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}`

  return (
    <>
      <PageHead kicker="Login" title="Enter your code" noindex />
      <section className="wrap panel narrow">
        <form className="form" onSubmit={verify}>
          <p className="muted">
            If that number signed up via Telegram, a 6-digit code is on its
            way there now. It expires in 10 minutes.
          </p>
          <label>
            Login code from Telegram
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              required
            />
          </label>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="row">
            <button className="btn" disabled={busy || code.length !== 6}>Verify</button>
            {wait > 0
              ? <span className="muted">Resend code in {mmss}</span>
              : <button type="button" className="btn btn--ghost" disabled={busy} onClick={resend}>Resend code</button>}
          </div>
        </form>
      </section>
    </>
  )
}
