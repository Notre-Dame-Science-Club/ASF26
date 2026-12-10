import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useAdminApi from '../../lib/useAdminApi.js'
import { useAdmin } from '../../AdminContext.jsx'
import { useToast } from '../../ui/Toast.jsx'
import { useAdminTitle } from '../../layout/useAdminPageChrome.js'
import Drawer from '../../ui/Drawer.jsx'
import ConfirmDialog from '../../ui/ConfirmDialog.jsx'
import { TextField, TextAreaField, CheckField } from '../../ui/Fields.jsx'
import LogoField from './LogoField.jsx'

const BLANK = { name: '', slug: '', subtitle: '', tagline: '', generalPolicy: '', isVisible: true, logoUrl: '' }
const fromSeg = (s) => ({ name: s.name || '', slug: s.slug || '', subtitle: s.subtitle || '', tagline: s.tagline || '', generalPolicy: s.generalPolicy || '', isVisible: s.isVisible !== false, logoUrl: s.logoUrl || '' })

/* Segments: reorder (drag or Up/Down buttons), edit, create, hide, delete (only when empty). */
export default function Segments() {
  useAdminTitle('Segments')
  const api = useAdminApi()
  const toast = useToast()
  const { canEdit, isSuper } = useAdmin()
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [edit, setEdit] = useState(null)        // { id|null, form, busy, error }
  const [del, setDel] = useState(null)          // { seg, busy, error, blocked }
  const dragFrom = useRef(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { setList((await api.get('/api/admin/content/segments')).data || []) } catch (e) { setError(e.message) }
    setLoading(false)
  }, [api])
  useEffect(() => { load() }, [load])

  async function saveOrder(next) {
    const before = list
    setList(next)
    try { await api.post('/api/admin/content/segments/reorder', { ids: next.map((s) => s._id) }); toast.success('Order saved.') } catch (e) { setList(before); toast.error(e.message) }
  }
  function move(i, to) {
    if (to < 0 || to >= list.length || to === i) return
    const next = [...list]; const [x] = next.splice(i, 1); next.splice(to, 0, x)
    saveOrder(next)
  }

  const openEdit = (s) => setEdit({ id: s?._id || null, orig: s ? fromSeg(s) : BLANK, form: s ? fromSeg(s) : { ...BLANK }, busy: false, error: '', fieldErrors: {} })
  const setF = (patch) => setEdit((e) => ({ ...e, form: { ...e.form, ...patch } }))

  async function save(ev) {
    ev.preventDefault()
    const { id, form, orig } = edit
    if (form.name.trim().length < 2) return setEdit({ ...edit, error: 'Give the segment a name (at least 2 characters).' })
    setEdit({ ...edit, busy: true, error: '' })
    try {
      if (id) {
        const patch = {}
        for (const k of ['name', 'subtitle', 'tagline', 'generalPolicy', 'isVisible', 'logoUrl']) if (form[k] !== orig[k]) patch[k] = typeof form[k] === 'string' ? form[k].trim() : form[k]
        if (!Object.keys(patch).length) { setEdit(null); return }
        await api.patch(`/api/admin/content/segments/${id}`, patch)
      } else {
        const body = { name: form.name.trim(), subtitle: form.subtitle.trim(), tagline: form.tagline.trim(), logoUrl: form.logoUrl, isVisible: form.isVisible }
        if (form.slug.trim()) body.slug = form.slug.trim().toLowerCase()
        if (form.generalPolicy.trim()) body.generalPolicy = form.generalPolicy.trim()
        await api.post('/api/admin/content/segments', body)
      }
      toast.success(id ? 'Segment saved.' : 'Segment created.')
      setEdit(null); load()
    } catch (e) { setEdit((x) => ({ ...x, busy: false, error: e.message })) }
  }

  async function quickHide(s) {
    try { await api.patch(`/api/admin/content/segments/${s._id}`, { isVisible: false }); toast.success(`${s.name} is hidden from the website.`); setDel(null); load() } catch (e) { toast.error(e.message) }
  }
  async function remove() {
    setDel({ ...del, busy: true, error: '' })
    try { await api.post(`/api/admin/content/segments/${del.seg._id}/delete`); toast.success('Segment deleted.'); setDel(null); load() } catch (e) { setDel((d) => ({ ...d, busy: false, error: e.message, blocked: e.code === 'SEGMENT_HAS_EVENTS' })) }
  }

  const form = edit?.form

  return (
    <section>
      <header className="adm-head">
        <h1 className="adm-h1">Segments</h1>
        <p className="muted">The nine circles on the home page. Drag a row, or use the Up and Down buttons, to change the order. Changes reach the public website within a minute.</p>
      </header>
      <div className="adm-actions">
        {canEdit && <button type="button" className="btn btn--sm" onClick={() => openEdit(null)}>New segment</button>}
        <Link to="/admin/events" className="btn btn--ghost btn--sm">Go to events</Link>
      </div>
      {error && <p className="err" role="alert">{error} <button type="button" className="adm-link" onClick={load}>Try again</button></p>}
      {loading && !list.length && <p className="muted" role="status">Loading</p>}

      <ol className="cnt-list" aria-label="Segments in order">
        {list.map((s, i) => (
          <li key={s._id} className={`cnt-row${s.isVisible === false ? ' is-off' : ''}`}
            draggable={canEdit}
            onDragStart={() => { dragFrom.current = i }}
            onDragOver={(e) => { if (canEdit) e.preventDefault() }}
            onDrop={(e) => { e.preventDefault(); if (dragFrom.current !== null) move(dragFrom.current, i); dragFrom.current = null }}>
            <span className="cnt-row__n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <span className={`cnt-thumb${s.logoUrl ? '' : ' is-empty'}`}>{s.logoUrl ? <img src={s.logoUrl} alt="" /> : <i aria-hidden="true">logo</i>}</span>
            <div className="cnt-row__main">
              <b>{s.name}</b>
              <span className="muted">{s.subtitle || 'No subtitle'} · {s.eventCount} event{s.eventCount === 1 ? '' : 's'}</span>
            </div>
            <span className={`adm-badge adm-badge--${s.isVisible === false ? 'closed' : 'ok'}`}><i aria-hidden="true" />{s.isVisible === false ? 'Hidden' : 'Visible'}</span>
            <div className="cnt-row__act">
              {canEdit && <>
                <button type="button" className="adm-iconbtn" aria-label={`Move ${s.name} up`} disabled={i === 0} onClick={() => move(i, i - 1)}><span aria-hidden="true">↑</span></button>
                <button type="button" className="adm-iconbtn" aria-label={`Move ${s.name} down`} disabled={i === list.length - 1} onClick={() => move(i, i + 1)}><span aria-hidden="true">↓</span></button>
              </>}
              <Link className="btn btn--ghost btn--sm" to={`/admin/events?segment=${s._id}`}>Events</Link>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => openEdit(s)}>{canEdit ? 'Edit' : 'View'}</button>
            </div>
          </li>
        ))}
      </ol>
      {!loading && !list.length && !error && <p className="muted">No segments yet. Run <code>npm run seed:content -- --apply</code> in asf-backend, or create one.</p>}

      {edit && (
        <Drawer open onClose={() => !edit.busy && setEdit(null)} title={edit.id ? `Edit ${edit.orig.name}` : 'New segment'}
          footer={canEdit && (
            <div className="adm-actions">
              <button type="submit" form="seg-form" className="btn btn--sm" disabled={edit.busy}>{edit.busy ? 'Saving' : 'Save'}</button>
              <button type="button" className="btn btn--ghost btn--sm" disabled={edit.busy} onClick={() => setEdit(null)}>Cancel</button>
              {edit.id && isSuper && <button type="button" className="btn btn--ghost btn--sm" disabled={edit.busy} onClick={() => { const seg = list.find((x) => x._id === edit.id); setEdit(null); setDel({ seg, busy: false, error: '', blocked: false }) }}>Delete segment</button>}
            </div>
          )}>
          <form id="seg-form" className="adm-stack" onSubmit={save} noValidate>
            {edit.error && <p className="err" role="alert">{edit.error}</p>}
            <TextField label="Name" value={form.name} maxLength={80} disabled={!canEdit} onChange={(v) => setF({ name: v })} hint="Renaming also updates the segment name on its events." />
            {!edit.id && <TextField label="Web address key (optional)" value={form.slug} maxLength={60} onChange={(v) => setF({ slug: v })} hint="Lower-case letters, digits and dashes. It cannot be changed later. Leave empty to make it from the name." />}
            {edit.id && <TextField label="Web address key" value={form.slug} disabled onChange={() => {}} hint="Never changes (the website links to it)." />}
            <TextField label="Subtitle" value={form.subtitle} maxLength={120} disabled={!canEdit} onChange={(v) => setF({ subtitle: v })} />
            <TextAreaField label="Tagline" value={form.tagline} maxLength={300} rows={3} disabled={!canEdit} onChange={(v) => setF({ tagline: v })} hint="Optional. The 36th GKC segment has none." />
            <TextAreaField label="General policy" value={form.generalPolicy} maxLength={2000} rows={4} disabled={!canEdit} onChange={(v) => setF({ generalPolicy: v })} hint="Optional text shown for the whole segment." />
            <LogoField value={form.logoUrl} disabled={!canEdit} onChange={(v) => setF({ logoUrl: v })} />
            <CheckField label="Show this segment on the website" checked={form.isVisible} disabled={!canEdit} onChange={(v) => setF({ isVisible: v })} hint="Hidden segments (and their events) disappear from the home orbit and the Segments page." />
          </form>
        </Drawer>
      )}

      {del && (
        <ConfirmDialog open title={`Delete ${del.seg.name}?`} tone="danger" confirmLabel="Delete segment" busy={del.busy} error={del.error} confirmDisabled={del.blocked}
          onConfirm={remove} onCancel={() => setDel(null)}>
          <p>A segment can be deleted only when it has no events at all. <b>Hiding it is the safer choice</b>: it vanishes from the website and nothing is lost.</p>
          <div className="adm-actions"><button type="button" className="btn btn--sm" onClick={() => quickHide(del.seg)}>Hide it instead</button></div>
        </ConfirmDialog>
      )}
    </section>
  )
}
