import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import useDialog from './useDialog.js'

/*
  Modal question. `children` can hold form fields. Enter submits, Escape cancels.
  onConfirm may be async; the dialog stays open and shows `error` until the parent closes it.
*/
export default function ConfirmDialog({ open, title, children, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'default', busy = false, confirmDisabled = false, error = '', onConfirm, onCancel }) {
  const ref = useRef(null)
  const titleId = useId()
  useDialog(open, busy ? undefined : onCancel, ref)
  if (!open) return null
  function submit(e) { e.preventDefault(); if (!busy && !confirmDisabled) onConfirm?.() }
  return createPortal(
    <div className="adm-overlay adm-overlay--center" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel?.() }}>
      <form ref={ref} className="adm-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} onSubmit={submit} noValidate>
        <h2 id={titleId} className="adm-dialog__title">{title}</h2>
        <div className="adm-dialog__body">{children}</div>
        {error && <p className="err adm-dialog__err" role="alert">{error}</p>}
        <div className="adm-dialog__actions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
          <button type="submit" className={`btn btn--sm${tone === 'danger' ? ' adm-btn-danger' : ''}`} disabled={busy || confirmDisabled}>{busy ? 'Working' : confirmLabel}</button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
