import { useMemo, useState } from 'react'
import ConfirmDialog from '../ui/ConfirmDialog.jsx'
import StatusBadge from '../ui/StatusBadge.jsx'
import { DateTimeField, TextField } from '../ui/Fields.jsx'
import { applyActionPreview, previewPortalState, publicLine } from '../lib/portalState.js'
import { dhakaInputToIso, isoToDhakaInput, fmtDhakaDateTime } from '../lib/dhakaTime.js'

const TITLES = {
  open: 'Open now', close: 'Close now', extend: 'Extend the closing time', schedule: 'Schedule opening', reset: 'Reset to Soon',
}
const CONFIRM = {
  open: 'Open now', close: 'Close now', extend: 'Extend', schedule: 'Schedule', reset: 'Reset to Soon',
}

function effectText(action, meta) {
  const what = meta.noun === 'Registration' ? 'sign-ups and event registrations' : 'applications'
  switch (action) {
    case 'open': return `Visitors will see ${meta.name} as open and the server will start accepting new ${what}.`
    case 'close': return `The server will refuse new ${what} straight away, even from pages that are already open in someone's browser. People who already took part keep their accounts and can still see their status.`
    case 'extend': return 'The closing time moves to the date you choose. If the portal is closed, it opens again.'
    case 'schedule': return `The portal stays on "Soon" and opens by itself at the time you choose. Until then the server refuses new ${what}.`
    case 'reset': return `The portal goes back to "will start soon" and all dates are cleared. If it is open now, new ${what} stop immediately.`
    default: return ''
  }
}

/*
  One dialog for the five portal actions (plan section 4.1). It checks the dates in the browser for
  quick feedback; the server checks them again and has the final say.
*/
export default function PortalActionDialog({ portal, meta, action, busy, error, onCancel, onSubmit }) {
  const futureClose = portal.closesAt && Date.parse(portal.closesAt) > Date.now() ? isoToDhakaInput(portal.closesAt) : ''
  const [message, setMessage] = useState(portal.message || '')
  const [endMode, setEndMode] = useState(futureClose ? 'date' : '') // open: 'none' | 'date'
  const [closeIn, setCloseIn] = useState(futureClose)
  const [openIn, setOpenIn] = useState('')
  const [schedEnd, setSchedEnd] = useState(false)

  const { values, problem } = useMemo(() => {
    const now = Date.now()
    const closeIso = dhakaInputToIso(closeIn)
    const openIso = dhakaInputToIso(openIn)
    if (action === 'open') {
      if (endMode === 'none') return { values: { closesAt: null } }
      if (endMode !== 'date') return { problem: 'Choose "No end date" or set a closing time.' }
      if (!closeIso) return { problem: 'Pick the closing date and time.' }
      if (Date.parse(closeIso) <= now) return { problem: 'The closing time must be in the future.' }
      return { values: { closesAt: closeIso } }
    }
    if (action === 'extend') {
      if (!closeIso) return { problem: 'Pick the new closing date and time.' }
      if (Date.parse(closeIso) <= now) return { problem: 'The closing time must be in the future.' }
      return { values: { closesAt: closeIso } }
    }
    if (action === 'schedule') {
      if (!openIso) return { problem: 'Pick the opening date and time.' }
      if (Date.parse(openIso) <= now) return { problem: 'The opening time must be in the future.' }
      if (!schedEnd) return { values: { opensAt: openIso, closesAt: null } }
      if (!closeIso) return { problem: 'Pick the closing date and time, or untick the closing time.' }
      if (Date.parse(closeIso) <= Date.parse(openIso)) return { problem: 'The closing time must be after the opening time.' }
      return { values: { opensAt: openIso, closesAt: closeIso } }
    }
    return { values: {} }
  }, [action, endMode, closeIn, openIn, schedEnd])

  const withMessage = action !== 'reset'
  const after = !problem ? applyActionPreview(portal, action, { ...values, message: withMessage ? message.trim() : portal.message }) : null
  const afterState = after ? previewPortalState(after) : null

  function confirm() {
    const body = { action, ...values }
    if (withMessage) body.message = message.trim()
    onSubmit(body)
  }

  return (
    <ConfirmDialog
      open title={`${TITLES[action]}: ${meta.name}`} confirmLabel={CONFIRM[action]} tone={action === 'close' || action === 'reset' ? 'danger' : 'default'}
      busy={busy} error={error} confirmDisabled={Boolean(problem)} onConfirm={confirm} onCancel={onCancel}
    >
      <p>{effectText(action, meta)}</p>

      {action === 'open' && (
        <fieldset className="adm-fieldset">
          <legend>When should it close?</legend>
          <label className="adm-radio"><input type="radio" name="end" checked={endMode === 'none'} onChange={() => setEndMode('none')} /> No end date</label>
          <label className="adm-radio"><input type="radio" name="end" checked={endMode === 'date'} onChange={() => setEndMode('date')} /> Set a closing time</label>
          {endMode === 'date' && <DateTimeField label="Closes at" value={closeIn} onChange={setCloseIn} min="now" />}
        </fieldset>
      )}

      {action === 'extend' && (
        <>
          {portal.closesAt && <p className="muted">Now closes: {fmtDhakaDateTime(portal.closesAt)}</p>}
          <DateTimeField label="New closing time" value={closeIn} onChange={setCloseIn} min="now" />
        </>
      )}

      {action === 'schedule' && (
        <>
          <DateTimeField label="Opens at" value={openIn} onChange={setOpenIn} min="now" />
          <label className="adm-radio"><input type="checkbox" checked={schedEnd} onChange={(e) => setSchedEnd(e.target.checked)} /> Also set a closing time</label>
          {schedEnd && <DateTimeField label="Closes at" value={closeIn} onChange={setCloseIn} min={openIn || 'now'} />}
        </>
      )}

      {withMessage && (
        <TextField label="Short message on the portal page (optional)" value={message} onChange={setMessage} maxLength={160} hint="For example: Results on 20 Jan." />
      )}

      <div className="adm-preview" aria-live="polite">
        <p className="adm-preview__t">What visitors will see</p>
        {problem ? <p className="muted">{problem}</p> : (
          <>
            <p><StatusBadge status={afterState} /></p>
            <p>{publicLine(meta.key, afterState, after)}</p>
            {after.message && <p className="muted">{after.message}</p>}
          </>
        )}
      </div>
    </ConfirmDialog>
  )
}
