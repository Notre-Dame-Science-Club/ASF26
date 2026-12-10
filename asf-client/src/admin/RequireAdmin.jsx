import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext.jsx'
import { adminRequest } from './lib/adminApi.js'
import { AdminContext } from './AdminContext.jsx'

const ROLES = ['super', 'editor', 'viewer']

function Screen({ title, children }) {
  return (
    <div className="adm-center">
      <div className="adm-card adm-card--narrow">
        <h1 className="adm-h1">{title}</h1>
        {children}
      </div>
    </div>
  )
}

/*
  Guard for every /admin page except /admin/login.
    not signed in           -> /admin/login
    GET /api/admin/me 403   -> "No admin access"
    GET /api/admin/me fails -> clear message and Retry (server down, wrong address, Step 1 not deployed)
*/
export default function RequireAdmin() {
  const { firebaseUser, loading, logout } = useAuth()
  const location = useLocation()
  const uid = firebaseUser?.uid
  const [state, setState] = useState({ phase: 'checking', admin: null, error: '' })

  const check = useCallback(async () => {
    setState({ phase: 'checking', admin: null, error: '' })
    try {
      const res = await adminRequest('/api/admin/me')
      const d = res?.data?.admin ?? res?.data ?? {}
      const role = ROLES.includes(d.role) ? d.role : null
      if (!role) { setState({ phase: 'denied', admin: null, error: '' }); return }
      setState({ phase: 'ok', admin: { email: d.email || firebaseUser?.email || '', role }, error: '' })
    } catch (e) {
      if (e.status === 403 || e.status === 401) setState({ phase: 'denied', admin: null, error: '' })
      else setState({ phase: 'error', admin: null, error: e.message })
    }
  }, [firebaseUser])

  useEffect(() => { if (uid) check() }, [uid, check])

  const value = useMemo(() => state.admin && ({
    ...state.admin,
    isSuper: state.admin.role === 'super',
    canEdit: state.admin.role === 'super' || state.admin.role === 'editor',
  }), [state.admin])

  if (loading) return <Screen title="Admin panel"><p className="muted" role="status">Loading</p></Screen>
  if (!firebaseUser) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  if (state.phase === 'checking') return <Screen title="Admin panel"><p className="muted" role="status">Checking your access</p></Screen>

  if (state.phase === 'denied') return (
    <Screen title="No admin access">
      <p>The Google account <b>{firebaseUser.email}</b> is not on the admin list.</p>
      <p className="muted">If you should have access, ask a super admin to add this exact email address. You can also sign in with a different Google account.</p>
      <div className="row">
        <button type="button" className="btn btn--sm" onClick={logout}>Sign out</button>
        <a className="btn btn--ghost btn--sm" href="/">Back to the website</a>
      </div>
    </Screen>
  )

  if (state.phase === 'error') return (
    <Screen title="Could not check admin access">
      <p className="err" role="alert">{state.error}</p>
      <p className="muted">This is a connection or server problem, not a permissions problem.</p>
      <div className="row">
        <button type="button" className="btn btn--sm" onClick={check}>Try again</button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={logout}>Sign out</button>
      </div>
    </Screen>
  )

  return <AdminContext.Provider value={value}><Outlet /></AdminContext.Provider>
}
