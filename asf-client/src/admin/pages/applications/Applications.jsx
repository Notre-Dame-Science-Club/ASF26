import { useCallback, useEffect, useRef, useState } from 'react'
import useAdminApi from '../../lib/useAdminApi.js'
import { useAdmin } from '../../AdminContext.jsx'
import { useToast } from '../../ui/Toast.jsx'
import DataTable from '../../ui/DataTable.jsx'
import ConfirmDialog from '../../ui/ConfirmDialog.jsx'
import StatusBadge from '../../ui/StatusBadge.jsx'
import { fmtDhakaDateTime } from '../../lib/dhakaTime.js'
import { DIVISIONS } from '../../../data/bdGeo.js'
import { BULK_LIMIT, PAGE_SIZE, REACH_LABEL, STATUSES, STATUS_LABEL, bulkBody, cleanFilters, districtOptions } from '../../lib/applicationsLogic.js'
import { Thumb } from './parts.jsx'
import ApplicantGallery from './ApplicantGallery.jsx'
import { adminDownload } from '../../lib/adminApi.js'
import ApplicationReview from './ApplicationReview.jsx'
import ApplicationProfile from './ApplicationProfile.jsx'

const same = (list) => list.map((v) => [v, v])
const YES_NO = [['yes', 'Yes'], ['no', 'No']]

export default function Applications({ portal }) {
  const club = portal === 'club'
  const api = useAdminApi()
  const { canEdit } = useAdmin()
  const toast = useToast()
  const [filters, setFilters] = useState({})
  const [sort, setSort] = useState({ key: 'submittedAt', dir: 'desc' })
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0 })
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(new Set())
  const [openId, setOpenId] = useState(null)
  const [viewId, setViewId] = useState(null)
  const [bulk, setBulk] = useState(null)
  const seq = useRef(0)
  const [qText, setQText] = useState('')
  const [view, setView] = useState('table') // 'table' | 'gallery' (gallery: crdr only, photo + name + college/class/district)
  const [options, setOptions] = useState({ institutions: [], classLevels: [] })

  useEffect(() => {
    let live = true
    api.get('/api/admin/applications/options', { portal }).then((r) => { if (live) setOptions(r.data) }).catch(() => {})
    return () => { live = false }
  }, [api, portal])

  const load = useCallback(async () => {
    const mine = ++seq.current
    setLoading(true); setError('')
    try {
      const [list, st] = await Promise.all([
        api.get('/api/admin/applications', { portal, ...cleanFilters(filters), sort: sort.key, dir: sort.dir, page, limit: PAGE_SIZE }),
        api.get('/api/admin/applications/stats', { portal }),
      ])
      if (mine === seq.current) { setData(list.data); setStats(st.data) }
    } catch (e) { if (mine === seq.current) setError(e.message) }
    if (mine === seq.current) setLoading(false)
  }, [api, portal, filters, sort, page])
  useEffect(() => { load() }, [load])

  /* Search waits 400 ms after the last key, so typing does not send one request per letter. */
  useEffect(() => {
    if (qText === (filters.q || '')) return undefined
    const t = setTimeout(() => filter('q', qText), 400)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qText, filters.q])

  function filter(key, v) {
    setFilters((f) => ({ ...f, [key]: v, ...(key === 'division' ? { district: '' } : {}) }))
    setPage(1); setSelected(new Set())
  }
  const select = (key, text, options) => (
    <label>{text}<select value={filters[key] || ''} onChange={(e) => filter(key, e.target.value)}>
      <option value="">All</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select></label>
  )

  /* Previous / Next keeps the order of the list as loaded, so a decision does not jump the reviewer. */
  const [queue, setQueue] = useState([])
  const index = queue.indexOf(openId)

  async function preview(next) {
    const b = { ...next, busy: true, error: '', counts: null }
    setBulk(b)
    try {
      const r = await api.post('/api/admin/applications/bulk-status', bulkBody({ portal, filters, ids: selected, ...b }))
      setBulk({ ...b, busy: false, counts: r.data })
    } catch (e) { setBulk({ ...b, busy: false, error: e.message }) }
  }
  async function confirm() {
    if (!bulk.counts) return preview(bulk)
    setBulk({ ...bulk, busy: true, error: '' })
    try {
      const { data: r } = await api.post('/api/admin/applications/bulk-status', bulkBody({ portal, filters, ids: selected, ...bulk, confirmCount: bulk.counts.willChange }))
      const failed = r.failed?.length || 0
      toast[failed ? 'error' : 'success'](`${r.changed} changed, ${r.emailsQueued} emails queued${failed ? `, ${failed} failed: ${r.failed[0].message}` : ''}`)
      setBulk(null); setSelected(new Set()); load()
    } catch (e) {
      setBulk({ ...bulk, busy: false, error: e.message, counts: e.code === 'COUNT_MISMATCH' ? null : bulk.counts })
    }
  }
  const startBulk = (allMatching) => preview({ allMatching, status: 'shortlisted', sendEmail: true, reason: '' })
  const editBulk = (patch) => {
    const next = { ...bulk, ...patch }
    if ('reason' in patch) setBulk(next)
    else preview(next)
  }

  const columns = [
    { key: 'thumb', header: '', render: (r) => <Thumb src={r.thumb} /> },
    { key: 'name', header: club ? 'Club' : 'Name', sortable: true, render: (r) => <button type="button" className="adm-link" onClick={(e) => { e.stopPropagation(); open(r.id) }}>{(club ? r.clubName : r.name)}<br /><small>{r.applicationCode}{r.isTestData ? ' (test)' : ''}</small></button> },
    ...(club ? [] : [{ key: 'type', header: 'Post', render: (r) => r.type.toUpperCase() }]),
    { key: 'institution', header: 'Institution', render: (r) => <>{r.institution}{r.district && <><br /><small>{r.district}, {r.division}</small></>}</> },
    { key: 'reach', header: club ? 'Participants' : 'Reach', sortable: true, render: (r) => (club ? r.participantsCount : REACH_LABEL[r.reachBand]) },
    { key: 'x', header: club ? 'Booth' : 'Experience', render: (r) => ((club ? r.offlineBooth : r.experience) ? 'Yes' : 'No') },
    { key: 'score', header: 'Score', sortable: true, render: (r) => r.score ?? '-' },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'submittedAt', header: 'Submitted', sortable: true, render: (r) => fmtDhakaDateTime(r.submittedAt) },
    { key: 'view', header: 'Profile', render: (r) => <button type="button" className="btn btn--ghost btn--sm" onClick={(e) => { e.stopPropagation(); setViewId(r.id) }}>View</button> },
  ]
  function open(id) { setQueue(data.items.map((r) => r.id)); setOpenId(id) }

  async function move(step) {
    if (queue[index + step]) return setOpenId(queue[index + step])
    const p = page + step
    try {
      const r = await api.get('/api/admin/applications', { portal, ...cleanFilters(filters), sort: sort.key, dir: sort.dir, page: p, limit: PAGE_SIZE })
      const ids = r.data.items.map((x) => x.id)
      if (!ids.length) return toast.info('No more applications.')
      setPage(p); setQueue(ids); setOpenId(ids[step > 0 ? 0 : ids.length - 1])
    } catch (e) { toast.error(e.message) }
  }

  const needsReason = bulk?.status === 'rejected' && bulk.reason.trim().length < 3
  return (
    <section>
      <h1>{club ? 'Club applications' : 'CR & DR applications'}</h1>
      {stats && <p aria-live="polite">{STATUSES.map((s) => `${STATUS_LABEL[s]}: ${stats.byStatus[s]}`).join(', ')}. Approved {stats.approved}{stats.target ? ` of ${stats.target}` : ''}.{stats.overTarget && <b> Above the selection target.</b>}</p>}
      {stats?.byDivision.length > 0 && <p className="muted">Approved / total by division: {stats.byDivision.map((d) => `${d.division} ${d.approved}/${d.total}`).join(', ')}</p>}
      <div className="adm-filters">
        <label>Search<input type="search" maxLength={80} value={qText} onChange={(e) => setQText(e.target.value)} /></label>
        {select('status', 'Status', STATUSES.map((s) => [s, STATUS_LABEL[s]]))}
        {club ? select('offlineBooth', 'Offline booth', YES_NO) : <>
          {select('position', 'Position', [['cr', 'CR'], ['dr', 'DR']])}
          {select('division', 'Division', same(DIVISIONS))}
          {select('district', 'District', same(districtOptions(filters.division)))}
          {select('institutionType', 'Institution type', same(['School', 'College', 'University']))}
          {select('institution', 'College', same(options.institutions))}
          {select('classLevel', 'Class', same(options.classLevels))}
          {select('reachBand', 'Reach', Object.entries(REACH_LABEL))}
          {select('hasExperience', 'Experience', YES_NO)}
        </>}
        {select('scoreMin', 'Minimum score', same(['1', '2', '3', '4', '5']))}
        {select('scoreMax', 'Maximum score', same(['1', '2', '3', '4', '5']))}
        {select('unscored', 'Unscored only', [['yes', 'Yes']])}
      </div>
      {!club && <div className="adm-viewtoggle" role="group" aria-label="View">
        <button type="button" className={`btn btn--sm${view === 'table' ? '' : ' btn--ghost'}`} onClick={() => setView('table')}>Table</button>
        <button type="button" className={`btn btn--sm${view === 'gallery' ? '' : ' btn--ghost'}`} onClick={() => setView('gallery')}>Gallery</button>
      </div>}
      {canEdit && <div className="adm-actions">
        <button type="button" className="btn btn--sm" disabled={!selected.size || selected.size > BULK_LIMIT} onClick={() => startBulk(false)}>Change selected ({selected.size})</button>
        <button type="button" className="btn btn--ghost btn--sm" disabled={!data.total || data.total > BULK_LIMIT} onClick={() => startBulk(true)}>Change all matching ({data.total})</button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => adminDownload('/api/admin/applications/export.csv', { portal, ...cleanFilters(filters) }, `applications-${portal}.csv`).catch((e) => toast.error(e.message))}>Export CSV</button>
      </div>}
      {view === 'gallery' && !club
        ? <ApplicantGallery rows={data.items} loading={loading} error={error} onRetry={load} onOpen={(id) => open(id)}
            page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
        : <DataTable caption="Applications" columns={columns} rows={data.items} rowKey={(r) => r.id} loading={loading} error={error} onRetry={load}
            sort={sort} onSortChange={(s) => { setSort(s); setPage(1) }} page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage}
            selectable={canEdit} selected={selected} onSelectedChange={setSelected} onRowClick={(r) => open(r.id)} empty="No applications match." />}
      {viewId && <ApplicationProfile id={viewId} canReview onClose={() => setViewId(null)} onReview={(id) => { setViewId(null); open(id) }} />}
      {openId && <ApplicationReview id={openId} onClose={() => setOpenId(null)} onMove={move} onChanged={load}
        hasPrev={index > 0 || page > 1} hasNext={index < queue.length - 1 || page * PAGE_SIZE < data.total} />}
      {bulk && <ConfirmDialog open title="Change status in bulk" busy={bulk.busy} error={bulk.error} confirmLabel={bulk.counts ? 'Confirm' : 'Recount'}
        confirmDisabled={needsReason} onConfirm={confirm} onCancel={() => setBulk(null)}>
        <label className="adm-block">New status<select value={bulk.status} onChange={(e) => editBulk({ status: e.target.value })}>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
        {(bulk.status === 'rejected' || bulk.status === 'waitlisted') && <label className="adm-check"><input type="checkbox" checked={bulk.sendEmail} onChange={(e) => editBulk({ sendEmail: e.target.checked })} /> Send email</label>}
        {bulk.status === 'rejected' && <label className="adm-block">Reason (internal)<textarea rows={3} maxLength={500} value={bulk.reason} onChange={(e) => editBulk({ reason: e.target.value })} /></label>}
        {bulk.counts && <p><b>{bulk.counts.willChange}</b> will change, {bulk.counts.alreadyInStatus} already there, <b>{bulk.counts.emails}</b> emails.</p>}
      </ConfirmDialog>}
    </section>
  )
}
