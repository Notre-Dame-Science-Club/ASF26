import { useCallback, useEffect, useRef, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { adminDownload } from '../lib/adminApi.js'
import { useAdmin } from '../AdminContext.jsx'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'
import { useToast } from '../ui/Toast.jsx'
import DataTable from '../ui/DataTable.jsx'
import Drawer from '../ui/Drawer.jsx'
import ConfirmDialog from '../ui/ConfirmDialog.jsx'
import StatusBadge from '../ui/StatusBadge.jsx'

/* Step 13 (plan 9.2 "Bulk batches"): review the offline registration batches that clubs send.
   Approve = pre-registered accounts + confirmed registrations, credited to the club code (club field only).
   Approval runs in small server steps (serverless time limit); this screen repeats the call until the server says done,
   so a closed tab can simply be continued by pressing Approve again (finished rows are never repeated). */

const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' }) : '')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export default function BulkBatches() {
  useAdminTitle('Bulk batches')
  const api = useAdminApi()
  const toast = useToast()
  const { canEdit } = useAdmin()
  const [filters, setFilters] = useState({ status: '', q: '' })
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0 })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState('')
  const [batch, setBatch] = useState(null)
  const [onlyProblems, setOnlyProblems] = useState(false)
  const [dialog, setDialog] = useState('') // '' | 'approve' | 'reject'
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [dialogErr, setDialogErr] = useState('')
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const load = useCallback(() => {
    setLoading(true); setError('')
    api.get('/api/admin/bulk-batches', { ...filters, page, limit: 25 })
      .then((r) => alive.current && setData(r.data))
      .catch((e) => alive.current && setError(e.message))
      .finally(() => alive.current && setLoading(false))
  }, [api, filters, page])
  useEffect(() => { load() }, [load])

  const loadBatch = useCallback((id) => api.get(`/api/admin/bulk-batches/${id}`).then((r) => { if (alive.current) setBatch(r.data) }).catch((e) => toast.error(e.message)), [api, toast])
  useEffect(() => { if (openId) { setBatch(null); loadBatch(openId) } }, [openId, loadBatch])

  async function approve() {
    setBusy(true); setDialogErr(''); setProgress('Starting')
    try {
      let tries = 0
      for (;;) {
        try {
          const r = await api.post(`/api/admin/bulk-batches/${openId}/approve`)
          tries = 0
          const b = r.data.batch
          setProgress(`${b.counts.created + b.counts.failed} of ${b.counts.valid} rows processed`)
          if (r.data.done) break
        } catch (e) {
          // Another step may still hold the short lease: wait and try again a few times.
          if (e.code === 'BATCH_BUSY' && tries < 5) { tries += 1; await wait(3000); continue }
          throw e
        }
      }
      toast.success('Batch approved')
      setDialog(''); setProgress('')
    } catch (e) { setDialogErr(`${e.message} Press Approve again to continue: finished rows are not repeated.`) }
    setBusy(false)
    load(); loadBatch(openId)
  }

  async function reject() {
    setBusy(true); setDialogErr('')
    try {
      await api.post(`/api/admin/bulk-batches/${openId}/reject`, { reason: reason.trim() })
      toast.success('Batch rejected'); setDialog(''); setReason('')
      load(); loadBatch(openId)
    } catch (e) { setDialogErr(e.message) }
    setBusy(false)
  }

  const columns = [
    { key: 'batchCode', header: 'Batch', render: (r) => r.batchCode },
    { key: 'clubName', header: 'Club', render: (r) => r.clubName },
    { key: 'promoCode', header: 'Club code', render: (r) => r.promoCode },
    { key: 'valid', header: 'Valid / errors', render: (r) => `${r.counts.valid} / ${r.counts.invalid}` },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'createdAt', header: 'Sent', render: (r) => when(r.createdAt) },
  ]

  const rows = batch ? (onlyProblems ? batch.rows.filter((r) => r.check === 'error' || r.result === 'failed') : batch.rows) : []
  const canDecide = canEdit && batch && (batch.status === 'pending' || batch.status === 'approving')

  return (
    <section className="form">
      <h1>Bulk batches</h1>
      <p className="muted">Offline registrations sent by clubs. Free single-person events only. Approving creates pre-registered accounts and confirmed registrations credited to the club.</p>
      <div className="row">
        <label>Status
          <select value={filters.status} onChange={(e) => { setFilters({ ...filters, status: e.target.value }); setPage(1) }}>
            <option value="">All</option><option value="pending">Pending</option><option value="approving">Approving</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
          </select>
        </label>
        <label>Search
          <input type="search" value={filters.q} placeholder="Club, batch or code" onChange={(e) => { setFilters({ ...filters, q: e.target.value }); setPage(1) }} />
        </label>
      </div>
      <DataTable caption="Batches" columns={columns} rows={data.items} total={data.total} page={page} pageSize={25} onPageChange={setPage}
        loading={loading} error={error} onRetry={load} empty="No batches yet." onRowClick={(r) => setOpenId(r._id)} />

      <Drawer open={!!openId} onClose={() => { setOpenId(''); setBatch(null) }} title={batch ? `${batch.batchCode} · ${batch.clubName}` : 'Batch'} wide
        footer={canDecide && (
          <div className="row">
            <button type="button" className="btn" onClick={() => { setDialogErr(''); setDialog('approve') }}>{batch.status === 'approving' ? 'Continue approval' : 'Approve'}</button>
            {batch.status === 'pending' && <button type="button" className="btn btn--ghost" onClick={() => { setDialogErr(''); setDialog('reject') }}>Reject</button>}
          </div>
        )}>
        {!batch ? <p role="status">Loading</p> : (
          <>
            <dl className="review">
              <div><dt>Status</dt><dd><StatusBadge status={batch.status} /></dd></div>
              <div><dt>Club</dt><dd>{batch.clubName} ({batch.clubEmail})</dd></div>
              <div><dt>Club code</dt><dd>{batch.promoCode}</dd></div>
              <div><dt>Rows</dt><dd>{batch.counts.total} in file, {batch.counts.valid} valid, {batch.counts.invalid} with errors</dd></div>
              {(batch.status === 'approved' || batch.status === 'approving') && <div><dt>Result</dt><dd>{batch.counts.created} students registered ({batch.counts.registrations} registrations), {batch.counts.failed} rows failed</dd></div>}
              {batch.note && <div><dt>Club note</dt><dd>{batch.note}</dd></div>}
              {batch.rejectReason && <div><dt>Reject reason</dt><dd>{batch.rejectReason}</dd></div>}
              {batch.reviewedBy && <div><dt>Reviewed</dt><dd>{batch.reviewedBy}, {when(batch.reviewedAt)}</dd></div>}
            </dl>
            <div className="row">
              <label><input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} /> Show only rows with problems</label>
              {canEdit && <button type="button" className="btn btn--ghost btn--sm" onClick={() => adminDownload(`/api/admin/bulk-batches/${batch._id}/errors.csv`, undefined, `${batch.batchCode}-errors.csv`).catch((e) => toast.error(e.message))}>Download errors (CSV)</button>}
            </div>
            <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Batch rows">
              <table className="bulk__table">
                <thead><tr><th scope="col">Row</th><th scope="col">Student</th><th scope="col">Events</th><th scope="col">Check / result</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.rowNumber}>
                      <td>{r.rowNumber}</td>
                      <td>{r.name}<br /><span className="muted">{r.email}</span></td>
                      <td>{r.events.join(', ')}</td>
                      <td>
                        {r.check === 'error' ? r.errors.join('; ')
                          : r.result === 'created' ? `Registered${r.resultMessage ? ` (${r.resultMessage})` : ''}`
                            : r.result === 'failed' ? `Failed: ${r.resultMessage}` : 'Valid, waiting'}
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={4}>No rows to show.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Drawer>

      <ConfirmDialog open={dialog === 'approve'} title="Approve this batch?" confirmLabel="Approve" busy={busy} error={dialogErr} onConfirm={approve} onCancel={() => setDialog('')}>
        <p>{batch ? `${batch.counts.valid} valid rows` : ''} will become pre-registered accounts with confirmed registrations, credited to the club code {batch?.promoCode}. Each new student gets an email to claim the account. Rows with errors are skipped. Keep this window open until it finishes.</p>
        {progress && <p role="status">{progress}</p>}
      </ConfirmDialog>

      <ConfirmDialog open={dialog === 'reject'} title="Reject this batch?" confirmLabel="Reject" tone="danger" busy={busy} error={dialogErr} confirmDisabled={reason.trim().length < 3} onConfirm={reject} onCancel={() => setDialog('')}>
        <label>Reason (the club sees it)
          <input type="text" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
      </ConfirmDialog>
    </section>
  )
}
