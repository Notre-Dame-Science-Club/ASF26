import { useCallback, useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { adminDownload } from '../lib/adminApi.js'
import { useAdmin } from '../AdminContext.jsx'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'
import { useToast } from '../ui/Toast.jsx'
import DataTable from '../ui/DataTable.jsx'
import InstitutionFilter from './InstitutionFilter.jsx'

const PAGE = 50

export default function Participants() {
  useAdminTitle('Participants')
  const api = useAdminApi()
  const toast = useToast()
  const { canEdit } = useAdmin()
  const [filters, setFilters] = useState({})
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ items: [], total: 0, loading: true, error: '' })

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }))
    try {
      const { data } = await api.get('/api/admin/participants', { ...filters, page, limit: PAGE })
      setState({ items: data.items, total: data.total, loading: false, error: '' })
    } catch (e) {
      setState({ items: [], total: 0, loading: false, error: e.message })
    }
  }, [api, filters, page])
  useEffect(() => { load() }, [load])

  const change = (key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(1) }

  const columns = [
    { key: 'name', label: 'Name', render: (u) => <>{u.name}<br /><span className="muted">{u.source === 'telegram' ? `Telegram signup${u.regId ? ` · ${u.regId}` : ''}${u.category ? ` · ${u.category}` : ''}` : u.email}</span></> },
    { key: 'phone', label: 'Phone', render: (u) => u.phone || '' },
    { key: 'inst', label: 'Institution', render: (u) => u.source === 'telegram' ? <span className="muted">Profile not completed</span> : <>{u.institution?.name || ''}<br /><span className="muted">Class {u.studentClass}{u.division ? `, ${u.division}` : ''}</span></> },
    { key: 'codes', label: 'Promo codes', render: (u) => [u.referredBy?.crdr, u.referredBy?.club].filter(Boolean).join(', ') || 'None' },
    { key: 'regs', label: 'Registrations', render: (u) => `${u.registrations.total} (${u.registrations.confirmed} confirmed, ${u.registrations.pending} pending)` },
  ]

  return (
    <section>
      <h1>Participants</h1>
      <div className="grid2 form">
        <label>Search name, email, phone<input value={filters.q || ''} onChange={(e) => change('q', e.target.value)} /></label>
        <label>Institution<InstitutionFilter value={filters.institution || ''} onChange={(v) => change('institution', v)} /></label>
        <label>Division<input value={filters.division || ''} onChange={(e) => change('division', e.target.value)} /></label>
        <label>Class<input value={filters.studentClass || ''} onChange={(e) => change('studentClass', e.target.value)} placeholder="for example Class 9" /></label>
        <label>Registered for an event
          <select value={filters.registered || ''} onChange={(e) => change('registered', e.target.value)}>
            <option value="">All</option>
            <option value="yes">Yes</option>
            <option value="no">No, only signed up</option>
          </select>
        </label>
      </div>
      <p>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setFilters({}); setPage(1) }}>Clear filters</button>{' '}
        {canEdit && <button type="button" className="btn btn--ghost btn--sm" onClick={() => adminDownload('/api/admin/participants/export.csv', filters, 'participants.csv').catch((e) => toast.error(e.message))}>Export CSV</button>}
      </p>
      <DataTable caption="Participants" columns={columns} rows={state.items} loading={state.loading} error={state.error} onRetry={load}
        page={page} pageSize={PAGE} total={state.total} onPageChange={setPage} />
    </section>
  )
}
