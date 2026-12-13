import { useState } from 'react'
import { downloadMyReceipt } from '../../lib/api.js'

/* Step 14C: downloads the registration confirmation PDF (the server draws it from the confirmed registrations). */
export default function ReceiptButton() {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function go() {
    setErr(''); setBusy(true)
    try { await downloadMyReceipt() } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  return (
    <div className="panel">
      <p>Your confirmation lists your confirmed events, pass and payment, with a QR code for check-in. Bring it (printed or on your phone) to the festival.</p>
      <div className="row"><button type="button" className="btn btn--sm" disabled={busy} onClick={go}>{busy ? 'Preparing' : 'Download registration confirmation (PDF)'}</button></div>
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  )
}
