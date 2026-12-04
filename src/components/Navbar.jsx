import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CLUB, NAV } from '../data/site.js'

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { setOpen(false) }, [pathname])
  return (
    <header className="nav">
      <div className="nav__bar wrap">
        <Link to="/" className="brand" aria-label={`${CLUB.name}, home`}>
          <img src={CLUB.logo} alt="" width="34" height="34" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <span>{CLUB.name}</span>
        </Link>
        <button className="nav__toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen((v) => !v)}>
          <span className="sr-only">Menu</span><i /><i /><i />
        </button>
        <nav id="menu" className={`nav__links${open ? ' is-open' : ''}`} aria-label="Primary">
          {NAV.map((n) => <NavLink key={n.to} to={n.to} className={({ isActive }) => (isActive ? 'active' : undefined)}>{n.label}</NavLink>)}
          <Link to="/register" className="btn btn--sm">Register</Link>
        </nav>
      </div>
    </header>
  )
}
