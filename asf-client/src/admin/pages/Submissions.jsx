import { useCallback, useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { useAdmin } from '../AdminContext.jsx'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'

const STATUSES = ['pending', 'under_review', 'accepted', 'rejected']

export default function Submissions() {
  useAdminTitle('Submissions')
  const api = useAdminApi()
  const { canEdit } = useAdmin()
  const [events, setEvents] = useState([])
  const [event, setEvent] = useState('')
  const [rows, setRows] = useState([])
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { api.get('/api/admin/submissions/events').then((r) => setEvents(r.data)).catch((e) => setError(e.message)) }, [api])
  const load = useCallback(() => {
    if (!event) return setRows([])
    setError('')
    api.get('/api/admin/submissions', { event }).then((r) => setRows(r.data)).catch((e) => setError(e.message))
  }, [api, event])
  useEffect(() => { load() }, [load])

  const setStatus = (id, status) => api.patch(`/api/admin/submissions/${id}/status`, { status }).then(load).catch((e) => setError(e.message))
  const shown = rows.filter((r) => (r.submissions.length === 0) === missing)

  return (
    <section className="form">
      <h1>Submissions</h1>
      <label>Event
        <select value={event} onChange={(e) => { setRows([]); setEvent(e.target.value) }}>
          <option value="">Choose an event</option>
          {events.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
        </select>
      </label>
      <p>
        <button type="button" className="btn btn--sm" aria-pressed={!missing} onClick={() => setMissing(false)}>Submitted</button>{' '}
        <button type="button" className="btn btn--sm" aria-pressed={missing} onClick={() => setMissing(true)}>Not yet submitted</button>
      </p>
      {error && <p className="err" role="alert">{error}</p>}
      <p>{shown.length} {missing ? 'not yet submitted' : 'submitted'}</p>
      {shown.map((r) => (
        <div className="panel" key={r._id}>
          <strong>{r.teamName || r.name}</strong> <span className="muted">{r.email}, registration {r.registrationStatus}</span>
          {r.submissions.map((s) => (
            <div key={s._id}>
              {/^https?:\/\//i.test(s.submissionURL) ? <a href={s.submissionURL} target="_blank" rel="noopener noreferrer">{s.title}</a> : <span>{s.title}: {s.submissionURL}</span>}
              {s.submissionURL.includes('drive.google.com') && <span className="muted"> Drive link: check that sharing is public.</span>}
              <select aria-label={`Status of ${s.title}`} value={s.submissionStatus} disabled={!canEdit} onChange={(e) => setStatus(s._id, e.target.value)}>
                {STATUSES.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          ))}
        </div>
      ))}
    </section>
  )
}
