import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import { checkPaymentOrder, getMyPaymentOrders } from '../lib/api.js'

const COPY = {
  paid: ['Payment received', 'Thank you. Your payment is confirmed and your pass is updated.'],
  failed: ['Payment did not go through', 'Nothing was added to your account. You can try again, or choose another way to pay.'],
  cancelled: ['Payment cancelled', 'You cancelled on the bKash page. Nothing was charged.'],
  expired: ['Payment timed out', 'The payment was not completed in time. You can try again.'],
  processing: ['Confirming your payment', 'We are checking with bKash. This usually takes a few seconds.'],
}

/* Step 14D-c: where bKash sends the participant back to (plan v5 U5.3 step 6). Reads the order state from our API. It never decides anything itself. */
export default function PaymentResult() {
  const [params] = useSearchParams()
  const code = params.get('order')
  const [order, setOrder] = useState(null)
  const [state, setState] = useState(code ? 'loading' : 'unknown')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const list = (await getMyPaymentOrders()).data
    const o = list.find((x) => x.orderCode === code)
    setOrder(o || null); setState(o ? 'ready' : 'unknown')
    return o
  }, [code])

  useEffect(() => {
    if (!code) return undefined
    let live = true
    let tries = 0
    const tick = async () => {
      try {
        const o = await load()
        if (live && o?.state === 'processing' && tries++ < 4) setTimeout(tick, 2500) // the callback has normally settled it already
      } catch (e) { if (live) { setErr(e.message); setState('error') } }
    }
    tick()
    return () => { live = false }
  }, [code, load])

  async function again() {
    setBusy(true); setErr('')
    try { await checkPaymentOrder(code); await load() } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  const s = order?.state
  const [title, text] = COPY[s] || ['Payment', state === 'loading' ? 'Loading' : 'We could not find this payment.']
  return (
    <>
      <PageHead kicker="Payment" title={title} lede={text} noindex />
      <section className="wrap narrow">
        <div className="panel" role="status">
          {order && (
            <dl className="review">
              <div><dt>Order</dt><dd>{order.orderCode}</dd></div>
              <div><dt>Amount</dt><dd>{order.amount} BDT</dd></div>
              {s === 'paid' && order.paidAt && <div><dt>Paid</dt><dd>{new Date(order.paidAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })}</dd></div>}
            </dl>
          )}
          {s === 'processing' && <p><button type="button" className="btn" disabled={busy} onClick={again}>{busy ? 'Checking' : 'Check again'}</button></p>}
          {err && <p className="err" role="alert">{err}</p>}
          <p><Link className="btn" to="/dashboard">{s === 'paid' ? 'Back to my dashboard' : s === 'processing' ? 'Go to my dashboard' : 'Try again from my dashboard'}</Link></p>
        </div>
      </section>
    </>
  )
}
