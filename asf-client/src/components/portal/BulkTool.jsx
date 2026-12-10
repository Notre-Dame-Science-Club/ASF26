import { useCallback, useEffect, useState } from 'react'
import { getBulkEvents, previewBulkRows, submitBulkBatch, getMyBulkBatches, getMyBulkBatch } from '../../lib/api.js'
import { csvToBulkRows, templateCsv, downloadText, BULK_COLUMNS, BULK_MAX_ROWS } from '../../lib/csv.js'

/* Step 13: offline bulk registration for an approved Club Partner (plan 8.4).
   Template -> upload -> per-row check (nothing saved yet) -> send the valid rows as a batch -> the organizers approve.
   Every rule is checked again on the server; this screen only shows the result. */

const STATUS = { pending: 'Waiting for approval', approving: 'Being processed', approved: 'Approved', rejected: 'Not approved' }
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' }) : '')

function RowsTable({ rows, onlyProblems }) {
  const shown = onlyProblems ? rows.filter((r) => r.check === 'error' || r.result === 'failed') : rows
  if (!shown.length) return <p className="muted">No rows to show.</p>
  return (
    <div className="bulk__scroll" tabIndex={0} role="region" aria-label="Rows">
      <table className="bulk__table">
        <thead><tr><th scope="col">Row</th><th scope="col">Student</th><th scope="col">Events</th><th scope="col">Result</th></tr></thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.rowNumber}>
              <td>{r.rowNumber}</td>
              <td>{r.name || '(no name)'}<br /><span className="muted">{r.email}</span></td>
              <td>{r.events.length ? r.events.join(', ') : ''}</td>
              <td>
                {r.check === 'error'
                  ? <ul className="bulk__errs">{r.errors.map((m, i) => <li key={i} className="err">{m}</li>)}</ul>
                  : r.result === 'created' ? <span>Registered{r.resultMessage ? ` (${r.resultMessage})` : ''}</span>
                    : r.result === 'failed' ? <span className="err">Not processed: {r.resultMessage}</span>
                      : <span>OK</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function BulkTool() {
  const [events, setEvents] = useState([])
  const [batches, setBatches] = useState([])
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState(null)       // raw rows from the file
  const [preview, setPreview] = useState(null) // server answer { counts, rows }
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [open, setOpen] = useState(null)       // opened batch with rows

  const loadBatches = useCallback(() => getMyBulkBatches().then((r) => setBatches(r.data || [])).catch(() => {}), [])
  useEffect(() => {
    getBulkEvents().then((r) => setEvents(r.data || [])).catch(() => {})
    loadBatches()
  }, [loadBatches])

  async function onFile(e) {
    const file = e.target.files?.[0]
    setErr(''); setOk(''); setPreview(null); setRows(null); setFileName('')
    if (!file) return
    if (file.size > 1_000_000) return setErr('The file is too large. A CSV of up to 500 students is well under 1 MB.')
    setFileName(file.name)
    const parsed = csvToBulkRows(await file.text())
    if (parsed.error) return setErr(parsed.error)
    setRows(parsed.rows)
    setBusy('check')
    try { setPreview((await previewBulkRows(parsed.rows)).data) } catch (x) { setErr(x.errors?.length ? x.errors.map((m) => m.message).join(' ') : x.message) }
    setBusy('')
  }

  async function send() {
    if (!rows || busy) return
    setErr(''); setOk(''); setBusy('send')
    try {
      const r = await submitBulkBatch(rows, note.trim())
      setOk(`Batch ${r.data.batchCode} sent. ${r.data.counts.valid} students wait for approval${r.data.counts.invalid ? `; ${r.data.counts.invalid} rows with errors were left out` : ''}.`)
      setRows(null); setPreview(null); setFileName(''); setNote('')
      loadBatches()
    } catch (x) { setErr(x.message) }
    setBusy('')
  }

  async function show(id) {
    setErr('')
    try { setOpen((await getMyBulkBatch(id)).data) } catch (x) { setErr(x.message) }
  }

  return (
    <section className="panel bulk" aria-labelledby="bulk-h">
      <h2 className="h3" id="bulk-h">Offline registration (booth)</h2>
      <p className="muted">Register students you meet in person. Download the template, add one student per line, upload it here and check the result. The organizers approve each batch; approved students get an email to claim their account, and count as your credits once their registration is confirmed. Free single-person events only: paid events and team events must be registered on the website.</p>

      <div className="row">
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => downloadText('asf-club-bulk-template.csv', templateCsv())}>Download CSV template</button>
      </div>
      <details className="bulk__help">
        <summary>Column help and event names</summary>
        <p>Columns, in any order: <code>{BULK_COLUMNS.join(', ')}</code>. Save as &quot;CSV UTF-8&quot; (comma separated). Up to {BULK_MAX_ROWS} students per file.</p>
        <ul>
          <li><b>class</b>: Class 1 to Class 12, or Other (the number alone, like 9, also works). Counted as of November 2026.</li>
          <li><b>gender</b>: Male, Female or Other.</li>
          <li><b>institution</b>: the exact name from the institution list on the sign-up page.</li>
          <li><b>division</b> and <b>district</b>: where the student lives or studies, for example Dhaka and Gazipur.</li>
          <li><b>events</b>: one or more event names or slugs, separated by a semicolon (;).</li>
        </ul>
        {events.length > 0 && (
          <div className="bulk__scroll" tabIndex={0} role="region" aria-label="Events that can be used">
            <table className="bulk__table">
              <thead><tr><th scope="col">Event (name or slug)</th><th scope="col">Open to</th></tr></thead>
              <tbody>{events.map((e) => <tr key={e.slug || e.name}><td>{e.name}{e.slug ? <><br /><span className="muted">{e.slug}</span></> : null}</td><td>{e.classes?.length ? e.classes.join(', ') : 'All classes'}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </details>

      <div className="fld">
        <label className="fld__label" htmlFor="bulk-file">Upload your CSV file</label>
        <input id="bulk-file" type="file" accept=".csv,text/csv" onChange={onFile} disabled={busy === 'send'} />
        {fileName && <p className="muted">{fileName}</p>}
      </div>

      {busy === 'check' && <p role="status" className="muted">Checking every row</p>}
      {err && <p className="err" role="alert">{err}</p>}
      {ok && <p role="status">{ok}</p>}

      {preview && (
        <div>
          <p role="status"><b>{preview.counts.valid}</b> of {preview.counts.total} rows are valid{preview.counts.invalid ? `, ${preview.counts.invalid} have problems and will be left out (fix them and upload again, or send the valid ones now)` : ''}.</p>
          {preview.counts.invalid > 0 && <RowsTable rows={preview.rows} onlyProblems />}
          <div className="fld">
            <label className="fld__label" htmlFor="bulk-note">Note for the organizers (optional)</label>
            <input id="bulk-note" type="text" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="row">
            <button type="button" className="btn" disabled={busy === 'send' || preview.counts.valid === 0} onClick={send}>{busy === 'send' ? 'Sending' : `Send ${preview.counts.valid} valid rows for approval`}</button>
          </div>
        </div>
      )}

      <h3 className="h3">My batches</h3>
      {batches.length === 0 ? <p className="muted">No batches yet.</p> : (
        <ul className="notices">
          {batches.map((b) => (
            <li key={b._id} className="notice">
              <b>{b.batchCode}</b> · {STATUS[b.status] || b.status} · {when(b.createdAt)}
              <p className="muted">{b.counts.valid} valid rows{b.counts.invalid ? `, ${b.counts.invalid} left out` : ''}{b.status === 'approved' ? ` · ${b.counts.created} students registered (${b.counts.registrations} registrations)${b.counts.failed ? `, ${b.counts.failed} could not be processed` : ''}` : ''}</p>
              {b.status === 'rejected' && b.rejectReason && <p>Reason: {b.rejectReason}</p>}
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => (open?._id === b._id ? setOpen(null) : show(b._id))}>{open?._id === b._id ? 'Hide rows' : 'Show rows'}</button>
            </li>
          ))}
        </ul>
      )}
      {open && <RowsTable rows={open.rows} />}
    </section>
  )
}
