import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import useAdminApi from '../../lib/useAdminApi.js'
import { useAdmin } from '../../AdminContext.jsx'
import { useToast } from '../../ui/Toast.jsx'
import { useAdminTitle } from '../../layout/useAdminPageChrome.js'
import Drawer from '../../ui/Drawer.jsx'
import ConfirmDialog from '../../ui/ConfirmDialog.jsx'
import EventForm from './EventForm.jsx'
import { BLANK_EVENT, toForm, toBody, buildPatch, classesOf, clientChecks } from './eventModel.js'

const STATES = [['active', 'Not deleted'], ['visible', 'Visible on the website'], ['hidden', 'Hidden'], ['deleted', 'Deleted'], ['all', 'Everything']]
const inState = (e, s) => (s === 'all' ? true : s === 'deleted' ? Boolean(e.deletedAt) : s === 'hidden' ? !e.deletedAt && e.isVisible === false : s === 'visible' ? !e.deletedAt && e.isVisible !== false : !e.deletedAt)
const teamText = (e) => (e.registrationType === 'solo' || !e.registrationType ? 'Solo' : e.teamMin === e.teamMax ? `Team of ${e.teamMax}` : `Team ${e.teamMin}-${e.teamMax}`)

export default function Events() {
  useAdminTitle('Segments and events')
  const api = useAdminApi()
  const toast = useToast()
  const { canEdit, isSuper } = useAdmin()
  const [params, setParams] = useSearchParams()
  const [segments, setSegments] = useState([])
  const [events, setEvents] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [state, setState] = useState('active')
  const [spare, setSpare] = useState('10')
  const [edit, setEdit] = useState(null)   // { id|null, initial, form, busy, error, fieldErrors, regTotal }
  const [rm, setRm] = useState(null)       // { ev, mode, busy, error }
  const segFilter = params.get('segment') || ''

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [s, e] = await Promise.all([api.get('/api/admin/content/segments'), api.get('/api/admin/content/events', { state: 'all', limit: 200 })])
      setSegments(s.data || []); setEvents(e.data?.items || []); setTotal(e.data?.total || 0)
    } catch (x) { setError(x.message) }
    setLoading(false)
  }, [api])
  useEffect(() => { load() }, [load])

  const grouped = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return segments.filter((s) => !segFilter || s._id === segFilter).map((s) => ({
      seg: s,
      items: events.filter((e) => e.segmentName === s.name && inState(e, state) && (!needle || `${e.name} ${e.subtitle || ''}`.toLowerCase().includes(needle))),
    })).filter((g) => g.items.length || (!needle && state === 'active'))
  }, [segments, events, segFilter, q, state])

  /* Crest total over every event on the website (not just the filtered ones), plus a spare percentage. */
  const crests = useMemo(() => {
    const live = events.filter((e) => !e.deletedAt && e.isVisible !== false)
    const sum = live.reduce((n, e) => n + (e.crestCount || 0), 0)
    const pct = Math.max(0, Number(spare) || 0)
    return { sum, withSpare: Math.ceil(sum * (1 + pct / 100)) }
  }, [events, spare])

  async function openEdit(ev) {
    if (!ev) {
      const first = segFilter || segments[0]?._id || ''
      return setEdit({ id: null, initial: { ...BLANK_EVENT, segmentId: first }, form: { ...BLANK_EVENT, segmentId: first }, busy: false, error: '', fieldErrors: {}, regTotal: 0 })
    }
    try {
      const full = (await api.get(`/api/admin/content/events/${ev._id}`)).data
      const f = toForm(full, segments)
      setEdit({ id: ev._id, initial: f, form: f, busy: false, error: '', fieldErrors: {}, regTotal: full.registrations?.total || 0, slug: full.slug, children: full.children || [] })
    } catch (x) { toast.error(x.message) }
  }
  const setF = (patch) => setEdit((e) => ({ ...e, form: { ...e.form, ...patch }, fieldErrors: {} }))

  async function save(ev) {
    ev.preventDefault()
    const { id, form, initial } = edit
    const fe = clientChecks(form, !id)
    if (Object.keys(fe).length) return setEdit({ ...edit, fieldErrors: fe, error: 'Fix the highlighted fields first.' })
    setEdit({ ...edit, busy: true, error: '', fieldErrors: {} })
    try {
      if (id) {
        const patch = buildPatch(initial, form)
        if (!Object.keys(patch).length) { setEdit(null); toast.info('Nothing was changed.'); return }
        await api.patch(`/api/admin/content/events/${id}`, patch)
      } else {
        const body = toBody(form)
        body.segmentId = form.segmentId
        body.applicabilityTags = classesOf(form.categories)
        if (form.slug.trim()) body.slug = form.slug.trim().toLowerCase()
        await api.post('/api/admin/content/events', body)
      }
      toast.success(id ? 'Event saved.' : 'Event created.')
      setEdit(null); load()
    } catch (x) {
      const fieldErrors = {}
      for (const e of x.errors || []) if (e.path) fieldErrors[String(e.path).split('.').pop()] = e.message
      setEdit((e) => ({ ...e, busy: false, error: x.message, fieldErrors }))
    }
  }

  async function act(label, fn) { try { await fn(); toast.success(label); load() } catch (x) { toast.error(x.message) } }
  const duplicate = (e) => act('Copy created (hidden). Edit it and switch it on when ready.', () => api.post(`/api/admin/content/events/${e._id}/duplicate`))
  const setVisible = (e, v) => act(v ? `${e.name} is shown on the website.` : `${e.name} is hidden.`, () => api.patch(`/api/admin/content/events/${e._id}`, { isVisible: v }))
  const restore = (e) => act('Event restored.', () => api.post(`/api/admin/content/events/${e._id}/restore`))

  async function reorder(segName, list, i, to) {
    if (to < 0 || to >= list.length) return
    const next = [...list]; const [x] = next.splice(i, 1); next.splice(to, 0, x)
    const seg = segments.find((s) => s.name === segName)
    try { await api.post('/api/admin/content/events/reorder', { segmentId: seg._id, ids: next.map((e) => e._id) }); toast.success('Order saved.'); load() } catch (e) { toast.error(e.message) }
  }

  async function doRemove() {
    setRm({ ...rm, busy: true, error: '' })
    try {
      const r = await api.post(`/api/admin/content/events/${rm.ev._id}/remove`, { mode: rm.mode })
      toast.success(r.message || 'Done.'); setRm(null); load()
    } catch (x) { setRm((d) => ({ ...d, busy: false, error: x.message })) }
  }

  const canReorder = canEdit && !q.trim() && state === 'active'
  const form = edit?.form

  return (
    <section>
      <header className="adm-head">
        <h1 className="adm-h1">Events</h1>
        <p className="muted">Every competition, grouped by segment. Edits reach the Segments page, the home orbit and the event pages within a minute, with no deploy.</p>
      </header>

      <div className="cnt-summary" role="status">
        <p><b>{crests.sum}</b> crests for the events on the website. With a spare of <input aria-label="Spare percentage" className="cnt-spare" type="number" min="0" max="100" inputMode="numeric" value={spare} onChange={(e) => setSpare(e.target.value)} /> % order <b>{crests.withSpare}</b>.</p>
        <p className="muted adm-note">One crest per winning team or winner. Prize-money events (Hunt the Hidden) and group pages are not counted; the Fr. Timm tracks carry their own crests.</p>
      </div>

      <div className="adm-filters">
        <label>Segment
          <select value={segFilter} onChange={(e) => { const p = new URLSearchParams(params); if (e.target.value) p.set('segment', e.target.value); else p.delete('segment'); setParams(p, { replace: true }) }}>
            <option value="">All segments</option>
            {segments.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
        </label>
        <label>Show<select value={state} onChange={(e) => setState(e.target.value)}>{STATES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Search<input type="search" maxLength={80} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <div className="adm-actions">
        {canEdit && <button type="button" className="btn btn--sm" onClick={() => openEdit(null)} disabled={!segments.length}>New event</button>}
        <Link to="/admin/segments" className="btn btn--ghost btn--sm">Segments</Link>
      </div>

      {error && <p className="err" role="alert">{error} <button type="button" className="adm-link" onClick={load}>Try again</button></p>}
      {loading && !events.length && <p className="muted" role="status">Loading</p>}
      {total > events.length && <p className="adm-alert adm-alert--err">Only the first {events.length} of {total} events are shown. Ask a developer to raise the limit.</p>}
      {!loading && !error && !events.length && <p className="muted">No events yet. Run <code>npm run seed:content -- --apply</code> in asf-backend to load them from the website's file.</p>}

      {grouped.map(({ seg, items }) => (
        <section key={seg._id} className="cnt-seg" aria-labelledby={`seg-${seg._id}`}>
          <h2 className="adm-h2" id={`seg-${seg._id}`}>{seg.name} <span className="muted cnt-count">{items.length}</span></h2>
          {items.length === 0 && <p className="muted">No events match.</p>}
          <ul className="cnt-list">
            {items.map((e, i) => (
              <li key={e._id} className={`cnt-row${e.deletedAt ? ' is-deleted' : e.isVisible === false ? ' is-off' : ''}${e.groupName && e.kind !== 'group' ? ' is-track' : ''}`}>
                <div className="cnt-row__main">
                  <b>{e.name}</b>
                  <span className="muted">
                    {e.kind === 'group' ? 'Group page' : `${teamText(e)} · ${e.mode === 'online' ? 'Online' : 'On-site'}`}
                    {e.kind !== 'group' && ` · ${e.registrationFee > 0 ? `${e.registrationFee} BDT${e.feeMode === 'per_head' ? '/person' : ''}` : 'Free'}`}
                    {e.registrationMode && e.registrationMode !== 'web' ? ` · ${e.registrationMode === 'invite' ? 'Invitation only' : 'On the spot'}` : ''}
                    {e.crestCount > 0 ? ` · ${e.crestCount} crest${e.crestCount === 1 ? '' : 's'}` : ''}
                    {e.kind !== 'group' ? ` · ${e.registrations?.total || 0} registration${e.registrations?.total === 1 ? '' : 's'} (${e.registrations?.confirmed || 0} confirmed)` : ''}
                  </span>
                </div>
                <span className="cnt-badges">
                  {e.deletedAt ? <span className="adm-badge adm-badge--closed"><i aria-hidden="true" />Deleted</span>
                    : e.isVisible === false ? <span className="adm-badge adm-badge--soon"><i aria-hidden="true" />Hidden</span>
                    : <span className="adm-badge adm-badge--ok"><i aria-hidden="true" />Visible</span>}
                  {!e.deletedAt && e.kind !== 'group' && <span className={`adm-badge adm-badge--${e.registrationOpenNow ? 'ok' : 'soon'}`}><i aria-hidden="true" />{e.registrationOpenNow ? 'Taking registrations' : 'Not taking'}</span>}
                </span>
                <div className="cnt-row__act">
                  {canReorder && <>
                    <button type="button" className="adm-iconbtn" aria-label={`Move ${e.name} up`} disabled={i === 0} onClick={() => reorder(seg.name, items, i, i - 1)}><span aria-hidden="true">↑</span></button>
                    <button type="button" className="adm-iconbtn" aria-label={`Move ${e.name} down`} disabled={i === items.length - 1} onClick={() => reorder(seg.name, items, i, i + 1)}><span aria-hidden="true">↓</span></button>
                  </>}
                  {e.slug && !e.deletedAt && <a className="btn btn--ghost btn--sm" href={`/events/${e.slug}`} target="_blank" rel="noopener noreferrer">Preview<span className="sr-only"> {e.name} on the website (new tab)</span></a>}
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => openEdit(e)}>{canEdit && !e.deletedAt ? 'Edit' : 'View'}<span className="sr-only"> {e.name}</span></button>
                  {canEdit && !e.deletedAt && <>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setVisible(e, e.isVisible === false)}>{e.isVisible === false ? 'Show' : 'Hide'}<span className="sr-only"> {e.name}</span></button>
                    {e.kind !== 'group' && <button type="button" className="btn btn--ghost btn--sm" onClick={() => duplicate(e)}>Duplicate<span className="sr-only"> {e.name}</span></button>}
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setRm({ ev: e, mode: 'soft', busy: false, error: '' })}>Delete<span className="sr-only"> {e.name}</span></button>
                  </>}
                  {canEdit && e.deletedAt && <button type="button" className="btn btn--ghost btn--sm" onClick={() => restore(e)}>Restore<span className="sr-only"> {e.name}</span></button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {edit && (
        <Drawer open wide onClose={() => !edit.busy && setEdit(null)} title={edit.id ? `${canEdit ? 'Edit' : 'View'} ${edit.initial.name}` : 'New event'}
          footer={canEdit && (
            <div className="adm-actions">
              <button type="submit" form="ev-form" className="btn btn--sm" disabled={edit.busy}>{edit.busy ? 'Saving' : edit.id ? 'Save changes' : 'Create event'}</button>
              <button type="button" className="btn btn--ghost btn--sm" disabled={edit.busy} onClick={() => setEdit(null)}>Cancel</button>
              {edit.error && <span className="err" role="alert">{edit.error}</span>}
            </div>
          )}>
          {edit.regTotal > 0 && <p className="adm-note muted">This event has <b>{edit.regTotal}</b> registration{edit.regTotal === 1 ? '' : 's'}. Changing the fee only affects new registrations.</p>}
          {edit.children?.length > 0 && <p className="adm-note muted">Tracks: {edit.children.map((c) => c.name).join(', ')}. Edit each track on its own row.</p>}
          <form id="ev-form" onSubmit={save} noValidate>
            <EventForm f={form} set={setF} err={edit.fieldErrors} segments={segments} isNew={!edit.id} readOnly={!canEdit} regTotal={edit.regTotal} />
          </form>
        </Drawer>
      )}

      {rm && (
        <ConfirmDialog open title={`Delete ${rm.ev.name}?`} tone="danger" confirmLabel={rm.mode === 'delete' ? 'Delete for good' : 'Delete (keep registrations)'} busy={rm.busy} error={rm.error} onConfirm={doRemove} onCancel={() => setRm(null)}>
          <p><b>{rm.ev.registrations?.total || 0}</b> registration{rm.ev.registrations?.total === 1 ? '' : 's'} are attached to this event.</p>
          <p>A normal delete hides the event everywhere but keeps every registration, payment and submission. You can restore it later. If you only want it off the website for a while, use <b>Hide</b> instead.</p>
          {isSuper && (rm.ev.registrations?.total || 0) === 0 && (
            <label className="adm-check"><input type="checkbox" checked={rm.mode === 'delete'} onChange={(e) => setRm({ ...rm, mode: e.target.checked ? 'delete' : 'soft' })} /> Erase it completely (cannot be undone)</label>
          )}
        </ConfirmDialog>
      )}
    </section>
  )
}
