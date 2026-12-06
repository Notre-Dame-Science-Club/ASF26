import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CLUB, NAV, FEST_TITLE } from '../data/site.js'
import { useAuth } from '../lib/AuthContext.jsx'

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const { firebaseUser, logout } = useAuth()
  useEffect(() => { setOpen(false) }, [pathname])
  return (
    <header className="nav">
      <div className="nav__bar wrap">
        <Link to="/" className="brand" aria-label={`${FEST_TITLE}, home`}>
          <img src={CLUB.festLogo} alt="" height="46" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <span>{FEST_TITLE}</span>
        </Link>
        <button className="nav__toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen((v) => !v)}>
          <span className="sr-only">Menu</span><i /><i /><i />
        </button>
        <nav id="menu" className={`nav__links${open ? ' is-open' : ''}`} aria-label="Primary">
          {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'active' : undefined)}>{n.label}</NavLink>)}
          {firebaseUser ? (<>
            <Link to="/dashboard" className="btn btn--sm">Dashboard</Link>
            <button className="btn btn--ghost btn--sm" onClick={logout}>Logout</button>
          </>) : (<>
            <Link to="/login" className="btn btn--sm">Login</Link>
            <Link to="/signup" className="btn btn--sm">Sign up</Link>
          </>)}
        </nav>
      </div>
    </header>
  )
}
