import { useCallback, useEffect, useRef, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { useAdmin } from '../AdminContext.jsx'
import { useToast } from '../ui/Toast.jsx'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'
import DataTable from '../ui/DataTable.jsx'
import Drawer from '../ui/Drawer.jsx'
import ConfirmDialog from '../ui/ConfirmDialog.jsx'
import { adminDownload } from '../lib/adminApi.js'
import { DIVISIONS } from '../../data/bdGeo.js'
import { fmtDhakaDateTime } from '../lib/dhakaTime.js'

const PAGE_SIZE = 50
const BULK_MAX = 300
const KIND = { crdr: 'CR/DR', club: 'Club' }
const TRI = [['', 'No change'], ['yes', 'Yes'], ['no', 'No']]
const nameOf = (r) => r.clubName || r.name

/* Only the recognition fields the admin actually set are sent (empty = leave alone). */
const recognitionBody = (f) => {
  const b = {}
  ;['certificateIssued', 'tshirt', 'shoutout'].forEach((k) => { if (f[k]) b[k] = f[k] === 'yes' })
  if (f.note !== undefined && f.note !== null && f.noteTouched) b.note = f.note
  if (f.sendEmail) b.sendEmail = true
  return b
}

function PromoterDrawer({ row, onClose, onChanged }) {
  const api = useAdminApi()
  const toast = useToast()
  const { canEdit } = useAdmin()
  const [credits, setCredits] = useState(null)
  const [err, setErr] = useState('')
  const r = row.recognition || {}
  const yn = (v) => (v ? 'yes' : 'no')
  const [f, setF] = useState({ certificateIssued: yn(r.certificateIssued), tshirt: yn(r.tshirt), shoutout: yn(r.shoutout), note: r.note || '', noteTouched: true, sendEmail: false })
  const [busy, setBusy] = useState(false)
  const [voidFor, setVoidFor] = useState(null)
  const [reason, setReason] = useState('')

  const loadCredits = useCallback(() => api.get(`/api/admin/promoters/${row.applicationId}/credits`).then((x) => setCredits(x.data)).catch((e) => setErr(e.message)), [api, row.applicationId])
  useEffect(() => { loadCredits() }, [loadCredits])

  async function saveRecognition(e) {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      await api.patch(`/api/admin/promoters/${row.applicationId}/recognition`, recognitionBody(f))
      toast.success('Recognition saved.'); onChanged()
    } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  async function doVoid() {
    setBusy(true); setErr('')
    try { await api.post(`/api/admin/credits/${voidFor.id}/void`, { reason: reason.trim() }); toast.success('Credit voided.'); setVoidFor(null); setReason(''); await loadCredits(); onChanged() } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  async function restore(c) {
    try { await api.post(`/api/admin/credits/${c.id}/restore`); toast.success('Credit restored.'); await loadCredits(); onChanged() } catch (x) { toast.error(x.message) }
  }

  return (
    <Drawer open onClose={onClose} title={`${nameOf(row)} (${row.applicationCode})`} wide>
      <dl className="review">
        <div><dt>Kind</dt><dd>{KIND[row.kind]} {row.type && `(${row.type.replace('_', ' ')})`}</dd></div>
        <div><dt>Institution</dt><dd>{row.institution}</dd></div>
        <div><dt>Division</dt><dd>{row.division ? `${row.division}, ${row.district}` : '-'}</dd></div>
        <div><dt>Promo code</dt><dd><b>{row.code}</b> {row.codeActive ? '' : '(switched off)'}</dd></div>
        <div><dt>Signed up / credited / voided</dt><dd>{row.signedUp} / {row.credited} / {row.voided}</dd></div>
        <div><dt>Application status</dt><dd>{row.applicationStatus}</dd></div>
      </dl>
      {err && <p className="err" role="alert">{err}</p>}

      <h3 className="adm-h2">Recognition</h3>
      <form className="adm-stack" onSubmit={saveRecognition}>
        <div className="adm-grid2">
          {[['certificateIssued', 'Certificate issued'], ['tshirt', 'T-shirt'], ['shoutout', 'Social media shout-out']].map(([k, label]) => (
            <label key={k} className="adm-block">{label}
              <select value={f[k]} disabled={!canEdit} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="yes">Yes</option><option value="no">No</option></select>
            </label>
          ))}
        </div>
        <label className="adm-block">Note (the promoter sees it)
          <textarea rows={2} maxLength={300} value={f.note} disabled={!canEdit} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </label>
        {canEdit && <label className="adm-check"><input type="checkbox" checked={f.sendEmail} onChange={(e) => setF({ ...f, sendEmail: e.target.checked })} /> Send the "certificate ready" email when the certificate is issued (once per promoter)</label>}
        {canEdit && <div><button className="btn btn--sm" disabled={busy}>Save recognition</button></div>}
      </form>

      <h3 className="adm-h2">Credits</h3>
      {!credits && !err && <p className="muted" role="status">Loading</p>}
      {credits && (credits.items.length ? (
        <ul className="notices">
          {credits.items.map((c) => (
            <li key={c.id} className="notice">
              <div><b>{c.name || '(no profile)'}</b> <span className="muted">{c.participantEmail}</span></div>
              <p className="muted">{c.institution} · {c.studentClass} · {fmtDhakaDateTime(c.date)}</p>
              <p><span className={`badge ${c.status === 'counted' ? 'badge--confirmed' : 'badge--rejected'}`}>{c.status === 'counted' ? 'Counted' : c.adminVoided ? 'Voided by admin' : 'Not counted (no confirmed registration)'}</span> {c.voidReason && <span className="muted">Reason: {c.voidReason}</span>}</p>
              {canEdit && c.status === 'counted' && <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setVoidFor(c); setReason('') }}>Void credit</button>}
              {canEdit && c.status === 'void' && c.adminVoided && <button type="button" className="btn btn--ghost btn--sm" onClick={() => restore(c)}>Restore credit</button>}
            </li>
          ))}
        </ul>
      ) : <p className="muted">No one has used this code yet.</p>)}

      <ConfirmDialog open={Boolean(voidFor)} title="Void this credit" tone="danger" busy={busy} confirmLabel="Void credit" confirmDisabled={reason.trim().length < 3} onConfirm={doVoid} onCancel={() => setVoidFor(null)}>
        <p>{voidFor?.name || voidFor?.participantEmail} will no longer count for {row.code}. A voided credit does not come back by itself; you can restore it here.</p>
        <label className="adm-block">Reason (at least 3 characters)<textarea rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      </ConfirmDialog>
    </Drawer>
  )
}

export default function Promoters() {
  useAdminTitle('Promoters')
  const api = useAdminApi()
  const toast = useToast()
  const { canEdit } = useAdmin()
  const [filters, setFilters] = useState({ sort: 'credited' })
  const [qText, setQText] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, totals: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(new Set())
  const [openRow, setOpenRow] = useState(null)
  const [bulk, setBulk] = useState(null)
  const seq = useRef(0)

  const load = useCallback(async () => {
    const mine = ++seq.current
    setLoading(true); setError('')
    try {
      const r = await api.get('/api/admin/promoters', { ...filters, page, limit: PAGE_SIZE })
      if (mine === seq.current) { setData(r.data); setOpenRow((o) => (o ? r.data.items.find((x) => x.applicationId === o.applicationId) || o : o)) }
    } catch (e) { if (mine === seq.current) setError(e.message) }
    if (mine === seq.current) setLoading(false)
  }, [api, filters, page])
  useEffect(() => { load() }, [load])

  const filter = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); setSelected(new Set()) }
  useEffect(() => {
    if (qText === (filters.q || '')) return undefined
    const t = setTimeout(() => filter('q', qText), 400)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qText, filters.q])

  const select = (key, text, options) => (
    <label>{text}<select value={filters[key] || ''} onChange={(e) => filter(key, e.target.value)}><option value="">All</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  )

  /* Bulk recognition: a dry run first (counts), then the real change with the same body. */
  async function runBulk(next, dryRun) {
    const b = { ...next, busy: true, error: '' }
    setBulk(b)
    if (dryRun && !b.certificateIssued && !b.tshirt && !b.shoutout) return setBulk({ ...b, busy: false, counts: null }) // nothing chosen yet: nothing to count
    try {
      const r = await api.post('/api/admin/promoters/bulk-recognition', { ids: [...selected], ...recognitionBody(next), dryRun })
      if (dryRun) setBulk({ ...b, busy: false, counts: r.data })
      else {
        toast.success(`${r.data.changed} changed, ${r.data.emails} emails queued${r.data.failed?.length ? `, ${r.data.failed.length} failed` : ''}.`)
        setBulk(null); setSelected(new Set()); load()
      }
    } catch (e) { setBulk({ ...b, busy: false, error: e.message }) }
  }
  const editBulk = (patch) => runBulk({ ...bulk, ...patch, counts: null }, true)
  const nothingSet = bulk && !bulk.certificateIssued && !bulk.tshirt && !bulk.shoutout

  const columns = [
    { key: 'name', header: 'Promoter', render: (r) => <button type="button" className="adm-link" onClick={(e) => { e.stopPropagation(); setOpenRow(r) }}>{nameOf(r)}{r.isTestData && ' (test)'}</button> },
    { key: 'kind', header: 'Kind', render: (r) => KIND[r.kind] },
    { key: 'division', header: 'Division', render: (r) => r.division || '-' },
    { key: 'code', header: 'Code', render: (r) => <>{r.code}{!r.codeActive && <small> (off)</small>}</> },
    { key: 'signedUp', header: 'Signed up', align: 'right', render: (r) => r.signedUp },
    { key: 'credited', header: 'Credited', align: 'right', render: (r) => <b>{r.credited}</b> },
    { key: 'cert', header: 'Certificate', render: (r) => (r.recognition?.certificateIssued ? 'Issued' : '-') },
  ]

  return (
    <section>
      <header className="adm-head">
        <h1 className="adm-h1">Promoters</h1>
        <p className="muted">Approved CR, DR and Club Partners with their promo codes and credits. Click a row to see credited participants, void a credit or set recognition.</p>
      </header>
      {data.totals && <p aria-live="polite">{data.totals.promoters} promoters, {data.totals.signedUp} signed up, {data.totals.credited} credited.</p>}
      <div className="adm-filters">
        <label>Search<input type="search" maxLength={80} value={qText} onChange={(e) => setQText(e.target.value)} /></label>
        {select('kind', 'Kind', [['crdr', 'CR/DR'], ['club', 'Club']])}
        {select('division', 'Division', DIVISIONS.map((d) => [d, d]))}
        {select('certificate', 'Certificate', [['yes', 'Issued'], ['no', 'Not issued']])}
        {select('minCredits', 'Minimum credits', ['1', '5', '10', '20', '50'].map((v) => [v, v]))}
        <label>Sort by<select value={filters.sort} onChange={(e) => filter('sort', e.target.value)}><option value="credited">Credited</option><option value="signedUp">Signed up</option><option value="name">Name</option><option value="code">Application ID</option></select></label>
      </div>
      <div className="adm-actions">
        {canEdit && <button type="button" className="btn btn--sm" disabled={!selected.size || selected.size > BULK_MAX} onClick={() => runBulk({ certificateIssued: '', tshirt: '', shoutout: '', sendEmail: false }, true)}>Set recognition for selected ({selected.size})</button>}
        {canEdit && <button type="button" className="btn btn--ghost btn--sm" onClick={() => adminDownload('/api/admin/promoters/export.csv', Object.fromEntries(Object.entries(filters).filter(([k]) => k !== 'sort')), 'promoters.csv').catch((e) => toast.error(e.message))}>Export CSV</button>}
      </div>
      <DataTable caption="Promoters" columns={columns} rows={data.items} rowKey={(r) => r.applicationId} loading={loading} error={error} onRetry={load}
        page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage}
        selectable={canEdit} selected={selected} onSelectedChange={setSelected} onRowClick={(r) => setOpenRow(r)} empty="No promoters yet. They appear here when an application is approved." />
      {openRow && <PromoterDrawer key={openRow.applicationId} row={openRow} onClose={() => setOpenRow(null)} onChanged={load} />}
      {bulk && (
        <ConfirmDialog open title="Set recognition in bulk" busy={bulk.busy} error={bulk.error} confirmLabel="Apply"
          confirmDisabled={nothingSet || !bulk.counts} onConfirm={() => runBulk(bulk, false)} onCancel={() => setBulk(null)}>
          <p>Only the fields you change are applied to the {selected.size} selected promoters.</p>
          {[['certificateIssued', 'Certificate issued'], ['tshirt', 'T-shirt'], ['shoutout', 'Shout-out']].map(([k, label]) => (
            <label key={k} className="adm-block">{label}<select value={bulk[k]} onChange={(e) => editBulk({ [k]: e.target.value })}>{TRI.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          ))}
          <label className="adm-check"><input type="checkbox" checked={bulk.sendEmail} onChange={(e) => editBulk({ sendEmail: e.target.checked })} /> Send "certificate ready" emails (once per promoter)</label>
          {bulk.counts && <p><b>{bulk.counts.willChange}</b> will change, <b>{bulk.counts.emails}</b> emails.</p>}
        </ConfirmDialog>
      )}
    </section>
  )
}
