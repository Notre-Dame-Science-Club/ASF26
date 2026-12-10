import { useCallback, useEffect, useMemo, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { normalizePage } from '../lib/normalizePage.js'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'
import { fmtDhakaDateTime } from '../lib/dhakaTime.js'
import DataTable from '../ui/DataTable.jsx'
import Drawer from '../ui/Drawer.jsx'
import FilterBar from '../ui/FilterBar.jsx'

const PAGE_SIZE = 25
const pretty = (v) => (v === undefined || v === null ? 'None' : JSON.stringify(v, null, 2))

export default function AuditLog() {
  useAdminTitle('Audit log')
  const api = useAdminApi()
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [entity, setEntity] = useState('')
  const [open, setOpen] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = normalizePage(await api.get('/api/admin/audit', { page, limit: PAGE_SIZE }), PAGE_SIZE)
      setData(res); setError('')
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }, [api, page])

  useEffect(() => { load() }, [load])

  const entities = useMemo(() => [...new Set(data.items.map((r) => r.entityType).filter(Boolean))].sort(), [data.items])
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return data.items.filter((r) => (!entity || r.entityType === entity)
      && (!q || [r.actorEmail, r.action, r.entityType, r.entityId].some((x) => String(x || '').toLowerCase().includes(q))))
  }, [data.items, search, entity])

  const columns = [
    { key: 'at', header: 'When (Dhaka time)', render: (r) => fmtDhakaDateTime(r.at) },
    { key: 'actorEmail', header: 'Who', render: (r) => r.actorEmail || 'System' },
    { key: 'action', header: 'Action' },
    { key: 'entityType', header: 'Item', render: (r) => <>{r.entityType}{r.entityId ? <span className="muted"> {String(r.entityId)}</span> : null}</> },
    { key: 'view', header: 'Change', render: (r) => <button type="button" className="btn btn--ghost btn--sm" onClick={() => setOpen(r)}>View</button> },
  ]

  return (
    <>
      <header className="adm-head">
        <h1 className="adm-h1">Audit log</h1>
        <p className="muted">Every change made in the admin panel: who did what, and the value before and after. Read only.</p>
      </header>

      <FilterBar search={search} onSearch={setSearch} searchLabel="Search this page" placeholder="Who, action or item"
        dirty={Boolean(search || entity)} onReset={() => { setSearch(''); setEntity('') }}
        hint="Search and filter apply to the rows on this page only.">
        <div className="adm-field">
          <label htmlFor="audit-entity">Item type</label>
          <select id="audit-entity" value={entity} onChange={(e) => setEntity(e.target.value)}>
            <option value="">All</option>
            {entities.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
      </FilterBar>

      <DataTable caption="Audit log" columns={columns} rows={rows} rowKey={(r) => r._id || r.id || `${r.at}-${r.action}-${r.entityId}`}
        loading={loading} error={error} onRetry={load} empty="No changes recorded yet."
        page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />

      <Drawer open={Boolean(open)} onClose={() => setOpen(null)} title="Change details" wide>
        {open && (
          <>
            <dl className="adm-dl">
              <div><dt>When</dt><dd>{fmtDhakaDateTime(open.at)}</dd></div>
              <div><dt>Who</dt><dd>{open.actorEmail || 'System'}</dd></div>
              <div><dt>Action</dt><dd>{open.action}</dd></div>
              <div><dt>Item</dt><dd>{open.entityType} {open.entityId ? String(open.entityId) : ''}</dd></div>
            </dl>
            <h3 className="adm-h3">Before</h3>
            <pre className="adm-pre">{pretty(open.before)}</pre>
            <h3 className="adm-h3">After</h3>
            <pre className="adm-pre">{pretty(open.after)}</pre>
          </>
        )}
      </Drawer>
    </>
  )
}
