import { useState } from 'react'
import { checkPaymentOrder, createPaymentOrder, startBkashPayment, submitManualPayment } from '../../lib/api.js'

const dhakaNow = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 16)

/*
  Payments on the dashboard.
  Step 14B-b: manual bKash Send Money (plan v5 U5.2). Step 14D-c: "Pay with bKash" gateway (U5.3).
  `purchase.methods` says which method a NEW payment can use now ({ manual, gateway }); an order keeps the method it was created with.
  The server fixes the amount and checks everything again. Nothing here marks anything paid.
*/
export default function BuyPass({ purchase, title, onChange, label = `Get the ${title}`, create = { kind: 'full_pass' } }) {
  const { order, manual } = purchase
  const methods = purchase.methods || { manual: Boolean(manual), gateway: false }
  const [edit, setEdit] = useState(false)
  const [form, setForm] = useState({ senderNumber: order?.manual?.senderNumber || '', trxId: order?.manual?.trxId || '', sentAt: dhakaNow() })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const [manualChosen, setManualChosen] = useState(false)
  const field = (k) => ({ value: form[k], required: true, onChange: (e) => setForm({ ...form, [k]: e.target.value }) })
  const msg = (x) => x.errors?.map((i) => i.message).join(' ') || x.message

  async function run(work) {
    setBusy(true); setErr('')
    try { await work(); setEdit(false); await onChange() }
    catch (x) { setErr(msg(x)) }
    finally { setBusy(false) }
  }
  const submit = (e) => {
    e.preventDefault()
    run(() => submitManualPayment(order.orderCode, { ...form, sentAt: `${form.sentAt}:00+06:00` }))
  }

  /* bKash page: create the order if needed, ask the server for the bKash address, go there. Only the server says "paid". */
  async function payWithBkash(existing) {
    setBusy(true); setErr('')
    try {
      const code = existing || (await createPaymentOrder({ ...create, method: 'gateway' })).data.orderCode
      const r = (await startBkashPayment(code)).data
      if (r.bkashURL) { window.location.assign(r.bkashURL); return }
      await onChange() // it turned out to be paid already
    } catch (x) { setErr(msg(x)); setBusy(false); onChange?.() }
  }
  async function check() {
    setBusy(true); setErr('')
    try { await checkPaymentOrder(order.orderCode); await onChange() }
    catch (x) { setErr(msg(x)) } finally { setBusy(false) }
  }
  const BkashButton = ({ existing, text = 'Pay with bKash' }) => (
    <button type="button" className="btn" disabled={busy} onClick={() => payWithBkash(existing)}>{busy ? 'Please wait' : text}</button>
  )
  const errLine = err && <p className="err" role="alert">{err}</p>

  /* ---- an order that goes through the gateway ---- */
  if (order && order.method !== 'manual') {
    if (order.state === 'processing') return (
      <div role="status">
        <p><b>Your payment is being confirmed.</b></p>
        <p className="muted">If you already paid in bKash, press Check payment. If you closed the bKash page before paying, you can start again.</p>
        <button type="button" className="btn" disabled={busy} onClick={check}>{busy ? 'Checking' : 'Check payment'}</button>{' '}
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => payWithBkash(order.orderCode)}>Start again</button>
        {errLine}
      </div>
    )
    return (
      <div>
        <p>Pay <b>{order.amount} BDT</b> securely on the payment page.</p>
        {methods.gateway && <BkashButton existing={order.orderCode} />}{' '}
        {methods.manual && <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => run(() => createPaymentOrder({ ...create, method: 'manual' }))}>Send money manually instead</button>}
        {errLine}
      </div>
    )
  }

  /* ---- no order yet: one button per open method ---- */
  if (!order) return (<>
    {methods.gateway && <BkashButton text={methods.manual ? 'Pay with bKash' : label} />}{' '}
    {methods.manual && <button type="button" className={methods.gateway ? 'btn btn--ghost' : 'btn'} disabled={busy} onClick={() => run(() => createPaymentOrder({ ...create, method: 'manual' }))}>{methods.gateway ? 'Send money manually' : label}</button>}
    {errLine}
  </>)

  /* ---- manual order (unchanged from 14B-b) ---- */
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
      {order.state === 'created' && methods.gateway && !manualChosen && (
        <p><button type="button" className="btn btn--ghost" disabled={busy} onClick={() => payWithBkash()}>Pay with bKash instead</button></p>
      )}
      <p>Open bKash, choose Send Money, send exactly <b>{order.amount} BDT</b> to this number, then come back here.</p>
      <p><b>{manual.number}</b> ({manual.label}{manual.holderName ? `, ${manual.holderName}` : ''}){' '}
        <button type="button" className="btn btn--ghost" onClick={() => navigator.clipboard?.writeText(manual.number).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy'}</button></p>
      {manual.instructions && <p className="muted">{manual.instructions}</p>}
      <p><label>bKash number you sent from<br /><input type="tel" inputMode="numeric" {...field('senderNumber')} onFocus={() => setManualChosen(true)} /></label></p>
      <p><label>Transaction ID (TrxID)<br /><input pattern="[A-Za-z0-9]{8,12}" maxLength={12} autoCapitalize="characters" {...field('trxId')} /></label><br />
        <span className="muted">You find it in the bKash SMS or in the app history.</span></p>
      <p><label>Date and time of sending (Dhaka)<br /><input type="datetime-local" max={dhakaNow()} {...field('sentAt')} /></label></p>
      {errLine}
      <button type="submit" className="btn" disabled={busy}>{busy ? 'Sending' : 'Submit payment'}</button>
    </form>
  )
}
