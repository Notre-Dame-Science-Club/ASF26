import { useCallback, useEffect, useState } from 'react'
import { useAdmin } from '../../AdminContext.jsx'
import useAdminApi from '../../lib/useAdminApi.js'
import ConfirmDialog from '../../ui/ConfirmDialog.jsx'
import { useToast } from '../../ui/Toast.jsx'

const BASE = '/api/admin/payment-orders'
const STATES = [['submitted', 'Waiting for verification'], ['paid', 'Paid'], ['rejected', 'Rejected'], ['processing', 'At bKash (gateway)'], ['failed', 'Failed'], ['cancelled', 'Cancelled'], ['expired', 'Expired'], ['refunded', 'Refunded'], ['', 'All']]
// A leading = + - @ would run as a formula in a spreadsheet.
const csvCell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' }) : '')

/* Step 14B-c: Payment orders (plan v5 U5.2). The server enforces the roles; the buttons only follow them. */
export default function OrdersTab() {
  const admin = useAdmin()
  const canEdit = admin.canEdit
  const api = useAdminApi()
  const toast = useToast()
  const [filter, setFilter] = useState({ state: 'submitted', kind: '', q: '', from: '', to: '' })
  const [data, setData] = useState({ rows: [], total: 0 })
  const [picked, setPicked] = useState([])
  const [dialog, setDialog] = useState(null) // { type: 'verify'|'reject'|'refund', rows }
  const [tick, setTick] = useState(false)
  const [reason, setReason] = useState('')
  const [text, setText] = useState('')
  const [match, setMatch] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    try {
      const query = Object.fromEntries(Object.entries(filter).filter(([, v]) => v))
      setData((await api.get(BASE, query)).data); setPicked([]); setErr('')
    } catch (e) { setErr(e.message) }
  }, [api, filter])
  useEffect(() => { load() }, [load])

  const open = (type, rows) => { setTick(false); setReason(''); setErr(''); setDialog({ type, rows }) }

  async function confirm() {
    setBusy(true); setErr('')
    try {
      if (dialog.type === 'verify') {
        const items = dialog.rows.map((r) => ({ orderCode: r.orderCode, trxId: r.trxId ?? r.manual.trxId }))
        const { data: res } = await api.post(`${BASE}/verify`, { checked: true, items })
        if (res.failed.length) toast.error(res.failed.join('; '))
        toast.success(`${res.verified} verified.`)
        setMatch(null)
      } else {
        await api.post(`${BASE}/${dialog.rows[0].orderCode}/${dialog.type}`, { reason: reason.trim() })
        toast.success('Saved.')
      }
      setDialog(null); await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  async function preview() {
    setErr('')
    try { setMatch((await api.post(`${BASE}/statement`, { text })).data) } catch (e) { setErr(e.message) }
  }

  function exportCsv() {
    const head = ['Order', 'Name', 'Email', 'Kind', 'Method', 'Amount', 'State', 'Sender', 'TrxID', 'Sent at', 'Paid at']
    const body = data.rows.map((r) => [r.orderCode, r.name, r.email, r.kind, r.method, r.amount, r.state, r.manual?.senderNumber, r.manual?.trxId ?? r.gateway?.trxId, when(r.manual?.sentAt), when(r.paidAt)])
    const url = URL.createObjectURL(new Blob(['\uFEFF' + [head, ...body].map((r) => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: 'payment-orders.csv' }).click()
    URL.revokeObjectURL(url)
  }

  const set = (k) => (e) => setFilter({ ...filter, [k]: e.target.value })
  const selected = data.rows.filter((r) => picked.includes(r.orderCode))

  return (
    <div className="adm-stack">
      <div className="adm-card">
        <label>State <select value={filter.state} onChange={set('state')}>{STATES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>{' '}
        <label>Kind <select value={filter.kind} onChange={set('kind')}><option value="">All</option><option value="full_pass">Full Pass</option><option value="event_fee">Event fee</option></select></label>{' '}
        <label>Search <input value={filter.q} onChange={set('q')} placeholder="Name, email, TrxID, number" /></label>{' '}
        <label>From <input type="date" value={filter.from} onChange={set('from')} /></label>{' '}
        <label>To <input type="date" value={filter.to} onChange={set('to')} /></label>
        <p className="muted">{data.total} orders{data.total > data.rows.length ? `, showing ${data.rows.length}. Narrow the filters.` : ''}</p>
        <button type="button" className="btn btn--ghost btn--sm" onClick={load}>Reload</button>{' '}
        <button type="button" className="btn btn--ghost btn--sm" onClick={exportCsv} disabled={!data.rows.length}>Export CSV</button>{' '}
        {canEdit && <button type="button" className="btn btn--sm" disabled={!selected.length || selected.length > 100} onClick={() => open('verify', selected)}>Verify selected ({selected.length})</button>}
      </div>
      {err && !dialog && <p className="err" role="alert">{err}</p>}
      <div className="adm-table__scroll">
        <table>
          <thead><tr><th>Pick</th><th>Participant</th><th>Amount</th><th>Method</th><th>Sender</th><th>TrxID</th><th>Sent</th><th>State</th><th>Actions</th></tr></thead>
          <tbody>{data.rows.map((r) => (
            <tr key={r.orderCode}>
              <td>{canEdit && r.state === 'submitted' && <input type="checkbox" aria-label={`Select ${r.orderCode}`} checked={picked.includes(r.orderCode)} onChange={(e) => setPicked(e.target.checked ? [...picked, r.orderCode] : picked.filter((c) => c !== r.orderCode))} />}</td>
              <td>{r.name}<br /><span className="muted">{r.email}<br />{r.orderCode}</span></td>
              <td>{r.amount}</td>
              <td>{r.method === 'gateway' ? 'bKash gateway' : r.method === 'manual' ? 'Manual' : (r.method || 'Manual')}</td>
              <td>{r.manual?.senderNumber}{r.duplicateSender && <><br /><span className="err">Used by other participants</span></>}</td>
              <td>{r.manual?.trxId ?? r.gateway?.trxId}{r.method === 'gateway' && ['failed', 'processing'].includes(r.state) && r.gateway?.status && <><br /><span className="muted">{r.gateway.status}</span></>}</td>
              <td>{when(r.manual?.sentAt)}</td>
              <td>{r.state}{r.method === 'gateway' && r.state === 'failed' && ['mismatch', 'duplicate_trx'].includes(r.gateway?.status) && <><br /><span className="err">Check in bKash: money may have moved</span></>}</td>
              <td>
                {canEdit && r.state === 'submitted' && <><button type="button" className="btn btn--sm" onClick={() => open('verify', [r])}>Verify</button>{' '}<button type="button" className="btn btn--ghost btn--sm" onClick={() => open('reject', [r])}>Reject</button></>}
                {admin.isSuper && r.state === 'paid' && <button type="button" className="btn btn--ghost btn--sm" title={r.method === 'gateway' ? 'Records the refund here. Send the money back in the bKash merchant panel yourself.' : ''} onClick={() => open('refund', [r])}>Refund</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {canEdit && (
        <section className="adm-card">
          <h2 className="adm-h2">Statement match</h2>
          <p className="muted">Paste the bKash statement as CSV, with the header row. Nothing is verified until you press the button.</p>
          <textarea rows={5} style={{ width: '100%' }} aria-label="bKash statement" value={text} onChange={(e) => { setText(e.target.value); setMatch(null) }} />
          <input type="file" accept=".csv,.txt" aria-label="Upload statement" onChange={(e) => e.target.files[0]?.text().then((t) => { setText(t); setMatch(null) })} />{' '}
          <button type="button" className="btn btn--sm" disabled={!text.trim()} onClick={preview}>Preview</button>
          {match && (<>
            <p><b>Exact: {match.exact.length}</b> {match.exact.map((o) => o.trxId).join(', ')}</p>
            <button type="button" className="btn btn--sm" disabled={!match.exact.length} onClick={() => open('verify', match.exact.slice(0, 100))}>Verify exact matches</button>
            <p><b>Mismatch: {match.mismatch.length}</b></p>
            <ul>{match.mismatch.map((o) => <li key={o.orderCode}>{o.orderCode} {o.trxId}: {o.differences.join('; ')}</li>)}</ul>
            <p><b>No statement line: {match.missing.length}</b> {match.missing.map((o) => o.trxId).join(', ')}</p>
          </>)}
        </section>
      )}
      <ConfirmDialog
        open={Boolean(dialog)}
        title={dialog ? `${dialog.type[0].toUpperCase()}${dialog.type.slice(1)} ${dialog.rows.length} order(s)` : ''}
        busy={busy} error={err}
        confirmDisabled={dialog?.type === 'verify' ? !tick : reason.trim().length < 3}
        onConfirm={confirm} onCancel={() => { setDialog(null); setErr('') }}
      >
        {dialog?.type === 'verify'
          ? <label><input type="checkbox" checked={tick} onChange={(e) => setTick(e.target.checked)} /> I checked the TrxID, amount and sender in bKash</label>
          : <label>Reason<br /><textarea rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
      </ConfirmDialog>
    </div>
  )
}
