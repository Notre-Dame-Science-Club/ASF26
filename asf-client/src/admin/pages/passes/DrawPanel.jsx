import { useCallback, useEffect, useState } from 'react'
import { publicRequest } from '../../../lib/api.js'
import { useAdmin } from '../../AdminContext.jsx'
import useAdminApi from '../../lib/useAdminApi.js'
import { fmtDhakaDateTime } from '../../lib/dhakaTime.js'
import { SelectField, TextField } from '../../ui/Fields.jsx'
import ConfirmDialog from '../../ui/ConfirmDialog.jsx'
import { useToast } from '../../ui/Toast.jsx'

const POOLS = [['full_pass_holders', 'All Full Pass holders'], ['confirmed_registration', 'Full Pass holders with a confirmed registration'], ['event', 'Full Pass holders confirmed in one event']]
const csvCell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`

/* Step 14E: T-shirt lucky draw (plan v5 U7). Super admin only. The server picks with a secure random function and stores the result. */
export default function DrawPanel({ mode }) {
  const admin = useAdmin()
  const api = useAdminApi()
  const toast = useToast()
  const [draws, setDraws] = useState(null)
  const [summary, setSummary] = useState(null)
  const [events, setEvents] = useState([])
  const [form, setForm] = useState({ pool: 'full_pass_holders', subSegmentId: '', count: '10' })
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    try {
      const [d, s] = await Promise.all([api.get('/api/admin/offers/draws'), api.get('/api/admin/offers/summary')])
      setDraws(d.data); setSummary(s.data)
    } catch (x) { setErr(x.message) }
  }, [api])
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { publicRequest('/api/segments').then((r) => setEvents((r.data || []).flatMap((s) => (s.subSegments || []).map((e) => [e._id, `${e.name} (${s.name})`])))).catch(() => {}) }, [])

  const latest = draws?.[0]
  const countOk = /^\d{1,6}$/.test(form.count.trim()) && Number(form.count) >= 1
  const poolOk = form.pool !== 'event' || form.subSegmentId
  const run = async () => {
    setBusy(true); setErr('')
    try {
      const r = (await api.post('/api/admin/offers/draw', {
        pool: form.pool, ...(form.pool === 'event' ? { subSegmentId: form.subSegmentId } : {}), count: Number(form.count),
        ...(latest ? { confirmRedraw: true, afterDraw: latest.drawNo } : {}),
      })).data
      toast.success(`Draw ${r.drawNo} stored: ${r.winners} winners, ${r.notified} notified.`)
      setAsk(false); await load()
    } catch (x) { setErr(x.message); setAsk(false); await load() } finally { setBusy(false) }
  }
  const exportCsv = () => {
    const head = ['Draw', 'Drawn at', 'Pool', 'Name', 'Email', 'Phone', 'Participant code', 'Notified']
    const body = (draws || []).flatMap((d) => d.winners.map((w) => [d.drawNo, d.at, d.pool, w.name, w.email, w.phone, w.participantCode, w.notified ? 'yes' : 'no']))
    const url = URL.createObjectURL(new Blob(['\uFEFF' + [head, ...body].map((r) => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: 'tshirt-winners.csv' }).click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="adm-card" aria-labelledby="dr-h">
      <h2 id="dr-h" className="adm-h2">Lucky draw</h2>
      {mode !== 'lucky_draw' && <p className="muted">Choose "Lucky draw" above and save the offer settings to use this tool.</p>}
      {summary && mode === 'first_n' && <p>First N: <b>{summary.firstNQualifying}</b> of {summary.fullHolders} Full Pass holders qualify now (N = {summary.firstN}).</p>}
      {mode === 'lucky_draw' && (<>
        <p className="muted">Only Full Pass holders can win. The server picks with a secure random function, stores the result and sends each winner an in-app message and an email, once. Winners of earlier draws stay winners.</p>
        {admin.isSuper ? (
          <div className="adm-stack">
            <SelectField label="Who can win" value={form.pool} onChange={(v) => setForm({ ...form, pool: v })} options={POOLS} />
            {form.pool === 'event' && <SelectField label="Event" value={form.subSegmentId} onChange={(v) => setForm({ ...form, subSegmentId: v })} options={[['', 'Choose an event'], ...events]} />}
            <TextField label="Number of winners" type="number" min={1} inputMode="numeric" value={form.count} onChange={(v) => setForm({ ...form, count: v })} />
            <p><button type="button" className="btn" disabled={busy || !countOk || !poolOk} onClick={() => (latest ? setAsk(true) : run())}>{latest ? 'Draw again' : 'Draw winners'}</button></p>
          </div>
        ) : <p className="adm-alert" role="note">Only a super admin can run the draw.</p>}
      </>)}
      {err && <p className="err" role="alert">{err}</p>}
      {draws?.length > 0 && (<>
        <h3 className="adm-h3">Stored draws</h3>
        <ul>{draws.map((d) => <li key={d.drawNo}><b>Draw {d.drawNo}</b>{d.redraw ? ' (draw again)' : ''}: {d.winners.length} winners from {d.poolSize} people ({d.pool}), {fmtDhakaDateTime(d.at)}, by {d.by}</li>)}</ul>
        <button type="button" className="btn btn--ghost" onClick={exportCsv}>Download winners (CSV)</button>
      </>)}
      <ConfirmDialog open={ask} title="Draw again?" confirmLabel="Draw again" busy={busy} onConfirm={run} onCancel={() => setAsk(false)}>
        <p>Draw {latest?.drawNo} already exists. A new draw picks extra winners and keeps everyone who already won. The new winners are notified and the draw is recorded in the audit log.</p>
      </ConfirmDialog>
    </section>
  )
}
