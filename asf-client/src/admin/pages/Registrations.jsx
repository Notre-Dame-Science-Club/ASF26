import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import useAdminApi from '../lib/useAdminApi.js'
import { adminDownload } from '../lib/adminApi.js'
import { useAdmin } from '../AdminContext.jsx'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'
import { useToast } from '../ui/Toast.jsx'
import DataTable from '../ui/DataTable.jsx'
import ConfirmDialog from '../ui/ConfirmDialog.jsx'
import InstitutionFilter from './InstitutionFilter.jsx'

const TEXT_FILTERS = [['q', 'Search name, email, team'], ['segment', 'Segment name'], ['groupName', 'Group name'], ['crdrCode', 'CR/DR code'], ['clubCode', 'Club code']]
const SELECT_FILTERS = [['status', 'Status', ['pending', 'confirmed', 'rejected']], ['paymentStatus', 'Payment', ['not_required', 'pending', 'verified', 'rejected']]]

export default function Registrations() {
  useAdminTitle('Registrations')
  const api = useAdminApi()
  const toast = useToast()
  const { canEdit } = useAdmin()
  const [filters, setFilters] = useState({})
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ items: [], total: 0, loading: true, error: '' })
  const [selected, setSelected] = useState(new Set())
  const [action, setAction] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }))
    try {
      const { data } = await api.get('/api/admin/registrations', { ...filters, page, limit: 50 })
      setState({ items: data.items, total: data.total, loading: false, error: '' })
    } catch (e) {
      setState({ items: [], total: 0, loading: false, error: e.message })
    }
  }, [api, filters, page])
  useEffect(() => { load() }, [load])

  // A new filter or page drops the selection, so hidden rows are never changed.
  const change = (key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(1); setSelected(new Set()) }

  async function run() {
    setBusy(true)
    try {
      const { data } = await api.post('/api/admin/registrations/bulk-status', {
        ids: [...selected], status: action, ...(action === 'rejected' ? { rejectionReason: reason.trim() } : {}),
      })
      toast.success(`${data.updated} updated, ${data.skipped.length} skipped`)
      setAction(''); setReason(''); setSelected(new Set()); load()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    { key: 'event', label: 'Event', render: (r) => <button type="button" className="btn btn--ghost btn--sm" onClick={() => change('event', r.subSegment?._id)}>{r.subSegment?.name || 'Deleted event'}</button> },
    { key: 'name', label: 'Leader', render: (r) => <>{r.name}<br /><span className="muted">{r.email}</span></> },
    { key: 'team', label: 'Team', render: (r) => [r.teamName, ...r.teamMembers.map((m) => m.name)].filter(Boolean).join(', ') || 'Solo' },
    { key: 'status', label: 'Status', render: (r) => r.registrationStatus },
    { key: 'payment', label: 'Payment', render: (r) => r.payment ? `${r.payment.amount} BDT, ${r.payment.transactionId || 'no ID'} (${r.paymentStatus})` : r.paymentStatus },
  ]

  return (
    <section>
      <h1>Registrations</h1>
      <p className="muted">Check bKash payments in <Link to="/admin/passes?tab=orders">Payment orders</Link>.</p>
      <div className="grid2 form">
        {TEXT_FILTERS.map(([key, label]) => (
          <label key={key}>{label}<input value={filters[key] || ''} onChange={(e) => change(key, e.target.value)} /></label>
        ))}
        {SELECT_FILTERS.map(([key, label, options]) => (
          <label key={key}>{label}
            <select value={filters[key] || ''} onChange={(e) => change(key, e.target.value)}>
              <option value="">All</option>
              {options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </label>
        ))}
        <label>Institution<InstitutionFilter value={filters.institution || ''} onChange={(v) => change('institution', v)} /></label>
        <label>From<input type="date" value={filters.from || ''} onChange={(e) => change('from', e.target.value)} /></label>
        <label>To<input type="date" value={filters.to || ''} onChange={(e) => change('to', e.target.value)} /></label>
      </div>
      <p>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setFilters({}); setPage(1); setSelected(new Set()) }}>Clear filters</button>{' '}
        {canEdit && <>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => adminDownload('/api/admin/registrations/export.csv', filters, 'registrations.csv').catch((e) => toast.error(e.message))}>Export CSV</button>{' '}
          <button type="button" className="btn btn--sm" disabled={!selected.size} onClick={() => setAction('confirmed')}>Confirm ({selected.size})</button>{' '}
          <button type="button" className="btn btn--sm" disabled={!selected.size} onClick={() => setAction('rejected')}>Reject ({selected.size})</button>
        </>}
      </p>
      <DataTable caption="Registrations" columns={columns} rows={state.items} loading={state.loading} error={state.error} onRetry={load}
        page={page} pageSize={50} total={state.total} onPageChange={(p) => { setPage(p); setSelected(new Set()) }}
        selectable={canEdit} selected={selected} onSelectedChange={setSelected} />
      <ConfirmDialog open={!!action} title={action === 'rejected' ? 'Reject registrations' : 'Confirm registrations'} busy={busy}
        confirmDisabled={action === 'rejected' && !reason.trim()} onConfirm={run} onCancel={() => setAction('')}>
        <p>{selected.size} selected. {action === 'rejected' ? 'Pending ones, and confirmed FREE ones (no payment needed), can be rejected. A paid confirmed registration cannot. Passes are recalculated: a person who held the Full Pass only through a rejected event goes back to Limited.' : 'Only pending ones change.'} Each leader and teammate gets an email.</p>
        {action === 'rejected' && <label>Reason<textarea value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label>}
      </ConfirmDialog>
    </section>
  )
}
