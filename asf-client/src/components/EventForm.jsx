import { useState } from 'react'
import { createRegistration, getTeammate, getTeammateByPhone } from '../lib/api.js'
import { FEST, PAY_METHODS, tba } from '../data/site.js'
import PassCompare from './pass/PassCompare.jsx'
import usePassInfo from '../lib/usePassInfo.js'

export default function EventForm({ subSegment: s, profile, onDone }) {
  const [type, setType] = useState(s.registrationType === 'team' ? 'team' : 'solo')
  const [answers, setAnswers] = useState({})
  const [teamName, setTeamName] = useState('')
  const [mateEmail, setMateEmail] = useState('')
  const [matePhone, setMatePhone] = useState('')
  const [mates, setMates] = useState([])
  const [mateErr, setMateErr] = useState('')
  const [method, setMethod] = useState('')
  const [txn, setTxn] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const { info: passInfo } = usePassInfo()
  const fullOn = Boolean(passInfo?.passes?.full?.enabled)
  const team = type === 'team'
  const size = mates.length + 1
  const full = size >= s.teamMax
  const minSize = Math.max(1, s.teamMin || 1) // a team of one is allowed when teamMin is 1 ("maximum N" events)
  const fee = s.feeMode === 'per_head' ? s.registrationFee * size : s.registrationFee
  const setAnswer = (k) => (e) => setAnswers({ ...answers, [k]: e.target.value })

  async function addMate(byPhone = false) {
    setMateErr('')
    if (byPhone) {
      const phone = matePhone.trim()
      if (!phone) return
      try {
        const mate = (await getTeammateByPhone(phone)).data
        if (mate.email === profile.email) return setMateErr('You are already the team leader.')
        if (mates.some((m) => m.email === mate.email)) return setMateErr('This teammate is already added.')
        setMates([...mates, mate]); setMatePhone('')
      } catch (e) { setMateErr(e.message) }
      return
    }
    const email = mateEmail.trim().toLowerCase()
    if (!email) return
    if (email === profile.email) return setMateErr('You are already the team leader.')
    if (mates.some((m) => m.email === email)) return setMateErr('This teammate is already added.')
    try { setMates([...mates, (await getTeammate(email)).data]); setMateEmail('') } catch (e) { setMateErr(e.message) }
  }

  async function submit(e) {
    e.preventDefault(); setErr('')
    if (team && size < minSize) return setErr(`Add at least ${minSize - size} more teammate${minSize - size > 1 ? 's' : ''}. This event needs ${minSize} to ${s.teamMax} members.`)
    setBusy(true)
    try {
      await createRegistration({ subSegmentId: s._id, registrationType: type, teamName, teamMemberEmails: mates.filter((m) => !m.phone).map((m) => m.email), teamMemberPhones: mates.filter((m) => m.phone).map((m) => m.phone), formResponses: answers, paymentMethod: method, transactionId: txn })
      onDone()
    } catch (x) { setErr(x.message); setBusy(false) }
  }

  return (
    <form className="form" onSubmit={submit}>
      <PassCompare compact />
      {fullOn && s.grantsFullPass && <p className="pcmp__free" role="note">This event gives you a free {passInfo.passes.full.title} once your registration is confirmed.</p>}
      {fullOn && s.coveredByFullPass && s.registrationFee > 0 && <p className="pcmp__free" role="note">Free for people who already hold the {passInfo.passes.full.title}. Everyone else pays the fee below.</p>}
      {s.registrationType === 'both' && (
        <label>Registration type<select value={type} onChange={(e) => setType(e.target.value)}><option value="solo">Solo</option><option value="team">Team</option></select></label>
      )}
      {team && (<>
        <label>Team name<input value={teamName} onChange={(e) => setTeamName(e.target.value)} required /></label>
        <label>Teammate email<input type="email" value={mateEmail} onChange={(e) => setMateEmail(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMate() } }} autoComplete="off" /></label>
        <div><button type="button" className="btn btn--ghost btn--sm" disabled={full} onClick={() => addMate()}>Add</button></div>
        <label>Teammate phone number<input type="tel" value={matePhone} onChange={(e) => setMatePhone(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMate(true) } }} autoComplete="off" /></label>
        <div><button type="button" className="btn btn--ghost btn--sm" disabled={full} onClick={() => addMate(true)}>Add</button></div>
        {mateErr && <p className="err" role="alert">{mateErr}</p>}
        {mates.length > 0 && <div className="chips">{mates.map((m) => (
          <span key={m.email} className="chip">{m.name} ({m.phone || m.email})<button type="button" aria-label={`Remove ${m.name}`} onClick={() => setMates(mates.filter((x) => x.email !== m.email))}>×</button></span>
        ))}</div>}
        <p className="muted">Team size: {size} (you included). Allowed: {minSize === s.teamMax ? s.teamMax : minSize === 1 ? `1 (alone) up to ${s.teamMax}` : `${minSize} to ${s.teamMax}`}. All members must be from your school or college{s.sameGender ? ' and of the same gender' : ''}.</p>
      </>)}
      {s.formFields.map((f) => (
        <label key={f.key}>{f.label}{f.required && ' *'}
          {f.type === 'textarea' ? <textarea value={answers[f.key] ?? ''} onChange={setAnswer(f.key)} required={f.required} rows={3} />
            : f.type === 'select' ? <select value={answers[f.key] ?? ''} onChange={setAnswer(f.key)} required={f.required}><option value="">Choose</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
              : <input type={f.type === 'number' ? 'number' : 'text'} value={answers[f.key] ?? ''} onChange={setAnswer(f.key)} required={f.required} />}
        </label>
      ))}
      {s.registrationFee > 0 && (<>
        <p className="muted">Fee: <b>{fee} BDT</b>{s.feeMode === 'per_head' && <> ({s.registrationFee} BDT per person × {size})</>}. Send it by mobile banking to <b>{tba(FEST.payNumber)}</b>, then enter the transaction ID.</p>
        <div className="grid2">
          <label>Payment method<select value={method} onChange={(e) => setMethod(e.target.value)} required><option value="">Choose</option>{PAY_METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label>Transaction ID<input value={txn} onChange={(e) => setTxn(e.target.value)} autoComplete="off" minLength={4} required /></label>
        </div>
      </>)}
      {(profile.referredBy?.crdr || profile.referredBy?.club) && <p className="muted">Your promo code{profile.referredBy?.crdr && profile.referredBy?.club ? 's from your profile are' : ' from your profile is'} attached to this registration.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <div><button className="btn" disabled={busy}>Register</button></div>
    </form>
  )
}
