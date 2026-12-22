import { Link, Navigate } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import { useAuth } from '../lib/AuthContext.jsx'
import { PORTAL_INFO, dashboardLinks } from '../lib/portals.js'

/*
  /start: where the navbar "Dashboard" button goes when the signed-in account has no dashboard yet.
  It asks which role the person is here for, instead of dropping them on the participant profile form.
  - signed out: the login page
  - exactly one dashboard already exists: straight to it
  - otherwise: one card per role. A role the account already has opens its dashboard; the others lead to
    the profile form (participant) or the application page (CR/DR, Club Partner).
*/
export default function ChooseRole() {
  const { firebaseUser, loading, membershipsLoading, memberships, membershipsError, refreshMemberships } = useAuth()
  if (loading || membershipsLoading) return <section className="wrap narrow"><p className="panel muted" role="status">Loading</p></section>
  if (!firebaseUser) return <Navigate to="/login" replace />
  if (membershipsError || !memberships) return (
    <section className="wrap panel narrow">
      <p className="err" role="alert">{membershipsError || 'Could not load your account.'}</p>
      <div className="row"><button className="btn" onClick={refreshMemberships}>Retry</button></div>
    </section>
  )
  const open = dashboardLinks(memberships)
  if (open.length === 1) return <Navigate to={open[0].to} replace />

  const roles = [
    { key: 'participant', name: 'Participant', text: 'Register for segments and events.', has: memberships.participant, dash: '/dashboard', go: '/setup', goLabel: 'Set up my profile' },
    { key: 'crdr', name: 'CR & DR', text: 'Campus and District Representatives.', has: Boolean(memberships.crdr), dash: PORTAL_INFO.crdr.dashboard, go: PORTAL_INFO.crdr.join, goLabel: 'Apply as CR & DR' },
    { key: 'club', name: 'Club Partner', text: 'Clubs partnering with the festival.', has: Boolean(memberships.club), dash: PORTAL_INFO.club.dashboard, go: PORTAL_INFO.club.join, goLabel: 'Apply as Club Partner' },
  ]
  return (
    <>
      <PageHead kicker="Dashboard" title="Which one are you?" lede={`Signed in as ${firebaseUser.email}. Choose how you are taking part in the festival.`} noindex />
      <section className="wrap narrow">
        <div className="roles">
          {roles.map((r) => (
            <div className="panel roles__card" key={r.key}>
              <p className="kicker">{r.name}</p>
              <p className="muted">{r.text}</p>
              <div className="row">
                {r.has
                  ? <Link to={r.dash} className="btn">Open dashboard</Link>
                  : <Link to={r.go} className="btn btn--ghost">{r.goLabel}</Link>}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
