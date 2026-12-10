import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import useAdminApi from '../lib/useAdminApi.js'
import { STATUSES, STATUS_LABEL } from '../lib/applicationsLogic.js'
import useAdminSettings from '../lib/useAdminSettings.js'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'
import { useAdmin } from '../AdminContext.jsx'
import useNow from '../../lib/useNow.js'
import { PORTALS, previewPortalState, publicLine } from '../lib/portalState.js'
import StatusBadge from '../ui/StatusBadge.jsx'

/* Portal states (Step 2) and application counts per status (Step 8). Registration numbers arrive in Step 12. */
const APP_PORTALS = [
  { key: 'crdr', label: 'CR & DR applications', to: '/admin/applications/crdr' },
  { key: 'club', label: 'Club applications', to: '/admin/applications/club' },
]

function useApplicationStats() {
  const api = useAdminApi()
  const [state, setState] = useState({ loading: true, error: '', data: {} })
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }))
    const out = {}
    let error = ''
    await Promise.all(APP_PORTALS.map(async ({ key }) => {
      try { out[key] = (await api.get('/api/admin/applications/stats', { portal: key })).data } catch (e) { error = e.message }
    }))
    setState({ loading: false, error, data: out })
  }, [api])
  useEffect(() => { load() }, [load])
  return { ...state, reload: load }
}

export default function Dashboard() {
  useAdminTitle('Dashboard')
  const admin = useAdmin()
  const now = useNow(30000)
  const { settings, error, loading, reload } = useAdminSettings()
  const apps = useApplicationStats()
  return (
    <>
      <header className="adm-head">
        <h1 className="adm-h1">Dashboard</h1>
        <p className="muted">Welcome, {admin.email}. This is the control room for the festival website.</p>
      </header>

      {error && <div className="adm-alert adm-alert--err" role="alert"><span>{error}</span><button type="button" className="btn btn--ghost btn--sm" onClick={reload}>Try again</button></div>}
      {loading && !settings && <p className="muted" role="status">Loading</p>}

      {settings && (
        <section aria-labelledby="d-portals">
          <h2 id="d-portals" className="adm-h2">Portals right now</h2>
          <div className="adm-pgrid">
            {PORTALS.map((m) => {
              const p = settings.portals[m.key]
              const state = previewPortalState(p, now)
              return (
                <div key={m.key} className="adm-pcard">
                  <header className="adm-pcard__head"><h3 className="adm-h3">{m.full}</h3><StatusBadge status={state} /></header>
                  <p className="adm-pcard__line">{publicLine(m.key, state, p)}</p>
                  <p><Link to="/admin/portals">Manage</Link></p>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section aria-labelledby="d-apps">
        <h2 id="d-apps" className="adm-h2">Applications</h2>
        {apps.error && <div className="adm-alert adm-alert--err" role="alert"><span>{apps.error}</span><button type="button" className="btn btn--ghost btn--sm" onClick={apps.reload}>Try again</button></div>}
        {apps.loading && <p className="muted" role="status">Loading</p>}
        {!apps.loading && (
          <div className="adm-table"><div className="adm-table__scroll" tabIndex={0} role="region" aria-label="Applications per status (scrolls sideways on small screens)">
            <table>
              <caption className="sr-only">Applications per status</caption>
              <thead><tr><th scope="col">Portal</th>{STATUSES.map((st) => <th key={st} scope="col">{STATUS_LABEL[st]}</th>)}<th scope="col">Total</th><th scope="col">Approved / target</th></tr></thead>
              <tbody>
                {APP_PORTALS.map(({ key, label, to }) => {
                  const d = apps.data[key]
                  return (
                    <tr key={key}>
                      <th scope="row"><Link to={to}>{label}</Link></th>
                      {STATUSES.map((st) => <td key={st}>{d ? d.byStatus[st] ?? 0 : '-'}</td>)}
                      <td>{d ? d.total : '-'}</td>
                      <td>{d ? <>{d.approved}{d.target ? ` / ${d.target}` : ''}{d.overTarget && <b> (above target)</b>}</> : '-'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div></div>
        )}
        {Object.values(apps.data).some((d) => d?.testCount > 0) && <p className="muted">Counts include test data. Remove it with <code>npm run seed:test -- --clear</code> before real applications open.</p>}
      </section>

      <section className="adm-card" aria-labelledby="d-later">
        <h2 id="d-later" className="adm-h2">Coming in later steps</h2>
        <p className="muted">Registrations per day and events with no registrations (Step 12). The sidebar shows every future screen as Soon.</p>
      </section>
    </>
  )
}
