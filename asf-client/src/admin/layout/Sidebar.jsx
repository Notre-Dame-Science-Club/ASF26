import { NavLink } from 'react-router-dom'
import { NAV_GROUPS } from './navItems.js'

export default function Sidebar({ onNavigate }) {
  return (
    <nav className="adm-nav" aria-label="Admin">
      {NAV_GROUPS.map((g) => (
        <div key={g.label} className="adm-nav__group">
          <p className="adm-nav__label">{g.label}</p>
          <ul>
            {g.items.map((it) => (
              <li key={it.label}>
                {it.to ? (
                  <NavLink to={it.to} end={it.end} onClick={onNavigate} className={({ isActive }) => `adm-nav__link${isActive ? ' is-active' : ''}`}>{it.label}</NavLink>
                ) : (
                  <span className="adm-nav__link is-soon" aria-disabled="true">{it.label}<em>Soon</em></span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}
