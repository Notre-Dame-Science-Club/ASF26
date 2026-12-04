import { useState } from 'react'
import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import { listLocal, find } from '../lib/registrations.js'

const STATUS = { pending: 'Waiting for the organizers to check your payment and information.', confirmed: 'Confirmed. Your participation card is ready.', rejected: 'Not confirmed. Fix the problem and register again.' }

function Item({ r }) {
  return (
    <li className="notice">
      <div><b>{r.name}</b><span className="muted"> · {r.id}</span></div>
      <p className={`badge badge--${r.status}`}>{r.status === 'pending' ? 'Pending check' : r.status === 'confirmed' ? 'Confirmed' : 'Not confirmed'}</p>
      <p className="muted">{STATUS[r.status]}</p>
      <p className="muted">Events: {r.events.join(', ')}</p>
    </li>
  )
}

export default function Notifications() {
  const [mine] = useState(listLocal)
  const [id, setId] = useState(''); const [phone, setPhone] = useState(''); const [hit, setHit] = useState(undefined)
  return (
    <>
      <PageHead kicker="Notifications" title="Notifications"
        lede="Your registration status shows here. After confirmation, your participation card appears." />
      <section className="wrap narrow">
        {mine.length ? <ul className="notices">{mine.map((r) => <Item key={r.id} r={r} />)}</ul>
          : <p className="panel muted">No registrations on this device yet. <Link to="/register">Register now</Link>.</p>}

        <form className="panel form" onSubmit={(e) => { e.preventDefault(); setHit(find(id, phone)) }}>
          <h2 className="h3">Find a registration</h2>
          <p className="muted">Registered on this device? It shows above. Otherwise, enter both details.</p>
          <label>Registration ID<input value={id} onChange={(e) => setId(e.target.value)} required /></label>
          <label>Phone number used to register<input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" required /></label>
          <button className="btn">Show my status</button>
          {hit === null && <p className="err" role="alert">No registration matches both details.</p>}
          {hit && <ul className="notices"><Item r={hit} /></ul>}
        </form>
      </section>
    </>
  )
}
