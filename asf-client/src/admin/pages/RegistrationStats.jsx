import { useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'

const Row = ({ label, c }) => <tr><td>{label}</td><td>{c.confirmed}</td><td>{c.pending}</td><td>{c.rejected}</td></tr>

export default function RegistrationStats() {
  const api = useAdminApi()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api.get('/api/admin/stats').then((r) => setData(r.data)).catch((e) => setError(e.message)) }, [api])

  if (error) return <p className="err" role="alert">{error}</p>
  if (!data) return <p className="muted" role="status">Loading registration numbers</p>
  const { funnel, events, segments, totals, perDay } = data
  const empty = events.filter((e) => !e.confirmed && !e.pending)
  return (
    <section className="panel">
      <h2>Registrations</h2>
      <p>
        <b>Funnel:</b> {funnel.signUps} sign-ups, {funnel.participants} people in at least one registration, {funnel.registrations} registrations,
        {' '}{funnel.withPromo} with a promo code ({funnel.promoShare}%).
      </p>
      <div style={{ overflowX: 'auto' }}>
        <table>
          <caption>Totals (same numbers as the Registrations table with no filter)</caption>
          <thead><tr><th>Group</th><th>Confirmed</th><th>Pending</th><th>Rejected</th></tr></thead>
          <tbody>
            <Row label={`All (${totals.registrations})`} c={totals.all} />
            <Row label="Online events" c={totals.online} />
            <Row label="On-site events" c={totals.onsite} />
          </tbody>
        </table>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table>
          <caption>Per segment</caption>
          <thead><tr><th>Segment</th><th>Confirmed</th><th>Pending</th><th>Rejected</th></tr></thead>
          <tbody>{segments.map((s) => <Row key={s.name} label={s.name} c={s} />)}</tbody>
        </table>
      </div>
      <p>Events with no active registration: {empty.map((e) => e.name).join(', ') || 'none'}</p>
      <div style={{ overflowX: 'auto' }}>
        <table>
          <caption>Per event</caption>
          <thead><tr><th>Event</th><th>Mode</th><th>Confirmed</th><th>Pending</th><th>Rejected</th></tr></thead>
          <tbody>{events.map((e) => <tr key={e.id}><td>{e.name}</td><td>{e.mode}</td><td>{e.confirmed}</td><td>{e.pending}</td><td>{e.rejected}</td></tr>)}</tbody>
        </table>
      </div>
      <h3>Per day (last 30 active days, Dhaka time)</h3>
      <p>{perDay.map((d) => `${d.date}: ${d.count}`).join(' · ') || 'No registrations yet.'}</p>
    </section>
  )
}
