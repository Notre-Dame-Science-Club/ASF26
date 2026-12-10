import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../lib/AuthContext.jsx'
import { useAdmin } from '../AdminContext.jsx'
import Drawer from '../ui/Drawer.jsx'
import Sidebar from './Sidebar.jsx'

const ROLE_LABEL = { super: 'Super admin', editor: 'Editor', viewer: 'Viewer (read only)' }

export default function AdminLayout() {
  const { logout } = useAuth()
  const admin = useAdmin()
  const { pathname } = useLocation()
  const [menu, setMenu] = useState(false)
  const main = useRef(null)

  // New page: close the mobile menu and move keyboard focus to the content.
  useEffect(() => { setMenu(false); main.current?.focus({ preventScroll: true }) }, [pathname])

  return (
    <div className="adm">
      <a className="skip" href="#admin-main" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Skip to content</a>
      <aside className="adm-side">
        <Link to="/admin" className="adm-side__brand">
          <b>NDSC Admin</b>
          <span>Annual Science Festival 2026</span>
        </Link>
        <Sidebar />
      </aside>

      <div className="adm-main">
        <header className="adm-top">
          <button type="button" className="adm-iconbtn adm-top__menu" aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)}>
            <span className="sr-only">Open menu</span><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" />
          </button>
          <div className="adm-top__who">
            <span className="adm-top__email" title={admin.email}>{admin.email}</span>
            <span className={`adm-role adm-role--${admin.role}`}>{ROLE_LABEL[admin.role]}</span>
          </div>
          <a className="btn btn--ghost btn--sm" href="/" target="_blank" rel="noopener noreferrer">View site</a>
          <button type="button" className="btn btn--ghost btn--sm" onClick={logout}>Sign out</button>
        </header>
        <main id="admin-main" ref={main} tabIndex={-1} className="adm-content">
          <Outlet />
        </main>
      </div>

      <Drawer open={menu} onClose={() => setMenu(false)} side="left" title="Admin menu">
        <Sidebar onNavigate={() => setMenu(false)} />
      </Drawer>
    </div>
  )
}
