import { useCallback, useEffect, useState } from 'react'
import { getAnnouncements } from '../../lib/api.js'
import { useAdmin } from '../AdminContext.jsx'

export default function Compose({ api }) {
  const { canEdit } = useAdmin()
  const [form, setForm] = useState({ title: '', message: '', type: 'event', value: '' })
  const [count, setCount] = useState(null)
  const [campaignId, setCampaignId] = useState(() => crypto.randomUUID())
  const [note, setNote] = useState('')
  const [list, setList] = useState([])
  const [edit, setEdit] = useState(null)

  const load = useCallback(() => { getAnnouncements().then((r) => setList(r.data || [])).catch((e) => setNote(e.message)) }, [])
  useEffect(() => { load() }, [load])

  const set = (key) => (e) => {
    setForm({ ...form, [key]: e.target.value })
    if (key === 'type' || key === 'value') setCount(null)
  }
  const run = (task) => { setNote(''); task().catch((e) => setNote(e.message)) }
  const audience = { type: form.type, value: form.value }
  const text = { title: form.title, message: form.message }

  if (!canEdit) return <p className="muted">Only editors can send email.</p>
  return (
    <div className="form">
      <label>Audience
        <select value={form.type} onChange={set('type')}>
          {['event', 'segment', 'status', 'promoters', 'everyone'].map((v) => <option key={v}>{v}</option>)}
        </select>
      </label>
      {['event', 'segment', 'status'].includes(form.type) && (
        <label>{form.type === 'status' ? 'pending, confirmed or rejected' : `Exact ${form.type} name`}<input value={form.value} onChange={set('value')} /></label>
      )}
      <label>Subject<input maxLength={150} value={form.title} onChange={set('title')} /></label>
      <label>Message<textarea rows={6} maxLength={5000} value={form.message} onChange={set('message')} /></label>
      <p>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => run(async () => setCount((await api.post('/api/admin/compose/count', { audience })).data.count))}>Count recipients</button>{' '}
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => run(async () => { await api.post('/api/admin/compose/test', text); setNote('Test queued to your email.') })}>Test to me</button>{' '}
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => window.confirm('Post this title and message as a public announcement?') && run(async () => { await api.post('/api/announcements', { title: text.title, content: text.message }); setNote('Announcement posted. Reload to see it in the list.') })}>Post as announcement</button>
        <button type="button" className="btn btn--sm" disabled={!count} onClick={() => run(async () => {
          const r = await api.post('/api/admin/emails', { ...text, audience, expectedCount: count, campaignId })
          setNote(`${r.data.queued} emails queued.`); setCount(null); setCampaignId(crypto.randomUUID())
        })}>{count === null ? 'Send' : `Send to ${count}`}</button>
      </p>
      {note && <p role="status">{note}</p>}
      <h2>Announcements</h2>
      {list.map((a) => (
        <div className="panel" key={a._id}>
          {edit?._id === a._id ? <>
            <input aria-label="Title" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <textarea aria-label="Content" value={edit.content} onChange={(e) => setEdit({ ...edit, content: e.target.value })} />
            <button type="button" className="btn btn--sm" onClick={() => run(async () => { await api.patch(`/api/admin/announcements/${a._id}`, { title: edit.title, content: edit.content }); setEdit(null); load() })}>Save</button>
          </> : <>
            <strong>{a.title}</strong><p>{a.content}</p>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEdit(a)}>Edit</button>{' '}
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => window.confirm('Delete this announcement?') && run(async () => { await api.del(`/api/admin/announcements/${a._id}`); load() })}>Delete</button>
          </>}
        </div>
      ))}
    </div>
  )
}
