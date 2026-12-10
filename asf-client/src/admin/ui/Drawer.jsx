import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import useDialog from './useDialog.js'

/* Side panel. side="right" for detail views (Step 8 review), side="left" for the mobile menu. */
export default function Drawer({ open, onClose, title, side = 'right', wide = false, children, footer }) {
  const ref = useRef(null)
  const titleId = useId()
  useDialog(open, onClose, ref)
  if (!open) return null
  return createPortal(
    <div className="adm-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
      <aside ref={ref} className={`adm-drawer adm-drawer--${side}${wide ? ' adm-drawer--wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <header className="adm-drawer__head">
          <h2 id={titleId} className="adm-drawer__title">{title}</h2>
          <button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Close"><span aria-hidden="true">&times;</span></button>
        </header>
        <div className="adm-drawer__body">{children}</div>
        {footer && <footer className="adm-drawer__foot">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  )
}
