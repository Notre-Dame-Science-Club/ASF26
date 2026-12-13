import { useEffect, useState } from 'react'
import '../../styles/portals.css'
import { getMyPass } from '../../lib/api.js'
import BuyPass from './BuyPass.jsx'

const SOURCE = {
  payment: 'Bought with a payment',
  event: 'Free through a Project Expo, Wall Magazine or Scrapbook registration',
  admin: 'Given by the organisers',
}

/*
  Step 14A: "My pass" card on the dashboard. Shows the participant code, the pass, what it includes and where it came from.
  "Get the Full Pass" appears when purchase.available is true (BuyPass.jsx, Step 14B-b).
  A failure here never hides the rest of the dashboard.
*/
export default function MyPassCard({ refreshKey = 0 }) {
  const [pass, setPass] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    let live = true
    getMyPass().then((r) => { if (live) { setPass(r.data); setErr('') } }).catch((e) => { if (live) setErr(e.message) })
    return () => { live = false }
  }, [refreshKey]) // refreshed after a registration changes, because a flagged event can upgrade the pass

  if (err) return <section className="panel" aria-labelledby="mp-h"><h2 className="h3" id="mp-h">My pass</h2><p className="muted" role="status">Your pass could not be loaded. {err}</p></section>
  if (!pass) return <section className="panel" aria-labelledby="mp-h" aria-busy="true"><h2 className="h3" id="mp-h">My pass</h2><p className="muted">Loading</p></section>

  const isFull = pass.type === 'full'
  const full = pass.passes?.full
  const buy = pass.purchase || {}
  const canUpgrade = !isFull && full?.enabled
  const soldOut = Boolean(full?.soldOut)

  return (
    <section className={`panel mypass${isFull ? ' mypass--full' : ''}`} aria-labelledby="mp-h">
      <div className="mypass__top">
        <h2 className="h3" id="mp-h">My pass</h2>
        <span className={`badge${isFull ? ' badge--confirmed' : ''}`}>{pass.title}</span>
      </div>
      <dl className="review">
        <div><dt>Participant code</dt><dd><b>{pass.participantCode || 'Being prepared'}</b></dd></div>
        <div><dt>Pass</dt><dd>{pass.title}{isFull && pass.source ? <span className="muted"> · {SOURCE[pass.source] || ''}</span> : ''}</dd></div>
      </dl>
      {pass.lines?.length > 0 && (<>
        <p className="muted mypass__lead">{isFull ? 'Your pass includes:' : 'Your pass:'}</p>
        <ul className="pcmp__list">{pass.lines.map((l) => <li key={l}>{l}</li>)}</ul>
      </>)}
      {pass.offer && <p role="note"><b>T-shirt offer:</b> {pass.offer}</p>}
      {pass.note && <p className="muted">{pass.note}</p>}
      {canUpgrade && (<>
        {full.lines?.length > 0 && (<>
          <p className="muted mypass__lead">{full.title}{full.fee > 0 ? ` (${full.fee} BDT)` : ''} adds:</p>
          <ul className="pcmp__list">{full.lines.map((l) => <li key={l}>{l}</li>)}</ul>
        </>)}
        {buy.available
          ? <BuyPass key={`${buy.order?.orderCode}-${buy.order?.state}`} purchase={buy} title={full.title} onChange={() => getMyPass().then((r) => setPass(r.data))} />
          : <p className="muted">{soldOut ? `${full.title} is sold out.` : (buy.message || 'Payment opens soon')}</p>}
      </>)}
      {pass.eventDues?.map((d) => (
        <div key={d.registrationId}>
          <p><b>{d.name}: {d.amount} BDT to pay</b></p>
          <BuyPass key={`${d.order?.orderCode}-${d.order?.state}`} purchase={d} label={`Pay the ${d.name} fee`} create={{ kind: 'event_fee', registrationId: d.registrationId }} onChange={() => getMyPass().then((r) => setPass(r.data))} />
        </div>
      ))}
      {!isFull && !canUpgrade && <p className="muted">You can register in as many events as your class allows. Registering for some events gives a free Full Pass.</p>}
    </section>
  )
}
