import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import { requestTelegramOtp } from '../lib/api.js'

export default function PhoneLogin() {
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function sendCode(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      await requestTelegramOtp(phone.trim())
      navigate('/login/phone/verify', { state: { phone: phone.trim() } })
    } catch (x) { setErr(x.message); setBusy(false) }
  }

  return (
    <>
      <PageHead kicker="Login" title="Log in with your phone number" noindex />
      <section className="wrap panel narrow">
        <form className="form" onSubmit={sendCode}>
          <label>
            Calling/login phone number
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              type="tel"
              autoComplete="tel"
              placeholder="01XXXXXXXXX"
              required
            />
          </label>
          <p className="muted">
            Enter the calling/login number you confirmed in the fest bot —
            the code will arrive in your Telegram chat with the bot, not by SMS.
          </p>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="row">
            <button className="btn" disabled={busy}>Send code to Telegram</button>
          </div>
        </form>
      </section>
    </>
  )
}
