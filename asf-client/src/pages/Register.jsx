import { useState } from 'react'
import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import { SEGMENTS, CLASSES, FEST, tba } from '../data/site.js'
import { save } from '../lib/registrations.js'

const STEPS = ['Details', 'Events', 'Payment', 'Review']
const blank = { name: '', college: '', klass: '', roll: '', phone: '', email: '', events: [], txn: '' }

export default function Register() {
  const [step, setStep] = useState(0)
  const [f, setF] = useState(blank)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null)
  const [copied, setCopied] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const toggle = (n) => setF({ ...f, events: f.events.includes(n) ? f.events.filter((x) => x !== n) : [...f.events, n] })

  function check() {
    if (step === 0) {
      if (!f.name.trim() || !f.college.trim() || !f.klass || !f.roll.trim()) return 'Fill in your name, college or school, class and roll.'
      if (f.phone.replace(/\D/g, '').length < 10) return 'Enter a valid phone number.'
      if (!/^\S+@\S+\.\S+$/.test(f.email)) return 'Enter a valid email address.'
    }
    if (step === 1 && f.events.length === 0) return 'Choose at least one event.'
    if (step === 2 && f.txn.trim().length < 4) return 'Enter the transaction ID from your payment.'
    return ''
  }
  const next = () => { const m = check(); setErr(m); if (!m) setStep(step + 1) }
  const submit = () => setDone(save(f))
  const copy = async () => { try { await navigator.clipboard.writeText(done.id); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* ignore */ } }
  const again = () => { setF(blank); setStep(0); setDone(null); setErr('') }

  if (done) return (
    <>
      <PageHead kicker="Register" title="Registration received" />
      <section className="wrap panel narrow" aria-live="polite">
        <p>The organizers will check your information and payment.</p>
        <p className="idbox"><span className="muted">Registration ID</span><b>{done.id}</b></p>
        <p className="muted">Save the ID. You need it with your phone number to view your card on another device.</p>
        <div className="row">
          <button className="btn btn--ghost" onClick={copy}>{copied ? 'Copied' : 'Copy ID'}</button>
          <Link className="btn" to="/notifications">See my notification</Link>
          <button className="btn btn--ghost" onClick={again}>Register another student</button>
        </div>
      </section>
    </>
  )

  return (
    <>
      <PageHead kicker="Register" title="Join the festival"
        lede="Pay the fee by mobile banking first, then complete the form with your transaction ID." />
      <section className="wrap narrow">
        <ol className="stepper" aria-label="Progress">
          {STEPS.map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}><span>{i + 1}</span>{s}</li>)}
        </ol>

        <form className="panel form" onSubmit={(e) => e.preventDefault()} noValidate>
          {step === 0 && (<>
            <h2 className="h3">Your information</h2>
            <label>Full name<input value={f.name} onChange={set('name')} autoComplete="name" /></label>
            <label>College / School<input value={f.college} onChange={set('college')} /></label>
            <div className="grid2">
              <label>Class<select value={f.klass} onChange={set('klass')}><option value="">Choose your class</option>{CLASSES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label>Roll<input value={f.roll} onChange={set('roll')} inputMode="numeric" /></label>
            </div>
            <div className="grid2">
              <label>Phone number<input value={f.phone} onChange={set('phone')} type="tel" autoComplete="tel" /></label>
              <label>Email<input value={f.email} onChange={set('email')} type="email" autoComplete="email" /></label>
            </div>
          </>)}

          {step === 1 && (<>
            <h2 className="h3">Choose your events</h2>
            {SEGMENTS.map((s) => (
              <fieldset key={s.id}><legend>{s.name}</legend>
                <div className="chips">{s.events.map((e) => (
                  <label key={e} className={`chip${f.events.includes(e) ? ' on' : ''}`}><input type="checkbox" checked={f.events.includes(e)} onChange={() => toggle(e)} />{e}</label>
                ))}</div>
              </fieldset>
            ))}
          </>)}

          {step === 2 && (<>
            <h2 className="h3">Payment</h2>
            <p className="muted">Fee: <b>{tba(FEST.fee)}</b>. Send it by mobile banking to <b>{tba(FEST.payNumber)}</b>, then enter the transaction ID. Keep the transaction ID.</p>
            <label>Transaction ID<input value={f.txn} onChange={set('txn')} autoComplete="off" /></label>
          </>)}

          {step === 3 && (<>
            <h2 className="h3">Review</h2>
            <dl className="review">
              <div><dt>Name</dt><dd>{f.name}</dd></div><div><dt>College / School</dt><dd>{f.college}</dd></div>
              <div><dt>Class, roll</dt><dd>{f.klass}, {f.roll}</dd></div><div><dt>Phone</dt><dd>{f.phone}</dd></div>
              <div><dt>Email</dt><dd>{f.email}</dd></div><div><dt>Events</dt><dd>{f.events.join(', ')}</dd></div>
              <div><dt>Transaction ID</dt><dd>{f.txn}</dd></div>
            </dl>
            <p className="muted">Your real card is issued only after the organizers confirm registration.</p>
          </>)}

          {err && <p className="err" role="alert">{err}</p>}
          <div className="row">
            {step > 0 && <button type="button" className="btn btn--ghost" onClick={() => { setErr(''); setStep(step - 1) }}>Back</button>}
            {step < 3 ? <button type="button" className="btn" onClick={next}>Continue</button> : <button type="button" className="btn" onClick={submit}>Confirm registration</button>}
          </div>
        </form>
      </section>
    </>
  )
}
