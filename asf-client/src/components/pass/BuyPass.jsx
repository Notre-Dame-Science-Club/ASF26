import { useState } from 'react'
import { createPaymentOrder, submitManualPayment } from '../../lib/api.js'

const dhakaNow = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 16)

/* Step 14B-b: manual bKash Send Money (plan v5 U5.2). The server fixes the amount and checks everything again. */
export default function BuyPass({ purchase, title, onChange, label = `Get the ${title}`, create = { kind: 'full_pass' } }) {
  const { order, manual } = purchase
  const [edit, setEdit] = useState(false)
  const [form, setForm] = useState({ senderNumber: order?.manual?.senderNumber || '', trxId: order?.manual?.trxId || '', sentAt: dhakaNow() })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const field = (k) => ({ value: form[k], required: true, onChange: (e) => setForm({ ...form, [k]: e.target.value }) })

  async function run(work) {
    setBusy(true); setErr('')
    try { await work(); setEdit(false); await onChange() }
    catch (x) { setErr(x.errors?.map((i) => i.message).join(' ') || x.message) }
    finally { setBusy(false) }
  }
  const submit = (e) => {
    e.preventDefault()
    run(() => submitManualPayment(order.orderCode, { ...form, sentAt: `${form.sentAt}:00+06:00` }))
  }

  if (!order) return (<>
    <button type="button" className="btn" disabled={busy} onClick={() => run(() => createPaymentOrder({ ...create, method: 'manual' }))}>{label}</button>
    {err && <p className="err" role="alert">{err}</p>}
  </>)

  if (order.state === 'submitted' && !edit) return (
    <div role="status">
      <p><b>Payment submitted, waiting for verification.</b></p>
      <dl className="review">
        <div><dt>Sent from</dt><dd>{order.manual.senderNumber}</dd></div>
        <div><dt>TrxID</dt><dd>{order.manual.trxId}</dd></div>
        <div><dt>Sent at</dt><dd>{new Date(order.manual.sentAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })}</dd></div>
      </dl>
      <button type="button" className="btn btn--ghost" onClick={() => setEdit(true)}>Correct these details</button>
    </div>
  )

  return (
    <form onSubmit={submit}>
      {order.state === 'rejected' && <p className="err" role="alert">Not accepted: {order.manual?.rejectReason}</p>}
      <p>Open bKash, choose Send Money, send exactly <b>{order.amount} BDT</b> to this number, then come back here.</p>
      <p><b>{manual.number}</b> ({manual.label}{manual.holderName ? `, ${manual.holderName}` : ''}){' '}
        <button type="button" className="btn btn--ghost" onClick={() => navigator.clipboard?.writeText(manual.number).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy'}</button></p>
      {manual.instructions && <p className="muted">{manual.instructions}</p>}
      <p><label>bKash number you sent from<br /><input type="tel" inputMode="numeric" {...field('senderNumber')} /></label></p>
      <p><label>Transaction ID (TrxID)<br /><input pattern="[A-Za-z0-9]{8,12}" maxLength={12} autoCapitalize="characters" {...field('trxId')} /></label><br />
        <span className="muted">You find it in the bKash SMS or in the app history.</span></p>
      <p><label>Date and time of sending (Dhaka)<br /><input type="datetime-local" max={dhakaNow()} {...field('sentAt')} /></label></p>
      {err && <p className="err" role="alert">{err}</p>}
      <button type="submit" className="btn" disabled={busy}>{busy ? 'Sending' : 'Submit payment'}</button>
    </form>
  )
}
