import '../styles/portals.css'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CLUB, NAV, FEST_TITLE } from '../data/site.js'
import { useAuth } from '../lib/AuthContext.jsx'
import usePortals from '../lib/usePortals.js'
import { PORTAL_INFO, dashboardLinks } from '../lib/portals.js'
import NavMenu from './nav/NavMenu.jsx'

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const { firebaseUser, logout, memberships } = useAuth()
  const { stateOf } = usePortals()
  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (e.key === 'Escape') { setOpen(false); document.querySelector('.af-nav .nav__toggle')?.focus() } }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [open])

  // Plan section 3.1: same three choices, in this order, each with its live Soon / Open / Closed tag.
  const signup = [
    { to: PORTAL_INFO.crdr.join, label: PORTAL_INFO.crdr.applyLabel, state: stateOf('crdr') },
    { to: PORTAL_INFO.club.join, label: PORTAL_INFO.club.applyLabel, state: stateOf('club') },
    { to: PORTAL_INFO.participant.join, label: PORTAL_INFO.participant.applyLabel, state: stateOf('participant') },
  ]
  const login = [
    { to: PORTAL_INFO.crdr.login, label: PORTAL_INFO.crdr.loginLabel, state: stateOf('crdr') },
    { to: PORTAL_INFO.club.login, label: PORTAL_INFO.club.loginLabel, state: stateOf('club') },
    { to: PORTAL_INFO.participant.login, label: PORTAL_INFO.participant.loginLabel, state: stateOf('participant') },
  ]
  // One role: a plain button to that dashboard (no dashboard yet: /start asks which role first). Several roles: a menu.
  const dashboards = dashboardLinks(memberships)

  return (
    <header className="nav af-nav">
      <div className="nav__bar wrap">
        <Link to="/" className="brand" aria-label={`${FEST_TITLE}, home`}>
          <img src={CLUB.festLogo} alt="" height="46" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <span>{FEST_TITLE}</span>
        </Link>
        <button className="nav__toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen((v) => !v)}>
          <span className="sr-only">Menu</span><i /><i /><i />
        </button>
        <nav id="menu" className={`nav__links${open ? ' is-open' : ''}`} aria-label="Primary" onClick={(e) => { if (e.target.closest("a")) setOpen(false) }}>
          {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'active' : undefined)}>{n.label}</NavLink>)}
          {firebaseUser ? (<>
            {dashboards.length > 1
              ? <NavMenu label="Dashboard" items={dashboards} />
              : <Link to={dashboards[0]?.to || '/start'} className="btn btn--sm">Dashboard</Link>}
            <button className="btn btn--ghost btn--sm" onClick={logout}>Logout</button>
          </>) : (<>
            <NavMenu className="btn btn--ghost btn--sm" label="Login" items={login} />
            <NavMenu label="Sign up" items={signup} />
          </>)}
        </nav>
      </div>
    </header>
  )
}

