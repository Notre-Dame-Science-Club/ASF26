import { useCallback, useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'

const EMPTY = { time: '', title: '', place: '', eventSlug: '', order: 0 }
const LABELS = { time: 'Time', title: 'Title', place: 'Place', eventSlug: 'Event slug (optional)', order: 'Order (lower shows first)' }

export default function Schedule() {
  const api = useAdminApi()
  const [day, setDay] = useState(1)
  const [rows, setRows] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [id, setId] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => api.get('/api/admin/schedule').then((r) => setRows(r.data || [])).catch((e) => setError(e.message)), [api])
  useEffect(() => { load() }, [load])

  const reset = () => { setForm(EMPTY); setId(null); setError('') }
  const run = async (action) => {
    setBusy(true); setError('')
    try { await action(); reset(); await load() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const save = (e) => {
    e.preventDefault()
    const body = { ...form, day, order: Number(form.order) }
    run(() => (id ? api.patch(`/api/admin/schedule/${id}`, body) : api.post('/api/admin/schedule', body)))
  }
  const edit = ({ _id, time, title, place, eventSlug, order }) => { setId(_id); setForm({ time, title, place, eventSlug, order }) }
  const remove = (r) => window.confirm(`Delete "${r.title}" from the public schedule?`) && run(() => api.del(`/api/admin/schedule/${r._id}`))

  return (
    <>
      <h1>Schedule</h1>
      <div className="tabs" role="group" aria-label="Festival day">
        {[1, 2, 3].map((d) => <button key={d} type="button" aria-pressed={d === day} className={d === day ? 'btn' : 'btn btn--ghost'} onClick={() => { setDay(d); reset() }}>Day {d}</button>)}
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <ul>
        {rows.filter((r) => r.day === day).map((r) => (
          <li key={r._id}>
            <b>{r.time}</b> {r.title} <span className="muted">{r.place}</span>{' '}
            <button type="button" className="btn btn--ghost" onClick={() => edit(r)}>Edit</button>{' '}
            <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => remove(r)}>Delete</button>
          </li>
        ))}
      </ul>
      <form className="form panel" onSubmit={save}>
        {Object.keys(EMPTY).map((k) => (
          <label key={k}>{LABELS[k]}
            <input type={k === 'order' ? 'number' : 'text'} min={k === 'order' ? 0 : undefined} required={k === 'time' || k === 'title'} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          </label>
        ))}
        <button className="btn" disabled={busy}>{id ? 'Save changes' : 'Add to schedule'}</button>
        {id && <button type="button" className="btn btn--ghost" onClick={reset}>Cancel</button>}
      </form>
    </>
  )
}
