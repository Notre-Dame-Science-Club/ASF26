import { useCallback, useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { uploadFile } from '../../lib/upload.js'

const EMPTY = { name: '', post: '', phone: '', whatsapp: '', emails: '', facebookUrl: '', session: '2025-26', group: '', order: 0, photoUrl: '', showInContacts: false }
const LABELS = { name: 'Name', post: 'Post', phone: 'Phone', whatsapp: 'WhatsApp', emails: 'Emails (comma separated)', facebookUrl: 'Facebook link', session: 'Session', group: 'Group heading (optional)', order: 'Order (lower shows first)' }

export default function Committee() {
  const api = useAdminApi()
  const [rows, setRows] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [id, setId] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => api.get('/api/admin/committee').then((r) => setRows(r.data || [])).catch((e) => setError(e.message)), [api])
  useEffect(() => { load() }, [load])

  const reset = () => { setForm(EMPTY); setId(null); setError('') }
  const run = async (action) => {
    setBusy(true); setError('')
    try { await action() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const save = (e) => {
    e.preventDefault()
    const body = { ...form, order: Number(form.order), emails: form.emails.split(',').map((x) => x.trim()).filter(Boolean) }
    run(async () => { await (id ? api.patch(`/api/admin/committee/${id}`, body) : api.post('/api/admin/committee', body)); reset(); await load() })
  }
  const edit = (r) => {
    setId(r._id); setError('')
    setForm(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, k === 'emails' ? (r.emails || []).join(', ') : r[k] ?? EMPTY[k]])))
  }
  const remove = (r) => window.confirm(`Remove ${r.name} from the committee?`) && run(async () => { await api.del(`/api/admin/committee/${r._id}`); reset(); await load() })
  const photo = (file) => file && run(async () => { const url = await uploadFile(file, 'admin_content'); setForm((f) => ({ ...f, photoUrl: url })) })

  return (
    <>
      <h1>Committee</h1>
      {error && <p className="err" role="alert">{error}</p>}
      <form className="form panel" onSubmit={save}>
        {Object.keys(LABELS).map((k) => (
          <label key={k}>{LABELS[k]}
            <input type={k === 'order' ? 'number' : 'text'} required={k === 'name' || k === 'post'} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          </label>
        ))}
        <label>Photo (portrait, 4:5)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => photo(e.target.files[0])} /></label>
        {form.photoUrl && <img src={form.photoUrl} alt="Selected portrait" width="80" />}
        <label><input type="checkbox" checked={form.showInContacts} onChange={(e) => setForm({ ...form, showInContacts: e.target.checked })} /> Show in About contacts (makes phone and email public)</label>
        <button className="btn" disabled={busy}>{id ? 'Save changes' : 'Add person'}</button>
        {id && <button type="button" className="btn btn--ghost" onClick={reset}>Cancel</button>}
      </form>
      <ul>
        {rows.map((r) => (
          <li key={r._id}>
            <b>{r.name}</b> <span className="muted">{r.post}</span>{' '}
            <button type="button" className="btn btn--ghost" onClick={() => edit(r)}>Edit</button>{' '}
            <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => remove(r)}>Remove</button>
          </li>
        ))}
      </ul>
    </>
  )
}
