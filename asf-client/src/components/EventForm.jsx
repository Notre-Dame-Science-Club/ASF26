import { useState } from 'react'
import { createRegistration, getTeammate, validatePromoCode } from '../lib/api.js'
import { FEST, PAY_METHODS, tba } from '../data/site.js'

export default function EventForm({ subSegment: s, profile, onDone }) {
  const [type, setType] = useState(s.registrationType === 'team' ? 'team' : 'solo')
  const [answers, setAnswers] = useState({})
  const [teamName, setTeamName] = useState('')
  const [mateEmail, setMateEmail] = useState('')
  const [mates, setMates] = useState([])
  const [mateErr, setMateErr] = useState('')
  const [method, setMethod] = useState('')
  const [txn, setTxn] = useState('')
  const [promo, setPromo] = useState(() => { try { return sessionStorage.getItem('ndsc26.promo') || '' } catch { return '' } })
  const [promoState, setPromoState] = useState('') // '', checking, valid, invalid, unknown
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const team = type === 'team'
  const size = mates.length + 1
  const full = size >= s.teamMax
  const setAnswer = (k) => (e) => setAnswers({ ...answers, [k]: e.target.value })

  async function addMate() {
    const email = mateEmail.trim().toLowerCase()
    setMateErr('')
    if (!email) return
    if (email === profile.email) return setMateErr('You are already the team leader.')
    if (mates.some((m) => m.email === email)) return setMateErr('This teammate is already added.')
    try { setMates([...mates, (await getTeammate(email)).data]); setMateEmail('') } catch (e) { setMateErr(e.message) }
  }

  async function checkPromo() {
    const code = promo.trim().toUpperCase()
    if (!code) { setPromoState(''); return 'ok' }
    setPromoState('checking')
    try {
      const r = await validatePromoCode(code)
      const ok = r?.data?.isValid === true
      setPromoState(ok ? 'valid' : 'invalid')
      if (ok) { try { sessionStorage.setItem('ndsc26.promo', code) } catch { /* storage blocked */ } }
      return ok ? 'ok' : 'invalid'
    } catch { setPromoState('unknown'); return 'unknown' }
  }

  async function submit(e) {
    e.preventDefault(); setErr('')
    if (await checkPromo() === 'invalid') return setErr('This promo code is not valid. Check it or clear the box.')
    setBusy(true)
    try {
      const code = promo.trim().toUpperCase()
      await createRegistration({ subSegmentId: s._id, registrationType: type, teamName, teamMemberEmails: mates.map((m) => m.email), formResponses: answers, paymentMethod: method, transactionId: txn, ...(code ? { referralCode: code } : {}) })
      onDone()
    } catch (x) { setErr(x.message); setBusy(false) }
  }

  return (
    <form className="form" onSubmit={submit}>
      {s.registrationType === 'both' && (
        <label>Registration type<select value={type} onChange={(e) => setType(e.target.value)}><option value="solo">Solo</option><option value="team">Team</option></select></label>
      )}
      {team && (<>
        <label>Team name<input value={teamName} onChange={(e) => setTeamName(e.target.value)} required /></label>
        <label>Teammate email<input type="email" value={mateEmail} onChange={(e) => setMateEmail(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMate() } }} autoComplete="off" /></label>
        <div><button type="button" className="btn btn--ghost btn--sm" disabled={full} onClick={addMate}>Add</button></div>
        {mateErr && <p className="err" role="alert">{mateErr}</p>}
        {mates.length > 0 && <div className="chips">{mates.map((m) => (
          <span key={m.email} className="chip">{m.name} ({m.email})<button type="button" aria-label={`Remove ${m.name}`} onClick={() => setMates(mates.filter((x) => x.email !== m.email))}>×</button></span>
        ))}</div>}
        <p className="muted">Team size: {size} (you included). Allowed: {s.teamMin} to {s.teamMax}.</p>
      </>)}
      {s.formFields.map((f) => (
        <label key={f.key}>{f.label}{f.required && ' *'}
          {f.type === 'textarea' ? <textarea value={answers[f.key] ?? ''} onChange={setAnswer(f.key)} required={f.required} rows={3} />
            : f.type === 'select' ? <select value={answers[f.key] ?? ''} onChange={setAnswer(f.key)} required={f.required}><option value="">Choose</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
              : <input type={f.type === 'number' ? 'number' : 'text'} value={answers[f.key] ?? ''} onChange={setAnswer(f.key)} required={f.required} />}
        </label>
      ))}
      {s.registrationFee > 0 && (<>
        <p className="muted">Fee: <b>{s.registrationFee} BDT</b>. Send it by mobile banking to <b>{tba(FEST.payNumber)}</b>, then enter the transaction ID.</p>
        <div className="grid2">
          <label>Payment method<select value={method} onChange={(e) => setMethod(e.target.value)} required><option value="">Choose</option>{PAY_METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label>Transaction ID<input value={txn} onChange={(e) => setTxn(e.target.value)} autoComplete="off" minLength={4} required /></label>
        </div>
      </>)}
      <label>Promo code (optional)
        <input value={promo} onChange={(e) => { setPromo(e.target.value); setPromoState('') }} onBlur={checkPromo} autoComplete="off" autoCapitalize="characters" placeholder="ASF-XXXXXXXX" />
      </label>
      {promoState === 'checking' && <p className="muted" role="status">Checking the code</p>}
      {promoState === 'valid' && <p className="ok" role="status">Promo code applied.</p>}
      {promoState === 'invalid' && <p className="err" role="alert">This promo code is not valid.</p>}
      {promoState === 'unknown' && <p className="muted" role="status">Could not check the code right now. It will be verified after you submit.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <div><button className="btn" disabled={busy}>Register</button></div>
    </form>
  )
}
