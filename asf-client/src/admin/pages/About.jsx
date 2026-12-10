import { useCallback, useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { uploadFile } from '../../lib/upload.js'
import { PREVIOUS_FESTS } from '../../data/previousFests.js'

const BLANK = { title: '', dates: '', cover: '', facebook: '' }
const pick = (f) => ({ title: f.title || '', dates: f.dates || '', cover: f.cover || '', facebook: f.facebook || '' })

export default function About() {
  const api = useAdminApi()
  const [form, setForm] = useState(null)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => api.get('/api/admin/about')
    .then(({ data }) => setForm({ promoVideo: data?.promoVideo || '', poster: data?.poster || '', fests: (data ? data.fests : PREVIOUS_FESTS).map(pick) }))
    .catch((e) => setError(e.message)), [api])
  useEffect(() => { load() }, [load])

  if (!form) return error ? <p className="err" role="alert">{error}</p> : <p className="muted">Loading…</p>

  const run = async (action) => {
    setBusy(true); setError(''); setMsg('')
    try { await action() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const setFest = (i, patch) => setForm((f) => ({ ...f, fests: f.fests.map((x, j) => (j === i ? { ...x, ...patch } : x)) }))
  const upload = (file, apply) => file && run(async () => apply(await uploadFile(file, 'admin_content')))
  const moveUp = (i) => setForm((f) => { const fests = [...f.fests]; [fests[i - 1], fests[i]] = [fests[i], fests[i - 1]]; return { ...f, fests } })
  const save = (e) => { e.preventDefault(); run(async () => { await api.patch('/api/admin/about', form); setMsg('Saved') }) }
  const image = (label, url, apply) => (
    <>
      <label>{label}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => upload(e.target.files[0], apply)} /></label>
      {url && <p><a href={url} target="_blank" rel="noopener noreferrer">View image</a>{' '}<button type="button" className="btn btn--ghost" onClick={() => apply('')}>Remove image</button></p>}
    </>
  )

  return (
    <>
      <h1>About page</h1>
      <form className="form" onSubmit={save}>
        <label>Promo video link<input type="url" value={form.promoVideo} onChange={(e) => setForm({ ...form, promoVideo: e.target.value })} /></label>
        {image('Poster', form.poster, (poster) => setForm((f) => ({ ...f, poster })))}
        <h2 className="h3">Previous festivals</h2>
        {form.fests.map((f, i) => (
          <fieldset key={i} className="panel">
            <label>Title<input required value={f.title} onChange={(e) => setFest(i, { title: e.target.value })} /></label>
            <label>Dates<input value={f.dates} onChange={(e) => setFest(i, { dates: e.target.value })} /></label>
            <label>Facebook event link<input type="url" value={f.facebook} onChange={(e) => setFest(i, { facebook: e.target.value })} /></label>
            {image('Cover photo', f.cover, (cover) => setFest(i, { cover }))}
            {i > 0 && <button type="button" className="btn btn--ghost" onClick={() => moveUp(i)}>Move up</button>}{' '}
            <button type="button" className="btn btn--ghost" onClick={() => setForm({ ...form, fests: form.fests.filter((_, j) => j !== i) })}>Remove festival</button>
          </fieldset>
        ))}
        <button type="button" className="btn btn--ghost" onClick={() => setForm({ ...form, fests: [BLANK, ...form.fests] })}>Add festival</button>
        {error && <p className="err" role="alert">{error}</p>}
        {msg && <p role="status">{msg}</p>}
        <button className="btn" disabled={busy}>Save changes</button>
      </form>
    </>
  )
}
