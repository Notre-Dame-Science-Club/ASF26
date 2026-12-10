import '../../styles/portals.css'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import StatusTag from '../portal/StatusTag.jsx'

/*
  A button that opens a small menu of links (Sign up, Login, Dashboard).
  Works by tap and click (no hover), by keyboard (Enter or Space on the button, Arrow Up and Down, Home, End, Escape),
  closes on Escape, on an outside click, when focus leaves, and on every route change.
  On small screens the list opens inline inside the hamburger menu (see portals.css).
    items [{ to, label, state? }]   state is 'coming_soon' | 'open' | 'closed' | 'unknown' and draws the Soon / Open / Closed tag
*/
export default function NavMenu({ label, items, className = 'btn btn--sm' }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const btn = useRef(null)
  const listId = useId()
  const { pathname, hash } = useLocation()

  useEffect(() => { setOpen(false) }, [pathname, hash])

  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  const links = () => [...(wrap.current?.querySelectorAll('[role="menuitem"]') || [])]
  const focusAt = (i) => { const l = links(); if (l.length) l[(i + l.length) % l.length].focus() }

  function onButtonKey(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      const last = e.key === 'ArrowUp'
      // The list is rendered by the time the next frame runs.
      requestAnimationFrame(() => focusAt(last ? -1 : 0))
    } else if (e.key === 'Escape' && open) { setOpen(false) }
  }

  function onListKey(e) {
    const l = links()
    const i = l.indexOf(document.activeElement)
    if (e.key === 'ArrowDown') { e.preventDefault(); focusAt(i + 1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusAt(i - 1) }
    else if (e.key === 'Home') { e.preventDefault(); focusAt(0) }
    else if (e.key === 'End') { e.preventDefault(); focusAt(-1) }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); btn.current?.focus() }
  }

  function onBlur(e) { if (open && wrap.current && !wrap.current.contains(e.relatedTarget)) setOpen(false) }

  return (
    <div className={`navmenu${open ? ' is-open' : ''}`} ref={wrap} onBlur={onBlur}>
      <button type="button" ref={btn} className={`${className} navmenu__btn`} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? listId : undefined} onClick={() => setOpen((v) => !v)} onKeyDown={onButtonKey}>
        {label}<span className="navmenu__caret" aria-hidden="true" />
      </button>
      {open && (
        <ul className="navmenu__list" id={listId} role="menu" aria-label={label} onKeyDown={onListKey}>
          {items.map((it) => (
            <li key={it.to} role="none">
              <Link to={it.to} role="menuitem" className="navmenu__item" onClick={() => setOpen(false)}>
                <span>{it.label}</span>
                {it.state && <StatusTag state={it.state} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
