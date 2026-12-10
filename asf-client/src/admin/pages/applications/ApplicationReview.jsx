import { useEffect, useRef, useState } from 'react'
import useAdminApi from '../../lib/useAdminApi.js'
import { useAdmin } from '../../AdminContext.jsx'
import { useToast } from '../../ui/Toast.jsx'
import Drawer from '../../ui/Drawer.jsx'
import ConfirmDialog from '../../ui/ConfirmDialog.jsx'
import StatusBadge from '../../ui/StatusBadge.jsx'
import { fmtDhakaDateTime } from '../../lib/dhakaTime.js'
import { emailNote, reviewToast, STATUS_LABEL } from '../../lib/applicationsLogic.js'
import { Fields, Thumb } from './parts.jsx'

const errText = (e) => [e?.message, ...(e?.errors || []).map((i) => i.message)].filter(Boolean).join(' ')
const ACTIONS = [['shortlisted', 'Shortlist'], ['approved', 'Approve'], ['waitlisted', 'Waitlist'], ['rejected', 'Reject'], ['pending', 'Back to Pending']]

export default function ApplicationReview({ id, hasPrev, hasNext, onMove, onClose, onChanged }) {
  const api = useAdminApi()
  const { canEdit } = useAdmin()
  const toast = useToast()
  const [app, setApp] = useState(null)
  const [notes, setNotes] = useState('')
  const [sendEmail, setSendEmail] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const current = useRef(id)
  current.current = id

  useEffect(() => {
    setApp(null); setError(''); setReason('')
    api.get(`/api/admin/applications/${id}`)
      .then((r) => { if (current.current === id) { setApp(r.data); setNotes(r.data.review.notes) } })
      .catch((e) => { if (current.current === id) setError(errText(e)) })
  }, [api, id])

  const dirty = Boolean(app) && canEdit && notes !== app.review.notes

  async function save(body) {
    setBusy(true); setError('')
    try {
      const { data } = await api.patch(`/api/admin/applications/${id}/review`, dirty ? { notes, ...body } : body)
      setApp(data.application); setNotes(data.application.review.notes)
      toast.success(reviewToast(data.change))
      onChanged()
      return true
    } catch (e) { setError(errText(e)); return false }
    finally { setBusy(false) }
  }

  /* Typed notes are saved before leaving; on failure we stay. */
  async function leave(then) {
    if (busy) return
    if (dirty && !(await save({ notes }))) return
    then()
  }
  /* Drawer keeps the first onClose it gets for Escape, so route it through a ref. */
  const closeRef = useRef()
  closeRef.current = () => leave(onClose)
  const [close] = useState(() => () => closeRef.current())

  return (
    <Drawer open wide onClose={close} title={app ? app.clubName || app.name : 'Application'}
      footer={<div className="adm-actions">
        <button type="button" className="btn btn--ghost btn--sm" disabled={!hasPrev || busy} onClick={() => leave(() => onMove(-1))}>Previous</button>
        <button type="button" className="btn btn--ghost btn--sm" disabled={!hasNext || busy} onClick={() => leave(() => onMove(1))}>Next</button>
      </div>}>
      {error && <p className="err" role="alert">{error}</p>}
      {!app ? !error && <p className="muted">Loading</p> : <>
        <p><StatusBadge status={app.status} /> {app.isTestData && <span className="adm-badge adm-badge--info">Test data</span>} {app.promoCode && <>Promo code: <b>{app.promoCode.code || String(app.promoCode)}</b></>}</p>
        {app.duplicates.length > 0 && <div className="adm-alert adm-alert--err"><ul>{app.duplicates.map((d) => <li key={d.id}>{d.applicationCode} {d.name}: {d.reasons.join(', ')}</li>)}</ul></div>}
        <Thumb large src={app.photoUrl || app.logoUrl} />
        <Fields app={app} />
        {canEdit && <>
          <label className="adm-check"><input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} /> Email when rejecting or waitlisting</label>
          <div className="adm-actions">{ACTIONS.map(([to, text]) => (
            <button key={to} type="button" className="btn btn--ghost btn--sm" disabled={busy || app.status === to}
              onClick={() => (to === 'rejected' ? setRejecting(true) : save({ status: to, sendEmail }))}>
              {text} <small>({emailNote(to, sendEmail, app.isTestData)})</small>
            </button>
          ))}</div>
        </>}
        <label className="adm-block">Score
          <select value={app.review.score ?? ''} disabled={!canEdit || busy} onChange={(e) => save({ score: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Not scored</option>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="adm-block">Internal notes
          <textarea rows={4} maxLength={3000} value={notes} readOnly={!canEdit} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {dirty && <button type="button" className="btn btn--sm" disabled={busy} onClick={() => save({ notes })}>Save notes</button>}
        <h3>History</h3>
        <ul>{app.review.history.map((h, i) => <li key={i}>{STATUS_LABEL[h.status]}, {fmtDhakaDateTime(h.at)}{h.by ? `, ${h.by}` : ''}{h.reason ? `: ${h.reason}` : ''}</li>)}</ul>
      </>}
      <ConfirmDialog open={rejecting} title="Reject application" tone="danger" confirmLabel="Reject" busy={busy} error={error}
        confirmDisabled={reason.trim().length < 3} onCancel={() => setRejecting(false)}
        onConfirm={async () => { if (await save({ status: 'rejected', reason: reason.trim(), sendEmail })) setRejecting(false) }}>
        <label className="adm-block">Reason (internal, not emailed)<textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      </ConfirmDialog>
    </Drawer>
  )
}
