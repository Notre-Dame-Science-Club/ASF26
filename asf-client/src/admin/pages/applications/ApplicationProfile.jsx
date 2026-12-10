import { useEffect, useState } from 'react'
import useAdminApi from '../../lib/useAdminApi.js'
import Drawer from '../../ui/Drawer.jsx'
import StatusBadge from '../../ui/StatusBadge.jsx'
import { fmtDhakaDateTime } from '../../lib/dhakaTime.js'
import { Fields, Thumb } from './parts.jsx'

/* Read-only view of one application: photo and every answer. No status buttons, score or notes (those are in the Review drawer).
   Same data as the review (GET /api/admin/applications/:id), so viewers can open it too. */
export default function ApplicationProfile({ id, onClose, onReview, canReview }) {
  const api = useAdminApi()
  const [app, setApp] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setApp(null); setError('')
    api.get(`/api/admin/applications/${id}`).then((r) => live && setApp(r.data)).catch((e) => live && setError(e?.message || 'Could not load.'))
    return () => { live = false }
  }, [api, id])
  return (
    <Drawer open wide onClose={onClose} title={app ? `Profile: ${app.clubName || app.name}` : 'Profile'}
      footer={canReview && app ? <div className="adm-actions"><button type="button" className="btn btn--ghost btn--sm" onClick={() => onReview(id)}>Open review</button></div> : null}>
      {error && <p className="err" role="alert">{error}</p>}
      {!app ? !error && <p className="muted">Loading</p> : <>
        <p><StatusBadge status={app.status} /> {app.submittedAt && <small>Submitted {fmtDhakaDateTime(app.submittedAt)}</small>}</p>
        <Thumb large src={app.photoUrl || app.logoUrl} />
        <Fields app={app} />
      </>}
    </Drawer>
  )
}
